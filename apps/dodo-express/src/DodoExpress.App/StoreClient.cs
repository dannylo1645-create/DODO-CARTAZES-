using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>
    /// Num caixa: pega do computador principal o catálogo e as versões novas do programa. Qualquer falha (principal desligado,
    /// rede fora) só adia: o caixa continua com o que tem.
    /// </summary>
    internal sealed class StoreClient : IDisposable
    {
        private readonly StoreConfig _config;
        private readonly string _stateFile;
        private readonly string _backups;
        private readonly CatalogService _catalog;
        private readonly Func<Action, bool> _whenFree;
        private readonly Timer _timer;
        private readonly StoreState _state;
        private int _running;

        /// <summary>Última situação, para a administração.</summary>
        public string Situation { get; private set; } = "Ainda não falei com o computador principal.";

        /// <param name="whenFree">Executa na thread das telas se nenhuma janela do caixa estiver aberta; falso se não executou.</param>
        public StoreClient(StoreConfig config, CatalogService catalog, string dataFolder, Func<Action, bool> whenFree)
        {
            _config = config;
            _catalog = catalog;
            _whenFree = whenFree;
            _stateFile = Path.Combine(dataFolder, "rede-estado.json");
            _backups = Path.Combine(dataFolder, "backups");
            _state = JsonFile.ReadSafely<StoreState>(_stateFile) ?? new StoreState();
            _timer = new Timer(_ => Check(false), null, TimeSpan.FromSeconds(3), TimeSpan.FromSeconds(config.PollSeconds));
        }

        public static string PublicKey { get; } = ReadPublicKey();

        public static Version OwnVersion { get { var v = typeof(StoreClient).Assembly.GetName().Version; return new Version(v.Major, v.Minor, v.Build); } }

        private static string ReadPublicKey()
        {
            using (var reader = new StreamReader(typeof(StoreClient).Assembly.GetManifestResourceStream("chave-publica.txt")!)) return reader.ReadToEnd();
        }

        /// <param name="now">Pedido na administração: não espera o computador ficar parado.</param>
        public void Check(bool now)
        {
            if (Interlocked.Exchange(ref _running, 1) == 1) return;
            try
            {
                var status = ReadStatus();
                if (status == null) { Situation = "Não achei o computador " + _config.Principal + " na rede. Continuo com os produtos que já tenho."; return; }
                var done = status.Catalog == _state.Received || ReceiveCatalog();
                Situation = (done ? "Produtos em dia com o computador " + _config.Principal : "Há produtos novos esperando a janela fechar") + " às " + DateTime.Now.ToString("HH:mm") + ".";
                UpdateProgram(status, now);
            }
            catch (Exception e)   // roda fora das telas: nada que dê errado aqui pode derrubar o programa no caixa
            {
                Situation = "Não consegui atualizar agora: " + e.Message;
            }
            finally { Interlocked.Exchange(ref _running, 0); }
        }

        private bool ReceiveCatalog()
        {
            var bytes = Fetch(_state.Address, "/dodo/catalogo", 60000);
            CatalogPackage package;
            using (var memory = new MemoryStream(bytes)) package = CatalogPackage.Read(memory);
            var id = package.ContentId();   // o cadastro pode ter mudado de novo desde a pergunta
            CatalogException? refused = null;
            var free = _whenFree(() =>
            {
                try
                {
                    if (_catalog.Count > 0)
                    {
                        var current = _catalog.Export();
                        if (current.ContentId() != _state.Stored)
                        {
                            Directory.CreateDirectory(_backups);
                            current.Write(Path.Combine(_backups, "antes-de-receber-" + DateTime.Now.ToString("yyyy-MM-dd-HHmmss") + ".zip"));
                        }
                    }
                    _catalog.Import(package);
                    _state.Received = id;
                    _state.Stored = _catalog.Export().ContentId();
                    SaveState();
                }
                catch (Exception e) when (e is CatalogException || e is IOException || e is UnauthorizedAccessException) { refused = new CatalogException(e.Message); }
            });
            if (refused != null) throw refused;
            return free;
        }

        private void UpdateProgram(StoreStatus status, bool now)
        {
            if (!Version.TryParse(status.Version, out var offered) || offered <= OwnVersion) return;
            if (!Autostart.IsAdministrator || !Autostart.IsInstalled)
            {
                Situation += " Há a versão " + offered + " do programa, mas este usuário do Windows não é administrador: abra o instalador neste caixa.";
                return;
            }
            // Uma versão que não instalou não fica reiniciando o programa o dia todo.
            var attempt = offered + " " + DateTime.Today.ToString("yyyy-MM-dd");
            if (!now && _state.Attempt == attempt) { Situation += " A versão " + offered + " não instalou hoje; tento de novo amanhã."; return; }
            if (!now && Native.IdleSeconds() < _config.IdleSeconds) { Situation += " A versão " + offered + " entra quando o caixa ficar parado."; return; }

            var file = Fetch(_state.Address, "/dodo/instalador", 180000);
            // A versão que vale é a assinada: impede tanto programa falso quanto volta a uma versão antiga.
            var signed = SignedInstaller.VersionOf(file, PublicKey);
            if (signed == null || signed <= OwnVersion) { Situation += " A atualização oferecida não é do Dodó Express e foi recusada."; return; }
            _whenFree(() =>
            {
                if (!now && Native.IdleSeconds() < _config.IdleSeconds) return;
                _state.Attempt = attempt;
                SaveState();
                // Na pasta do programa, que só administrador altera: ninguém troca o arquivo entre conferir e executar.
                var path = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "atualizacao.exe");
                File.WriteAllBytes(path, file);
                Process.Start(new ProcessStartInfo(path, "/S /ATUALIZAR") { UseShellExecute = false });   // fecha este programa e abre o novo
            });
        }

        private void SaveState() => JsonFile.WriteSafely(_stateFile, _state);

        private StoreStatus? ReadStatus()
        {
            foreach (var address in new Func<string?>[] { () => _state.Address, () => _config.Principal, Ask })
            {
                var found = address();
                if (string.IsNullOrEmpty(found)) continue;
                try
                {
                    var body = Fetch(found!, "/dodo/estado", 5000);
                    if (_state.Address != found) { _state.Address = found!; SaveState(); }
                    using (var memory = new MemoryStream(body)) return JsonFile.Read<StoreStatus>(memory);
                }
                catch (WebException) { }   // tenta o próximo jeito de achar
            }
            return null;
        }

        private static string? Ask()
        {
            using (var udp = new UdpClient { EnableBroadcast = true })
            {
                udp.Client.ReceiveTimeout = 2000;
                var question = Encoding.ASCII.GetBytes(StoreServer.Question);
                try
                {
                    udp.Send(question, question.Length, new IPEndPoint(IPAddress.Broadcast, StoreConfig.Port));
                    var from = new IPEndPoint(IPAddress.Any, 0);
                    return Encoding.ASCII.GetString(udp.Receive(ref from)) == StoreServer.Answer ? from.Address.ToString() : null;
                }
                catch (SocketException) { return null; }
            }
        }

        private byte[] Fetch(string address, string path, int timeout)
        {
            string number = Guid.NewGuid().ToString("N"), name = Uri.EscapeDataString(Environment.MachineName), version = OwnVersion.ToString();
            var request = (HttpWebRequest)WebRequest.Create("http://" + address + ":" + StoreConfig.Port + path);
            request.Proxy = null;
            request.Timeout = request.ReadWriteTimeout = timeout;
            request.Headers["X-Dodo-Numero"] = number;
            request.Headers["X-Dodo-Caixa"] = name;
            request.Headers["X-Dodo-Versao"] = version;
            request.Headers["X-Dodo-Catalogo"] = _state.Received;
            request.Headers["X-Dodo-Assinatura"] = _config.Sign("pedido", number, path, name, version, _state.Received);
            using (var response = request.GetResponse())
            using (var stream = response.GetResponseStream()!)
            using (var memory = new MemoryStream())
            {
                stream.CopyTo(memory);
                var body = memory.ToArray();
                if (!_config.IsSigned(response.Headers["X-Dodo-Assinatura"], "resposta", number, path, Hash.Sha256(body)))
                    throw new WebException("resposta sem a assinatura do mercado");
                return body;
            }
        }

        public void Dispose() => _timer.Dispose();
    }
}
