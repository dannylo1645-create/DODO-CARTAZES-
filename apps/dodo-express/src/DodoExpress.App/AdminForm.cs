using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>Administração: só abre pelo ícone perto do relógio, nunca pelos atalhos do caixa.</summary>
    internal sealed class AdminForm : Form
    {
        private readonly TrayApp _app;
        private CatalogService Catalog => _app.Catalog;

        private readonly TextBox _query = new TextBox { Width = Theme.Px(220) };
        private readonly ComboBox _filter = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Width = Theme.Px(150) };
        private readonly ListView _products = NewList("Código", 90, "Produto", 300, "Categoria", 130, "Situação", 90, "Foto", 90, "Unidade", 80);
        private readonly Button _toggle;
        private readonly Label _summary = new Label { Dock = DockStyle.Bottom, Height = Theme.Px(28), TextAlign = ContentAlignment.MiddleLeft, ForeColor = Theme.Muted };
        private readonly ListView _pending = NewList("Código", 90, "Nome", 220, "Categoria", 130, "Observação", 380);

        private HotkeyBox[] _hotkeyBoxes = new HotkeyBox[0];

        public AdminForm(TrayApp app)
        {
            _app = app;
            Text = "Dodó Express — Administração";
            Icon = TrayApp.AppIcon();
            Font = Theme.Font(10f);
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.White;
            var area = Screen.PrimaryScreen.WorkingArea;
            Size = new Size(Math.Min(Theme.Px(940), area.Width), Math.Min(Theme.Px(680), area.Height));

            _toggle = MakeButton("Desativar", ToggleActive);
            var tabs = new TabControl { Dock = DockStyle.Fill, Padding = new Point(Theme.Px(14), Theme.Px(6)) };
            tabs.TabPages.Add(ProductsPage());
            tabs.TabPages.Add(PendingPage());
            tabs.TabPages.Add(SettingsPage());
            tabs.TabPages.Add(BackupPage());
            tabs.TabPages.Add(NetworkPage());
            Controls.Add(tabs);

            Catalog.Changed += Reload;
            FormClosed += (_, __) => { Catalog.Changed -= Reload; app.ResumeHotkeys(); };
            // Os atalhos só param enquanto se está de fato escolhendo um atalho novo.
            Deactivate += (_, __) => app.ResumeHotkeys();
            Activated += (_, __) => { if (_hotkeyBoxes.Any(b => b.Focused)) app.PauseHotkeys(); };
            Reload();
        }

        // ---- produtos ----

        private TabPage ProductsPage()
        {
            _filter.Items.AddRange(new object[] { "Todas", "HORTIFRUTI", "AÇOUGUE", "Sem foto", "Inativos" });
            _filter.SelectedIndex = 0;
            _filter.SelectedIndexChanged += (_, __) => Reload();
            _query.TextChanged += (_, __) => Reload();
            _products.DoubleClick += (_, __) => EditSelected();
            _products.SelectedIndexChanged += (_, __) => _toggle.Text = Selected<Product>(_products)?.Active == false ? "Reativar" : "Desativar";
            var bar = Bar(new Label { Text = "Pesquisar", AutoSize = true, Margin = new Padding(3, Theme.Px(10), 3, 0) }, _query, _filter,
                MakeButton("Novo produto", () => Edit(new Product { Category = _filter.SelectedIndex == 2 ? Category.Acougue : Category.Hortifruti })),
                MakeButton("Editar", EditSelected), _toggle);
            return Page("Produtos", _products, _summary, bar);
        }

        private void EditSelected()
        {
            var product = Selected<Product>(_products);
            if (product != null) Edit(product);
        }

        private void Edit(Product product)
        {
            using (var dialog = new ProductDialog(Catalog, product)) dialog.ShowDialog(this);
        }

        private void ToggleActive()
        {
            var product = Selected<Product>(_products);
            if (product != null) Try(() => Catalog.SetActive(product.Id, !product.Active));
        }

        private void Reload()
        {
            var category = _filter.SelectedIndex == 1 ? Category.Hortifruti : _filter.SelectedIndex == 2 ? Category.Acougue : null;
            var selected = Selected<Product>(_products)?.Id;
            var items = Catalog.List(category, _query.Text)
                .Where(p => (_filter.SelectedIndex != 3 || p.Photo == "") && (_filter.SelectedIndex != 4 || !p.Active))
                .Select(p => new ListViewItem(new[] { p.Code, p.Name, Category.Label(p.Category), p.Active ? "Ativo" : "Inativo", p.Photo == "" ? "PENDENTE" : "OK", p.Unit })
                {
                    Tag = p, Selected = p.Id == selected, ForeColor = p.Active ? Theme.Ink : Theme.Muted,
                }).ToArray();
            Fill(_products, items);
            _summary.Text = Catalog.Count + " produtos cadastrados, " + Catalog.WithoutPhoto + " com foto pendente.";
            Fill(_pending, Catalog.Pending().Select(x => new ListViewItem(new[] { x.Code, x.Name, Category.Label(x.Category), x.Note }) { Tag = x }).ToArray());
        }

        // ---- pendentes ----

        private TabPage PendingPage()
        {
            var note = new Label { Dock = DockStyle.Bottom, Height = Theme.Px(28), ForeColor = Theme.Muted, Text = "Itens daqui não aparecem no caixa até serem cadastrados com nome e código." };
            var bar = Bar(MakeButton("Confirmar e cadastrar", ConfirmPending), MakeButton("Anotar pendência", AddPending), MakeButton("Remover", RemovePending));
            return Page("Pendentes", _pending, note, bar);
        }

        private void ConfirmPending()
        {
            var item = Selected<PendingItem>(_pending);
            if (item == null) return;
            using (var dialog = new ProductDialog(Catalog, new Product { Code = item.Code, Name = item.Name, Category = item.Category }))
                if (dialog.ShowDialog(this) == DialogResult.OK) Try(() => Catalog.RemovePending(item));
        }

        private void AddPending()
        {
            using (var dialog = new Form { Text = "Anotar pendência", Font = Font, AutoScaleMode = AutoScaleMode.None, FormBorderStyle = FormBorderStyle.FixedDialog, StartPosition = FormStartPosition.CenterParent, MaximizeBox = false, MinimizeBox = false, BackColor = Color.White, ClientSize = new Size(Theme.Px(400), Theme.Px(270)) })
            {
                var code = new TextBox { MaxLength = 14 };
                var name = new TextBox { CharacterCasing = CharacterCasing.Upper };
                var category = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
                category.Items.AddRange(Category.All.Select(Category.Label).Cast<object>().ToArray());
                category.SelectedIndex = 0;
                var grid = Form2Columns(dialog);
                AddRow(grid, "Código", code);
                AddRow(grid, "Nome", name);
                AddRow(grid, "Categoria", category);
                var ok = MakeButton("Anotar", () => Try(() =>
                {
                    Catalog.AddPending(new PendingItem { Code = code.Text, Name = name.Text, Category = Category.All[category.SelectedIndex] });
                    dialog.Close();
                }));
                AddRow(grid, "", ok);
                dialog.AcceptButton = ok;
                dialog.ShowDialog(this);
            }
        }

        private void RemovePending()
        {
            var item = Selected<PendingItem>(_pending);
            if (item != null && Ask("Remover esta pendência?")) Try(() => Catalog.RemovePending(item));
        }

        // ---- configurações ----

        private TabPage SettingsPage()
        {
            var s = _app.Settings;
            var page = new TabPage("Configurações") { BackColor = Color.White, AutoScroll = true };
            var grid = Form2Columns(page);
            var hortifruti = new HotkeyBox(_app, s.HortifrutiModifiers, s.HortifrutiKey);
            var acougue = new HotkeyBox(_app, s.AcougueModifiers, s.AcougueKey);
            _hotkeyBoxes = new[] { hortifruti, acougue };
            var width = Number(480, 2400, s.Width);
            var height = Number(360, 1600, s.Height);
            var position = Choice(s.Position, "centro", "Centro", "alto-esquerda", "Alto, à esquerda", "alto-direita", "Alto, à direita", "baixo-esquerda", "Baixo, à esquerda", "baixo-direita", "Baixo, à direita");
            var columns = Number(0, 12, s.Columns);
            var card = Choice(s.CardSize, "P", "Pequeno", "M", "Médio", "G", "Grande");
            var cursor = Choice(s.CursorMode, "setas", "Seta para a esquerda (padrão)", "home", "Tecla Home", "nenhum", "Não mover o cursor");
            var delay = Number(0, 200, s.KeyDelayMs);
            var pdv = new ComboBox { Text = s.PdvProcess };
            pdv.DropDown += (_, __) => { pdv.Items.Clear(); pdv.Items.AddRange(OpenPrograms()); };
            var autostart = new CheckBox { Text = "Iniciar junto com o Windows", AutoSize = true, Checked = Autostart.Enabled };

            AddRow(grid, "Atalho do hortifruti", hortifruti);
            AddRow(grid, "Atalho do açougue", acougue);
            AddRow(grid, "Largura da janela", width);
            AddRow(grid, "Altura da janela", height);
            AddRow(grid, "Onde a janela abre", position);
            AddRow(grid, "Colunas (0 = automático)", columns);
            AddRow(grid, "Tamanho dos cards", card);
            AddRow(grid, "Voltar o cursor para antes do código", cursor);
            AddRow(grid, "Pausa entre teclas em ms (0 = nenhuma)", delay);
            AddRow(grid, "Digitar só neste programa (vazio = qualquer)", pdv);
            AddRow(grid, "", autostart);
            AddRow(grid, "", MakeButton("Salvar configurações", () => Try(() =>
            {
                if (hortifruti.Modifiers == acougue.Modifiers && hortifruti.Key == acougue.Key) throw new CatalogException("Os dois atalhos não podem ser iguais.");
                _app.SaveSettings(new Settings
                {
                    HortifrutiModifiers = hortifruti.Modifiers, HortifrutiKey = hortifruti.Key,
                    AcougueModifiers = acougue.Modifiers, AcougueKey = acougue.Key,
                    Width = (int)width.Value, Height = (int)height.Value, Position = ValueOf(position), Columns = (int)columns.Value,
                    CardSize = ValueOf(card), CursorMode = ValueOf(cursor), KeyDelayMs = (int)delay.Value, PdvProcess = pdv.Text.Trim(),
                    SeedApplied = _app.Settings.SeedApplied,
                });
                if (autostart.Checked != Autostart.Enabled) Autostart.Enabled = autostart.Checked;
                Info("Configurações salvas.");
            })));
            AddRow(grid, "", MakeButton("Abrir o PDV simulado (teste)", () => new TestForm(
                Hotkeys.Describe(_app.Settings.HortifrutiModifiers, _app.Settings.HortifrutiKey), Hotkeys.Describe(_app.Settings.AcougueModifiers, _app.Settings.AcougueKey)).Show()));
            if (!Autostart.IsAdministrator) AddRow(grid, "Se o PDV roda como administrador", MakeButton("Abrir como administrador", RunAsAdministrator));
            return page;
        }

        private void RunAsAdministrator()
        {
            // --dados: com a senha de outro usuário, o cadastro continua sendo o deste caixa.
            try { Process.Start(new ProcessStartInfo(Application.ExecutablePath, "--segundo-plano --assumir --dados \"" + Program.DataFolder + "\"") { Verb = "runas", UseShellExecute = true }); }
            catch (System.ComponentModel.Win32Exception) { return; }   // o usuário recusou
            _app.Quit();
        }

        private static object[] OpenPrograms()
        {
            var names = new List<string>();
            foreach (var p in Process.GetProcesses())
                using (p) if (p.MainWindowHandle != IntPtr.Zero && p.Id != Process.GetCurrentProcess().Id) names.Add(p.ProcessName);
            return names.Distinct().OrderBy(n => n).Cast<object>().ToArray();
        }

        // ---- backup ----

        private TabPage BackupPage()
        {
            const string filter = "Catálogo do Dodó Express|*.zip";
            var page = new TabPage("Backup") { BackColor = Color.White };
            var grid = Form2Columns(page);
            AddRow(grid, "Produtos e fotos em um só arquivo, para guardar ou levar a outro caixa", MakeButton("Salvar catálogo…", () =>
            {
                using (var dialog = new SaveFileDialog { Filter = filter, FileName = "catalogo-dodo-express-" + DateTime.Now.ToString("yyyy-MM-dd") + ".zip" })
                    if (dialog.ShowDialog(this) == DialogResult.OK) Try(() => { Catalog.Export().Write(dialog.FileName); Info("Catálogo salvo."); });
            }));
            AddRow(grid, "Substitui todos os produtos deste computador (o catálogo atual é guardado antes)", MakeButton("Abrir catálogo…", () =>
            {
                using (var dialog = new OpenFileDialog { Filter = filter })
                {
                    if (dialog.ShowDialog(this) != DialogResult.OK) return;
                    Try(() =>
                    {
                        var package = CatalogPackage.Read(dialog.FileName);
                        if (!Ask("Trocar os " + Catalog.Count + " produtos atuais pelos " + package.Catalog.Products.Count + " do arquivo?")) return;
                        var backups = Path.Combine(Program.DataFolder, "backups");
                        Directory.CreateDirectory(backups);
                        if (Catalog.Count > 0) Catalog.Export().Write(Path.Combine(backups, "antes-de-importar-" + DateTime.Now.ToString("yyyy-MM-dd-HHmmss") + ".zip"));
                        Catalog.Import(package);
                        Info("Catálogo aberto com " + Catalog.Count + " produtos.");
                    });
                }
            }));
            AddRow(grid, "Pasta onde os dados ficam neste computador", MakeButton("Abrir pasta", () => Process.Start("explorer.exe", "\"" + Program.DataFolder + "\"")));
            return page;
        }

        // ---- outros caixas ----

        private TabPage NetworkPage()
        {
            var text = new Label { Dock = DockStyle.Top, Height = Theme.Px(96), ForeColor = Theme.Ink, Padding = new Padding(Theme.Px(8)), UseMnemonic = false };
            var page = new TabPage("Outros caixas") { BackColor = Color.White, Padding = new Padding(Theme.Px(8)) };
            Action refresh;
            if (_app.Server != null)
            {
                var server = _app.Server;
                var list = NewList("Caixa", 220, "Produtos", 160, "Programa", 160, "Último contato", 160);
                page.Controls.Add(list);
                text.Text = "Este é o computador principal. O que você mudar aqui nos produtos, códigos e fotos vai sozinho para os outros caixas, em cerca de um minuto. "
                    + "Quando instalar uma versão nova do programa aqui, eles também se atualizam, quando ficam 5 minutos parados. Deixe este computador ligado na mesma rede.";
                refresh = () => Fill(list, server.Seen().Select(c => new ListViewItem(new[]
                {
                    c.Name, c.Catalog == server.CatalogId ? "em dia" : "atualizando", c.Version + (c.Version == StoreClient.OwnVersion.ToString() ? "" : " (esperando)"), c.At.ToString("HH:mm:ss"),
                })).ToArray());
            }
            else if (_app.Client != null)
            {
                var client = _app.Client;
                var button = MakeButton("Atualizar agora", () => System.Threading.Tasks.Task.Run(() => client.Check(true)));
                page.Controls.Add(Bar(button));
                refresh = () => text.Text = "Este caixa recebe os produtos e as versões do programa do computador " + _app.Network!.Principal
                    + ". Faça as mudanças lá: o que for mudado aqui é trocado na próxima mudança de lá (com cópia na pasta backups).\n\n" + client.Situation;
            }
            else
            {
                refresh = () => { };
                text.Text = _app.ServerProblem != "" ? "Não consegui abrir a ligação com os outros caixas: " + _app.ServerProblem
                    : "Este instalador não traz a ligação com os outros computadores do mercado.";
            }
            page.Controls.Add(text);
            var timer = new Timer { Interval = 2000 };
            timer.Tick += (_, __) => refresh();
            page.VisibleChanged += (_, __) => { timer.Enabled = page.Visible; if (page.Visible) refresh(); };
            FormClosed += (_, __) => timer.Dispose();
            return page;
        }

        // ---- apoio ----

        private void Try(Action action)
        {
            try { action(); }
            catch (Exception e) when (e is CatalogException || e is IOException || e is UnauthorizedAccessException)
            {
                MessageBox.Show(this, e.Message, "Dodó Express", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private void Info(string text) => MessageBox.Show(this, text, "Dodó Express", MessageBoxButtons.OK, MessageBoxIcon.Information);
        private bool Ask(string text) => MessageBox.Show(this, text, "Dodó Express", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes;

        private static T? Selected<T>(ListView list) where T : class => list.SelectedItems.Count == 0 ? null : (T)list.SelectedItems[0].Tag;

        private static ListView NewList(params object[] titlesAndWidths)
        {
            var list = new ListView { Dock = DockStyle.Fill, View = View.Details, FullRowSelect = true, HideSelection = false, MultiSelect = false };
            for (var i = 0; i < titlesAndWidths.Length; i += 2) list.Columns.Add((string)titlesAndWidths[i], Theme.Px((int)titlesAndWidths[i + 1]));
            return list;
        }

        private static void Fill(ListView list, ListViewItem[] items)
        {
            list.BeginUpdate();
            list.Items.Clear();
            list.Items.AddRange(items);
            list.EndUpdate();
        }

        private static TabPage Page(string title, Control fill, Control bottom, Control top)
        {
            var page = new TabPage(title) { BackColor = Color.White, Padding = new Padding(Theme.Px(8)) };
            page.Controls.Add(fill);
            page.Controls.Add(bottom);
            page.Controls.Add(top);
            return page;
        }

        private static FlowLayoutPanel Bar(params Control[] controls)
        {
            var bar = new FlowLayoutPanel { Dock = DockStyle.Top, Height = Theme.Px(50) };
            foreach (var c in controls)
            {
                if (c is TextBox || c is ComboBox) c.Margin = new Padding(3, Theme.Px(7), 3, 0);
                bar.Controls.Add(c);
            }
            return bar;
        }

        private static Button MakeButton(string text, Action action)
        {
            var b = new Button { Text = text, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, FlatStyle = FlatStyle.Flat, Padding = new Padding(Theme.Px(6), Theme.Px(3), Theme.Px(6), Theme.Px(3)) };
            b.FlatAppearance.BorderColor = Theme.Line;
            b.Click += (_, __) => action();
            return b;
        }

        private static TableLayoutPanel Form2Columns(Control parent)
        {
            var grid = new TableLayoutPanel { Dock = DockStyle.Top, AutoSize = true, ColumnCount = 2, Padding = new Padding(Theme.Px(16)) };
            grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 45));
            grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 55));
            parent.Controls.Add(grid);
            return grid;
        }

        private static void AddRow(TableLayoutPanel grid, string label, Control control)
        {
            var row = grid.RowCount++;
            if (control is TextBox || control is ComboBox || control is NumericUpDown) control.Width = Theme.Px(260);
            control.Margin = new Padding(3, Theme.Px(6), 3, Theme.Px(6));
            grid.Controls.Add(new Label { Text = label, AutoSize = true, Anchor = AnchorStyles.Left, ForeColor = Theme.Ink }, 0, row);
            grid.Controls.Add(control, 1, row);
        }

        private static NumericUpDown Number(int min, int max, int value) => new NumericUpDown { Minimum = min, Maximum = max, Value = Math.Max(min, Math.Min(max, value)) };

        private static ComboBox Choice(string current, params string[] valuesAndLabels)
        {
            var values = valuesAndLabels.Where((_, i) => i % 2 == 0).ToArray();
            var box = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Tag = values };
            box.Items.AddRange(valuesAndLabels.Where((_, i) => i % 2 == 1).Cast<object>().ToArray());
            box.SelectedIndex = Math.Max(0, Array.IndexOf(values, current));
            return box;
        }

        private static string ValueOf(ComboBox box) => ((string[])box.Tag)[box.SelectedIndex];
    }

    /// <summary>Campo que captura a combinação apertada. Exige Ctrl ou Alt para não roubar teclas do PDV.</summary>
    internal sealed class HotkeyBox : TextBox
    {
        private readonly TrayApp _app;
        public int Modifiers { get; private set; }
        public int Key { get; private set; }

        public HotkeyBox(TrayApp app, int modifiers, int key)
        {
            _app = app;
            Modifiers = modifiers;
            Key = key;
            ReadOnly = true;
            BackColor = Color.White;
            Text = Hotkeys.Describe(modifiers, key);
        }

        protected override void OnEnter(EventArgs e) { _app.PauseHotkeys(); base.OnEnter(e); }
        protected override void OnLeave(EventArgs e) { _app.ResumeHotkeys(); base.OnLeave(e); }

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            var key = keyData & Keys.KeyCode;
            if (key == Keys.Tab) return base.ProcessCmdKey(ref msg, keyData);
            if (key == Keys.ControlKey || key == Keys.Menu || key == Keys.ShiftKey) return true;
            var modifiers = ((keyData & Keys.Alt) != 0 ? Settings.ModAlt : 0) | ((keyData & Keys.Control) != 0 ? Settings.ModControl : 0) | ((keyData & Keys.Shift) != 0 ? Settings.ModShift : 0);
            if ((modifiers & (Settings.ModAlt | Settings.ModControl)) == 0 && (key < Keys.F1 || key > Keys.F24)) return true;
            Modifiers = modifiers;
            Key = (int)key;
            Text = Hotkeys.Describe(modifiers, Key);
            return true;
        }
    }
}
