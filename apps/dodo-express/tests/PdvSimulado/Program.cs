using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using DodoExpress.Core;

/// <summary>
/// Teste ponta a ponta no Windows: uma janela de PDV em tela cheia, em outro processo, e o DodoExpress.exe real
/// operado por teclado e mouse de verdade (SendInput). Uso: PdvSimulado.exe caminho\DodoExpress.exe pasta-das-telas
/// Produtos e códigos fictícios.
/// </summary>
internal static class Program
{
    private const byte Alt = 0x12, Enter = 0x0D, Esc = 0x1B, Left = 0x25, Right = 0x27, Down = 0x28, Back = 0x08;

    [DllImport("user32.dll")] private static extern void keybd_event(byte key, byte scan, uint flags, IntPtr extra);
    [DllImport("user32.dll")] private static extern void mouse_event(uint flags, int x, int y, int data, IntPtr extra);
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr w);
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr w, out uint process);
    [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr w, out Bounds r);
    [StructLayout(LayoutKind.Sequential)] private struct Bounds { public int Left, Top, Right, Bottom; }

    private static Form _pdv = null!;
    private static TextBox _field = null!, _other = null!;
    private static readonly List<string> Sales = new List<string>();
    private static readonly List<Keys> Received = new List<Keys>();
    private static int _failures;
    private static string _shots = "";
    private static StreamWriter _log = null!;

    [STAThread]
    private static int Main(string[] args)
    {
        if (args[0] == "--telas") return AdminScreens.Capture(args[1]);
        if (args[0] == "--comum") return Unprivileged.Start(args[1], string.Join(" ", args.Skip(2)));
        if (args[0] == "--principal")
        {
            // Computador principal: rede.json, instalador a oferecer e pasta do catálogo. Fica aberto até ser encerrado.
            var folder = args[3];
            var catalog = new CatalogService(new FolderCatalogStore(folder));
            for (var i = 1; i <= 3; i++) if (catalog.Count < 3) catalog.Save(new Product { Name = "Da rede " + i, Code = (950 + i).ToString() });
            using (var server = new DodoExpress.App.StoreServer(StoreConfig.Load(args[1])!, catalog.Export, File.ReadAllBytes(args[2])))
            {
                File.WriteAllText(Path.Combine(folder, "principal.txt"), server.InstallerVersion);
                Thread.Sleep(Timeout.Infinite);
            }
        }
        if (args[0] == "--nivel")
        {
            File.WriteAllText(args[1], DodoExpress.App.Autostart.IsAdministrator ? "administrador" : "comum");
            return 0;
        }
        _shots = Path.GetFullPath(args[1]);
        Directory.CreateDirectory(_shots);
        _log = new StreamWriter(Path.Combine(_shots, "resultado.txt")) { AutoFlush = true };
        _pdv = new Form { Text = "PDV", FormBorderStyle = FormBorderStyle.None, WindowState = FormWindowState.Maximized, TopMost = true, BackColor = Color.LightSteelBlue };
        _field = new TextBox { Font = new Font("Consolas", 40), Location = new Point(60, 200), Width = 700 };
        _other = new TextBox { Location = new Point(60, 500), Width = 200 };
        _pdv.Controls.Add(_field);
        _pdv.Controls.Add(_other);
        _field.KeyDown += (_, e) =>
        {
            Received.Add(e.KeyCode);
            if (e.KeyCode != Keys.Enter) return;
            e.SuppressKeyPress = true;
            Sales.Add(_field.Text);
            _field.Clear();
        };
        _pdv.Shown += (_, __) => new Thread(() =>
        {
            try
            {
                if (args[0] == "--instalado") RunInstalled(args[2] == "digita");
                else Run(Path.GetFullPath(args[0]));
            }
            catch (Exception e) { Check(false, "exceção: " + e); }
            finally { _pdv.BeginInvoke(new Action(Application.Exit)); }
        }) { IsBackground = true }.Start();
        Application.Run(_pdv);
        _log.WriteLine(_failures == 0 ? "TODOS OS TESTES PASSARAM" : _failures + " FALHAS");
        _log.Close();
        return _failures == 0 ? 0 : 1;
    }

    /// <summary>Com este PDV como administrador e o programa instalado já aberto (catálogo de instalador/exemplo).</summary>
    private static void RunInstalled(bool types)
    {
        FocusPdv();
        Combo(Alt, 'F');
        Check(Until(() => Process.GetProcessesByName("DodoExpress").Any(InFront)), "Alt+F abre sobre o PDV de administrador");
        Type("FICT");
        Press(Enter);
        if (types) Check(Until(() => Field() == "901" && Caret() == 0) && Sales.Count == 0, "digita no PDV de administrador: " + Field());
        else { Thread.Sleep(1500); Check(Field() == "", "sem privilégio, o Windows bloqueia e nada é digitado"); }
        Shot("8-administrador-" + (types ? "digita" : "bloqueado"));
    }

    private static void Run(string exe)
    {
        var data = Path.Combine(Path.GetTempPath(), "dodo-e2e-" + Guid.NewGuid().ToString("N"));
        Environment.SetEnvironmentVariable("DODO_EXPRESS_DADOS", data);
        var catalog = new CatalogService(new FolderCatalogStore(data));
        for (var i = 1; i <= 40; i++) catalog.Save(new Product { Name = "Fruta teste " + i.ToString("00"), Code = (900 + i).ToString() });
        catalog.Save(new Product { Name = "Maçã teste", Code = "0990" });
        catalog.Save(new Product { Name = "Verdura cheirosa", Code = "991" });
        catalog.Save(new Product { Name = "Frango teste natural", Code = "801", Category = Category.Acougue });
        catalog.Save(new Product { Name = "Frango teste congelado", Code = "802", Category = Category.Acougue });
        catalog.Save(new Product { Name = "Peito fictício de exemplo fatiado", Code = "803", Category = Category.Acougue });
        using (var photo = new Bitmap(200, 150))
        using (var stream = new MemoryStream())
        {
            using (var g = Graphics.FromImage(photo)) { g.Clear(Color.White); g.FillEllipse(Brushes.OrangeRed, 40, 15, 120, 120); }
            photo.Save(stream, System.Drawing.Imaging.ImageFormat.Png);
            catalog.SetPhoto(catalog.List(null, "0990").Single().Id, stream.ToArray(), ".png");
        }

        var app = Process.Start(new ProcessStartInfo(exe, "--segundo-plano") { UseShellExecute = false })!;
        app.WaitForInputIdle(10000);
        Thread.Sleep(1500);
        Check(!app.HasExited, "programa abriu em segundo plano");
        FocusPdv();
        Check(PdvInFront(), "PDV em tela cheia na frente");

        var clock = Stopwatch.StartNew();
        Combo(Alt, 'F');
        Check(Until(() => InFront(app)), "Alt+F abre sobre o PDV (" + clock.ElapsedMilliseconds + " ms)");
        Thread.Sleep(300);
        Shot("1-hortifruti");
        Type("CHEIR");
        Thread.Sleep(200);
        Shot("2-pesquisa");
        Press(Enter);
        Check(Until(() => Field() == "991"), "Enter digita o código: " + Field());
        Thread.Sleep(150);
        Check(PdvInFront(), "foco volta ao PDV");
        Check(Caret() == 0, "cursor antes do primeiro número (posição " + Caret() + ")");
        Check(Sales.Count == 0 && !Received.Contains(Keys.Enter), "nenhum Enter chega ao PDV");
        Shot("3-pdv-com-codigo");
        TypeRaw("2");
        _pdv.Invoke(new Action(() => _field.SelectedText = "*"));   // '*' depende do teclado instalado
        Press(Enter);
        Check(Until(() => Sales.LastOrDefault() == "2*991"), "quantidade antes do código: " + Sales.LastOrDefault());

        Combo(Alt, 'C');
        Until(() => InFront(app));
        Thread.Sleep(150);
        Shot("4-acougue");
        Type("FRANG NAT");
        Press(Enter);
        Check(Until(() => Field() == "801"), "Alt+C, busca por pedaços: " + Field());
        Clear();

        Combo(Alt, 'F');
        Until(() => InFront(app));
        Type("MACA");
        Press(Enter);
        Check(Until(() => Field() == "0990"), "sem acento e com zero à esquerda: " + Field());
        Check(Until(() => Caret() == 0), "cursor antes, com código de 4 números");
        Clear();

        Combo(Alt, 'F');
        Until(() => InFront(app));
        Press(Right); Press(Right); Press(Left); Press(Down);
        Thread.Sleep(100);
        for (var i = 0; i < 12; i++) Press(Down);
        Thread.Sleep(150);
        Shot("5-setas-rolagem");
        Type("TESTE 07");
        Press(Enter);
        Check(Until(() => Field() == "907"), "continua digitando depois das setas: " + Field());
        Clear();

        Combo(Alt, 'F');
        Until(() => InFront(app));
        Press(Right); Press(Right);
        Press(Enter);
        Check(Until(() => Field() == "903"), "setas + Enter escolhem o terceiro card: " + Field());
        Clear();

        Combo(Alt, 'F');
        Until(() => InFront(app));
        Combo(Alt, 'C');
        Thread.Sleep(200);
        Type("CONG");
        Press(Back); Press(Back);
        Press(Enter);
        Check(Until(() => Field() == "802"), "Alt+C com a janela aberta troca de aba e mantém o PDV: " + Field());
        Clear();

        Received.Clear();
        Combo(Alt, 'F');
        Until(() => InFront(app));
        Press(Esc);
        Check(Until(PdvInFront), "ESC volta ao PDV");
        Thread.Sleep(200);
        Check(Field() == "" && !Received.Contains(Keys.Escape), "ESC não insere código nem chega ao PDV");

        Combo(Alt, 'F');
        Until(() => InFront(app));
        Type("ZZZZ");
        Press(Enter);
        Thread.Sleep(300);
        Check(InFront(app) && Field() == "", "sem resultado, Enter não envia nada");
        Shot("6-nao-encontrado");
        Press(Esc);
        Until(PdvInFront);

        // Enter segurado: a repetição da tecla não pode vazar para o PDV
        var before = Sales.Count;
        Combo(Alt, 'F');
        Until(() => InFront(app));
        Type("CHEIR");
        for (var i = 0; i < 15; i++) { keybd_event(Enter, 0x1C, 0, IntPtr.Zero); Thread.Sleep(30); }
        keybd_event(Enter, 0x1C, 2, IntPtr.Zero);
        Check(Until(() => Field() == "991") && Sales.Count == before, "Enter segurado não confirma venda");
        Clear();

        Combo(Alt, 'F');
        Until(() => InFront(app));
        Type("MACA");
        Thread.Sleep(150);
        GetWindowRect(GetForegroundWindow(), out var r);
        Click(r.Left + 80, r.Top + 230);
        Check(Until(() => Field() == "0990" && Caret() == 0), "clique no card digita o código: " + Field());
        Clear();

        Combo(Alt, 'F');
        Until(() => InFront(app));
        Type("MACA");
        Thread.Sleep(150);
        GetWindowRect(GetForegroundWindow(), out r);
        if (Touch(r.Left + 80, r.Top + 230))
            Check(Until(() => Field() == "0990" && Caret() == 0), "toque na tela digita o código: " + Field());
        else { _log.WriteLine("AVISO toque na tela não pôde ser simulado neste Windows"); Press(Esc); Until(PdvInFront); }
        Clear();

        Combo(Alt, 'F');
        Until(() => InFront(app));
        Click(20, 20);
        Thread.Sleep(300);
        Check(!InFront(app) && Field() == "", "clicar fora fecha sem inserir");

        // o campo que estava ativo some enquanto a janela está aberta: não pode digitar em outro
        _pdv.Invoke(new Action(() => _field.Focus()));
        FocusPdv();
        Combo(Alt, 'F');
        Until(() => InFront(app));
        Type("CHEIR");
        _pdv.Invoke(new Action(() => { _field.Enabled = false; _field.Visible = false; }));
        Press(Enter);
        Thread.Sleep(1800);
        Check(Field() == "" && _other.Text == "", "campo do PDV sumiu: não digita em outro lugar");
        Shot("7-aviso");
        _pdv.Invoke(new Action(() => { _field.Enabled = true; _field.Visible = true; _field.Focus(); }));

        for (var i = 0; i < 20; i++)
        {
            Clear();
            Combo(Alt, i % 2 == 0 ? 'F' : 'C');
            Until(() => InFront(app));
            Type(i % 2 == 0 ? "CHEIR" : "NAT");
            Press(Enter);
            var expected = i % 2 == 0 ? "991" : "801";
            if (!Until(() => Field() == expected && Caret() == 0)) { Check(false, "repetição " + i + ": " + Field() + " cursor " + Caret()); break; }
            if (i == 19) Check(true, "20 vendas seguidas sem erro");
        }
        Clear();
        app.Refresh();
        Check(app.WorkingSet64 < 120L * 1024 * 1024, "memória: " + app.WorkingSet64 / 1024 / 1024 + " MB");
        app.Kill();
        app.WaitForExit();
        Check(new CatalogService(new FolderCatalogStore(data)).Count == 45, "cadastro intacto depois de encerrar à força");
        Directory.Delete(data, true);
    }

    private static void Check(bool ok, string message)
    {
        _log.WriteLine((ok ? "OK    " : "FALHA ") + message);
        if (!ok) { _failures++; Shot("falha-" + _failures); }
    }

    private static bool Until(Func<bool> condition)
    {
        for (var i = 0; i < 150; i++) { if (condition()) return true; Thread.Sleep(20); }
        return false;
    }

    private static string Field() => (string)_pdv.Invoke(new Func<string>(() => _field.Text));
    private static int Caret() => (int)_pdv.Invoke(new Func<int>(() => _field.SelectionStart));
    private static void Clear() { Thread.Sleep(60); _pdv.Invoke(new Action(() => { _field.Clear(); _field.Focus(); })); }
    private static bool PdvInFront() => GetForegroundWindow() == (IntPtr)_pdv.Invoke(new Func<IntPtr>(() => _pdv.Handle));
    private static bool InFront(Process p) { GetWindowThreadProcessId(GetForegroundWindow(), out var id); return id == p.Id; }

    private static void FocusPdv()
    {
        _pdv.Invoke(new Action(() => { SetForegroundWindow(_pdv.Handle); _pdv.Activate(); _field.Focus(); }));
        if (!PdvInFront()) Click(10, 10);
        Thread.Sleep(300);
    }

    private static void Press(int key)
    {
        uint extended = key >= Left && key <= Down ? 1u : 0;
        keybd_event((byte)key, 0, extended, IntPtr.Zero);
        Thread.Sleep(25);
        keybd_event((byte)key, 0, extended | 2, IntPtr.Zero);
        Thread.Sleep(15);
    }

    private static void Combo(byte modifier, char key)
    {
        keybd_event(modifier, 0, 0, IntPtr.Zero);
        Thread.Sleep(20);
        Press(key);
        Thread.Sleep(40);
        keybd_event(modifier, 0, 2, IntPtr.Zero);
        Thread.Sleep(40);
    }

    private static void Type(string text) { Thread.Sleep(80); TypeRaw(text); }
    private static void TypeRaw(string text) { foreach (var c in text) Press(c); }

    private static void Click(int x, int y)
    {
        Cursor.Position = new Point(x, y);
        Thread.Sleep(50);
        mouse_event(2, 0, 0, 0, IntPtr.Zero);
        Thread.Sleep(50);
        mouse_event(4, 0, 0, 0, IntPtr.Zero);
    }

    [DllImport("user32.dll")] private static extern bool InitializeTouchInjection(uint max, uint mode);
    [DllImport("user32.dll")] private static extern bool InjectTouchInput(uint count, ref TouchInfo info);

    [StructLayout(LayoutKind.Sequential)]
    private struct TouchInfo
    {
        public uint PointerType, PointerId, FrameId, PointerFlags;
        public IntPtr SourceDevice, Target;
        public Point Pixel, Himetric, PixelRaw, HimetricRaw;
        public uint Time, HistoryCount;
        public int InputData;
        public uint KeyStates;
        public ulong PerformanceCount;
        public int ButtonChange;
        public uint TouchFlags, TouchMask;
        public Bounds Contact, ContactRaw;
        public uint Orientation, Pressure;
    }

    private static bool Touch(int x, int y)
    {
        if (!InitializeTouchInjection(1, 1)) return false;
        var info = new TouchInfo
        {
            PointerType = 2, Pixel = new Point(x, y), TouchMask = 7, Orientation = 90, Pressure = 32000, PointerFlags = 0x10006,
            Contact = new Bounds { Left = x - 2, Top = y - 2, Right = x + 2, Bottom = y + 2 },
        };
        if (!InjectTouchInput(1, ref info)) return false;
        Thread.Sleep(60);
        info.PointerFlags = 0x40000;
        return InjectTouchInput(1, ref info);
    }

    private static void Shot(string name)
    {
        var area = Screen.PrimaryScreen.Bounds;
        using (var image = new Bitmap(area.Width, area.Height))
        {
            using (var g = Graphics.FromImage(image)) g.CopyFromScreen(Point.Empty, Point.Empty, area.Size);
            image.Save(Path.Combine(_shots, name + ".jpg"), System.Drawing.Imaging.ImageFormat.Jpeg);
        }
    }
}
