using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Threading;
using System.Windows.Forms;
using DodoExpress.Core;

namespace DodoExpress.App
{
    internal static class Program
    {
        /// <summary>Fica fora da pasta do programa: atualizar ou desinstalar não apaga o cadastro.</summary>
        public static readonly string DataFolder = Environment.GetCommandLineArgs().SkipWhile(a => a != "--dados").Skip(1).FirstOrDefault()
            ?? Environment.GetEnvironmentVariable("DODO_EXPRESS_DADOS")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ComercialDodo", "DodoExpress");

        /// <summary>Na pasta do programa: só o instalador (administrador) decide de quem este caixa aceita atualização.</summary>
        public static readonly string NetworkFile = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "rede.json");

        [STAThread]
        private static int Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.ThreadException += (_, e) => Report(e.Exception);
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            try
            {
                if (args.Contains("--registrar")) return Register(args.Contains("--primeira-vez"));
                if (!args.Contains(Autostart.FromTask) && !Autostart.IsAdministrator && Autostart.OpenByTask()) return 0;
                if (args.Contains(Autostart.FromTask)) Autostart.RemoveOldStart();
                using (var mutex = new Mutex(false, @"Local\ComercialDodo.DodoExpress"))
                using (var wake = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\ComercialDodo.DodoExpress.Abrir"))
                {
                    bool first;
                    // --assumir: aberto pela própria versão anterior, que está fechando.
                    try { first = mutex.WaitOne(args.Contains("--assumir") ? 10000 : 0); }
                    catch (AbandonedMutexException) { first = true; }
                    if (!first && Autostart.CloseWeakerCopy())
                        try { first = mutex.WaitOne(10000); }
                        catch (AbandonedMutexException) { first = true; }
                    if (!first) { wake.Set(); return 0; }
                    using (var app = new TrayApp(wake, args.Contains("--segundo-plano"))) Application.Run(app);
                    mutex.ReleaseMutex();
                }
                return 0;
            }
            catch (UnauthorizedAccessException)
            {
                MessageBox.Show("O Dodó Express já está aberto como administrador. Use os atalhos do teclado.", "Dodó Express");
            }
            catch (CatalogException e) { MessageBox.Show(e.Message, "Dodó Express", MessageBoxButtons.OK, MessageBoxIcon.Error); }
            return 1;
        }

        /// <summary>Sem janelas, porque o instalador pode estar em modo silencioso: o erro vai para um arquivo e o instalador avisa.</summary>
        private static int Register(bool firstInstall)
        {
            try
            {
                Autostart.RegisterTasks(firstInstall);
                if (StoreConfig.Load(NetworkFile)?.IsPrincipal(Environment.MachineName) == true) Autostart.OpenFirewall();
                return 0;
            }
            catch (Exception e)
            {
                File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "erro-instalacao.txt"), e.ToString());
                return 1;
            }
        }

        /// <summary>Primeira abertura: usa o catálogo que veio com o instalador. Depois: só completa ou renova as fotos do instalador.</summary>
        public static void ApplySeed(CatalogService catalog, Settings settings)
        {
            var path = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "catalogo-inicial.zip");
            if (!File.Exists(path)) return;
            string id;
            using (var sha = SHA256.Create())
            using (var stream = File.OpenRead(path)) id = BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "");
            if (catalog.Count > 0 && id == settings.SeedApplied) return;
            var package = CatalogPackage.Read(path);
            if (catalog.Count == 0) catalog.Import(package);
            else catalog.UpdatePhotos(package);
            settings.SeedApplied = id;
        }

        public static void Report(Exception e)
        {
            if (!(e is CatalogException))
                try { File.AppendAllText(Path.Combine(DataFolder, "erros.log"), DateTime.Now.ToString("s") + " " + e + Environment.NewLine); }
                catch (IOException) { }
            Notice.Show("Dodó Express", e is CatalogException || e is IOException || e is UnauthorizedAccessException ? e.Message : "Ocorreu um erro. Os detalhes estão em erros.log.");
        }
    }
}
