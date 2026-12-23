using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows.Forms;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>O programa em segundo plano: atalhos globais, ícone perto do relógio e janelas.</summary>
    internal sealed class TrayApp : ApplicationContext
    {
        private readonly string _settingsFile = Path.Combine(Program.DataFolder, "configuracoes.json");
        private readonly Hotkeys _hotkeys = new Hotkeys();
        private readonly NotifyIcon _tray;
        private readonly OverlayForm _overlay;
        private readonly ThumbnailCache _thumbs;
        private readonly RegisteredWaitHandle _wake;
        private AdminForm? _admin;

        /// <summary>Nulos quando o instalador não trouxe a ligação com os outros computadores.</summary>
        public StoreConfig? Network { get; }
        public StoreServer? Server { get; private set; }
        public StoreClient? Client { get; }
        public string ServerProblem { get; private set; } = "";

        public CatalogService Catalog { get; }
        public Settings Settings { get; private set; }

        public TrayApp(EventWaitHandle wake, bool background)
        {
            Settings = JsonFile.ReadSafely<Settings>(_settingsFile) ?? new Settings();
            Catalog = new CatalogService(new FolderCatalogStore(Program.DataFolder));
            var seed = Settings.SeedApplied;
            Program.ApplySeed(Catalog, Settings);
            if (seed != Settings.SeedApplied) JsonFile.WriteSafely(_settingsFile, Settings);

            _thumbs = new ThumbnailCache(Catalog);
            _overlay = new OverlayForm(Catalog, _thumbs, () => Settings);
            _ = _overlay.Handle;   // cria já, para abrir na hora do atalho e receber avisos de outras threads
            _overlay.Failed += (product, reason) =>
            {
                var copied = true;
                try { Clipboard.SetText(product.Code); }
                catch (System.Runtime.InteropServices.ExternalException) { copied = false; }
                Notice.Show(product.Name + "  " + product.Code, (copied ? "Código copiado: use Ctrl + V ou digite. " : "Digite o código manualmente. ") + reason);
            };

            var menu = new ContextMenuStrip();
            menu.Items.Add("Abrir hortifruti", null, (_, __) => _overlay.Open(Category.Hortifruti));
            menu.Items.Add("Abrir açougue", null, (_, __) => _overlay.Open(Category.Acougue));
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Administração…", null, (_, __) => ShowAdmin());
            menu.Items.Add("Fechar o Dodó Express", null, (_, __) => ExitThread());
            _tray = new NotifyIcon { Icon = AppIcon(), Text = "Dodó Express", ContextMenuStrip = menu, Visible = true };

            _hotkeys.Pressed += _overlay.Open;
            WarnRefused(_hotkeys.Apply(Settings));
            _wake = ThreadPool.RegisterWaitForSingleObject(wake,
                (_, __) => _overlay.BeginInvoke(new Action(() => _overlay.Open(Category.Hortifruti))), null, Timeout.Infinite, false);
            Network = StoreConfig.Load(Program.NetworkFile);
            if (Network != null && Network.IsPrincipal(Environment.MachineName)) StartServer(Network);
            else if (Network != null) Client = new StoreClient(Network, Catalog, Program.DataFolder, WhenFree);
            if (!background) _overlay.BeginInvoke(new Action(() => _overlay.Open(Category.Hortifruti)));
        }

        private void StartServer(StoreConfig network)
        {
            var installer = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "instalador.exe");
            try
            {
                Server = new StoreServer(network, () => (CatalogPackage)_overlay.Invoke(new Func<CatalogPackage>(Catalog.Export)), File.Exists(installer) ? File.ReadAllBytes(installer) : null);
                Catalog.Changed += Server.CatalogChanged;
            }
            catch (Exception e) when (e is System.Net.HttpListenerException || e is System.Net.Sockets.SocketException || e is IOException || e is UnauthorizedAccessException)
            {
                ServerProblem = e.Message;
            }
        }

        /// <summary>Chamado de outra thread. Não mexe no catálogo nem no programa com uma janela aberta.</summary>
        private bool WhenFree(Action action) => (bool)_overlay.Invoke(new Func<bool>(() =>
        {
            if (_overlay.Visible || Application.OpenForms.OfType<ProductDialog>().Any()) return false;
            action();
            return true;
        }));

        public static Icon AppIcon() => Icon.ExtractAssociatedIcon(Application.ExecutablePath);

        public void SaveSettings(Settings next)
        {
            JsonFile.WriteSafely(_settingsFile, next);
            Settings = next;
            WarnRefused(_hotkeys.Apply(next));
        }

        public void PauseHotkeys() => _hotkeys.Release();
        public void ResumeHotkeys() => _hotkeys.Apply(Settings);

        private static void WarnRefused(System.Collections.Generic.List<string> refused)
        {
            if (refused.Count > 0)
                Notice.Show("Atalho ocupado", string.Join(" e ", refused) + " já é usado por outro programa. Troque em Administração > Configurações.");
        }

        private void ShowAdmin()
        {
            if (_admin == null || _admin.IsDisposed) _admin = new AdminForm(this);
            _admin.Show();
            if (_admin.WindowState == FormWindowState.Minimized) _admin.WindowState = FormWindowState.Normal;
            _admin.Activate();
        }

        public void Quit() => ExitThread();

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                _wake.Unregister(null);
                Client?.Dispose();
                Server?.Dispose();
                _tray.Visible = false;
                _tray.Dispose();
                _hotkeys.Dispose();
                _admin?.Dispose();
                _overlay.Dispose();
                _thumbs.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
