using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>Um caixa que já pediu atualização.</summary>
    internal sealed class SeenRegister
    {
        public string Name = "", Version = "", Catalog = "";
        public DateTime At;
    }

    /// <summary>No computador principal: entrega o catálogo e o instalador aos caixas da rede local, e só a eles.</summary>
    internal sealed class StoreServer : IDisposable
    {
        public const string Question = "DODO-EXPRESS?", Answer = "DODO-EXPRESS!";

        private readonly StoreConfig _config;
        private readonly Func<CatalogPackage> _export;
        private readonly byte[]? _installer;
        private readonly HttpListener _http = new HttpListener();
        private readonly UdpClient _udp;
        private readonly ConcurrentDictionary<string, SeenRegister> _seen = new ConcurrentDictionary<string, SeenRegister>();
        private int _generation = 1;
        private volatile Ready _ready = new Ready();
        private volatile bool _closed;

        public string InstallerVersion { get; } = "";

        /// <param name="export">Cópia do catálogo; é chamada de outra thread.</param>
        /// <param name="installer">Instalador guardado, ou nulo.</param>
        public StoreServer(StoreConfig config, Func<CatalogPackage> export, byte[]? installer)
        {
            _config = config;
            _export = export;
            var version = installer == null ? null : SignedInstaller.VersionOf(installer, StoreClient.PublicKey);
            if (version != null) { _installer = installer; InstallerVersion = version.ToString(); }
            _http.Prefixes.Add("http://+:" + StoreConfig.Port + "/dodo/");
            _http.Start();
            try { _udp = new UdpClient(StoreConfig.Port); }
            catch (SocketException) { _http.Close(); throw; }
            new Thread(AnswerQuestions) { IsBackground = true }.Start();
            new Thread(Serve) { IsBackground = true }.Start();
        }

        public List<SeenRegister> Seen() => _seen.Values.OrderBy(x => x.Name).ToList();

        public void CatalogChanged() => Interlocked.Increment(ref _generation);

        /// <summary>Vazio enquanto a última mudança ainda não foi preparada para envio.</summary>
        public string CatalogId => _ready.Generation == Volatile.Read(ref _generation) ? _ready.Id : "";

        // Sem lock: a cópia do catálogo é feita na thread das telas, que não pode ficar esperando por esta.
        private Ready Refresh()
        {
            var generation = Volatile.Read(ref _generation);
            if (_ready.Generation == generation) return _ready;
            var package = _export();
            using (var memory = new MemoryStream())
            {
                package.Write(memory);
                return _ready = new Ready { Generation = generation, Id = package.ContentId(), Content = memory.ToArray() };
            }
        }

        private sealed class Ready { public int Generation; public string Id = ""; public byte[] Content = new byte[0]; }

        /// <summary>Um caixa que não achou este computador pelo nome pergunta à rede inteira.</summary>
        private void AnswerQuestions()
        {
            while (!_closed)
                try
                {
                    var from = new IPEndPoint(IPAddress.Any, 0);
                    if (Encoding.ASCII.GetString(_udp.Receive(ref from)) != Question) continue;
                    var answer = Encoding.ASCII.GetBytes(Answer);
                    _udp.Send(answer, answer.Length, from);
                }
                catch (SocketException) { Thread.Sleep(200); }
                catch (ObjectDisposedException) { return; }
        }

        private void Serve()
        {
            while (!_closed)
                try
                {
                    var context = _http.GetContext();
                    ThreadPool.QueueUserWorkItem(_ => Handle(context));
                }
                catch (Exception e) when (e is HttpListenerException || e is ObjectDisposedException || e is InvalidOperationException) { Thread.Sleep(200); }
        }

        private void Handle(HttpListenerContext context)
        {
            try
            {
                var h = context.Request.Headers;
                string number = h["X-Dodo-Numero"] ?? "", name = h["X-Dodo-Caixa"] ?? "", version = h["X-Dodo-Versao"] ?? "", catalog = h["X-Dodo-Catalogo"] ?? "";
                var path = context.Request.Url.AbsolutePath;
                if (!_config.IsSigned(h["X-Dodo-Assinatura"], "pedido", number, path, name, version, catalog)) { context.Response.StatusCode = 403; return; }
                _seen[name] = new SeenRegister { Name = Uri.UnescapeDataString(name), Version = version, Catalog = catalog, At = DateTime.Now };

                byte[]? body = null;
                if (path == "/dodo/estado")
                    using (var memory = new MemoryStream())
                    {
                        JsonFile.Write(memory, new StoreStatus { Catalog = Refresh().Id, Version = InstallerVersion });
                        body = memory.ToArray();
                    }
                else if (path == "/dodo/catalogo") body = Refresh().Content;
                else if (path == "/dodo/instalador") body = _installer;
                if (body == null) { context.Response.StatusCode = 404; return; }
                context.Response.Headers["X-Dodo-Assinatura"] = _config.Sign("resposta", number, path, Hash.Sha256(body));
                context.Response.ContentLength64 = body.Length;
                context.Response.OutputStream.Write(body, 0, body.Length);
            }
            catch (Exception e) when (e is HttpListenerException || e is ObjectDisposedException || e is IOException || e is InvalidOperationException) { }   // o caixa desligou no meio
            finally
            {
                try { context.Response.Close(); }
                catch (Exception e) when (e is HttpListenerException || e is ObjectDisposedException || e is InvalidOperationException) { }
            }
        }

        public void Dispose()
        {
            _closed = true;
            _http.Close();
            _udp.Close();
        }
    }
}
