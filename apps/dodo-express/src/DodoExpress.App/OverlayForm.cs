using System;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>A janela rápida do caixa.</summary>
    internal sealed class OverlayForm : Form
    {
        private readonly CatalogService _catalog;
        private readonly Func<Settings> _settings;
        private readonly CardGrid _grid;
        private readonly Panel _header = new Panel { Dock = DockStyle.Top, Height = Theme.Px(46), BackColor = Theme.Blue };
        private readonly Label _title = new Label { Dock = DockStyle.Fill, ForeColor = Color.White, Font = Theme.Font(13f, FontStyle.Bold), TextAlign = ContentAlignment.MiddleLeft, UseMnemonic = false };
        private readonly FlatTab _exit = new FlatTab { Text = "ESC — SAIR", Dock = DockStyle.Right, Width = Theme.Px(130), ForeColor = Color.White, BackColor = Theme.Ink, Font = Theme.Font(11f, FontStyle.Bold) };
        private readonly TableLayoutPanel _tabs = new TableLayoutPanel { Dock = DockStyle.Top, Height = Theme.Px(44), ColumnCount = 2, RowCount = 1 };
        private readonly FlatTab _hortifruti = new FlatTab { Dock = DockStyle.Fill, Margin = Padding.Empty, Font = Theme.Font(11f, FontStyle.Bold) };
        private readonly FlatTab _acougue = new FlatTab { Dock = DockStyle.Fill, Margin = Padding.Empty, Font = Theme.Font(11f, FontStyle.Bold) };
        private readonly Panel _searchBox = new Panel { Dock = DockStyle.Top, Height = Theme.Px(54), BackColor = Color.White };
        private readonly TextBox _search = new TextBox { BorderStyle = BorderStyle.None, Font = Theme.Font(18f), ForeColor = Theme.Ink, MaxLength = 60, ShortcutsEnabled = false };

        private string _category = Category.Hortifruti;
        private PdvTarget? _target;
        private bool _closing;

        /// <summary>Código que não pôde ser digitado (produto, motivo).</summary>
        public event Action<Product, string>? Failed;

        public OverlayForm(CatalogService catalog, ThumbnailCache thumbs, Func<Settings> settings)
        {
            _catalog = catalog;
            _settings = settings;
            _grid = new CardGrid(thumbs) { Dock = DockStyle.Fill };
            Text = "Dodó Express";
            AutoScaleMode = AutoScaleMode.None;
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            ShowInTaskbar = false;
            TopMost = true;
            KeyPreview = true;
            BackColor = Theme.Blue;
            Padding = new Padding(Theme.Px(2));

            _title.Padding = new Padding(Theme.Px(12), 0, 0, 0);
            _header.Controls.Add(_title);
            _header.Controls.Add(_exit);
            _tabs.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
            _tabs.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
            _tabs.Controls.Add(_hortifruti, 0, 0);
            _tabs.Controls.Add(_acougue, 1, 0);
            _searchBox.Controls.Add(_search);
            _searchBox.Resize += (_, __) => PlaceSearch();
            _searchBox.Paint += PaintSearch;
            _searchBox.Click += (_, __) => _search.Focus();
            Controls.Add(_grid);
            Controls.Add(_searchBox);
            Controls.Add(_tabs);
            Controls.Add(_header);

            _search.HandleCreated += (_, __) => Native.SendMessage(_search.Handle, Native.EM_SETCUEBANNER, (IntPtr)1, "Digite o nome ou o código");
            _exit.Click += (_, __) => Dismiss();
            _hortifruti.Click += (_, __) => Switch(Category.Hortifruti);
            _acougue.Click += (_, __) => Switch(Category.Acougue);
            _search.TextChanged += (_, __) => { _searchBox.Invalidate(); Refill(); };
            _grid.Picked += Pick;
            _catalog.Changed += () => { if (Visible) Refill(); };
        }

        public void Open(string category)
        {
            if (Visible)
            {
                if (!_closing) Switch(category);
                return;
            }
            _target = PdvTarget.Capture(_settings());
            Native.EnableWindow(Handle, true);   // uma mensagem aberta na administração não pode travar o caixa
            _closing = false;
            _search.ReadOnly = false;
            _search.Clear();
            Place();
            Switch(category);
            Show();
            Activate();
            Native.SetForegroundWindow(Handle);
            _search.Focus();
        }

        private void Place()
        {
            var s = _settings();
            var area = (_target != null ? Screen.FromHandle(_target.Window) : Screen.PrimaryScreen).WorkingArea;
            var margin = Theme.Px(12);
            Size = new Size(Math.Min(Theme.Px(s.Width), area.Width - margin * 2), Math.Min(Theme.Px(s.Height), area.Height - margin * 2));
            var x = s.Position.EndsWith("esquerda") ? area.Left + margin : s.Position.EndsWith("direita") ? area.Right - Width - margin : area.Left + (area.Width - Width) / 2;
            var y = s.Position.StartsWith("alto") ? area.Top + margin : s.Position.StartsWith("baixo") ? area.Bottom - Height - margin : area.Top + (area.Height - Height) / 2;
            Location = new Point(x, y);
            _grid.Configure(s.Columns, s.CardSize);
        }

        private void Switch(string category)
        {
            var s = _settings();
            _category = category;
            _title.Text = Category.Label(category) + " — COMERCIAL DODÓ";
            _hortifruti.Text = "HORTIFRUTI — " + Hotkeys.Describe(s.HortifrutiModifiers, s.HortifrutiKey);
            _acougue.Text = "AÇOUGUE — " + Hotkeys.Describe(s.AcougueModifiers, s.AcougueKey);
            PaintTab(_hortifruti, Category.Hortifruti);
            PaintTab(_acougue, Category.Acougue);
            _searchBox.Invalidate();
            if (_search.TextLength > 0) _search.Clear();   // o evento de texto já refaz a lista
            else Refill();
            _search.Focus();
        }

        private void PaintTab(FlatTab tab, string category)
        {
            var active = category == _category;
            tab.BackColor = active ? Theme.Of(category) : Theme.LightOf(category);
            tab.ForeColor = active ? Color.White : Theme.Of(category);
            tab.FlatAppearance.MouseOverBackColor = tab.FlatAppearance.MouseDownBackColor = tab.BackColor;
        }

        private void Refill() => _grid.ShowItems(_category, _catalog.Search(_category, _search.Text));

        private void PlaceSearch()
        {
            var pad = Theme.Px(22);
            _search.SetBounds(pad, (_searchBox.Height - _search.Height) / 2, _searchBox.Width - pad * 2, _search.Height);
        }

        private void PaintSearch(object sender, PaintEventArgs e)
        {
            using (var pen = new Pen(Theme.Of(_category), Theme.Px(2)))
            using (var path = Theme.Rounded(Rectangle.Inflate(_searchBox.ClientRectangle, -Theme.Px(8), -Theme.Px(6)), Theme.Px(6)))
            {
                e.Graphics.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                e.Graphics.DrawPath(pen, path);
            }
        }

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            if (_closing) return true;
            switch (keyData & Keys.KeyCode)
            {
                case Keys.Escape: Dismiss(); return true;
                case Keys.Enter: Pick(); return true;
                case Keys.Left: _grid.MoveSelection(Core.Move.Left); return true;
                case Keys.Right: _grid.MoveSelection(Core.Move.Right); return true;
                case Keys.Up: _grid.MoveSelection(Core.Move.Up); return true;
                case Keys.Down: _grid.MoveSelection(Core.Move.Down); return true;
                case Keys.PageUp: _grid.MoveSelection(Core.Move.PageUp); return true;
                case Keys.PageDown: _grid.MoveSelection(Core.Move.PageDown); return true;
                case Keys.Tab: return true;
            }
            return base.ProcessCmdKey(ref msg, keyData);
        }

        protected override void OnMouseWheel(MouseEventArgs e) => _grid.ScrollBy(-e.Delta);

        private async void Pick()
        {
            var product = _grid.Current;
            if (_closing || product == null) return;
            var target = _target;
            if (!await CloseAndReturn()) return;
            var problem = target == null ? "O PDV não estava aberto na frente." : await target.TypeAsync(product.Code, _settings());
            if (problem == null) return;
            if (target != null) problem += " " + target.Diagnosis();
            Failed?.Invoke(product, problem);
        }

        private async void Dismiss()
        {
            if (!_closing) await CloseAndReturn();
        }

        /// <summary>
        /// Espera o operador soltar as teclas antes de devolver o foco: assim nem a repetição do Enter/ESC
        /// nem um Alt ainda apertado chegam ao PDV.
        /// </summary>
        private async Task<bool> CloseAndReturn()
        {
            _closing = true;
            _search.ReadOnly = true;
            for (var i = 0; AnyKeyDown(); i++)
            {
                if (i == 300) { _closing = false; _search.ReadOnly = false; return false; }
                await Task.Delay(10);
                if (!Visible) return false;   // o operador clicou em outra janela
            }
            _target?.Activate();
            Hide();
            return true;
        }

        private static bool AnyKeyDown() => new[]
        {
            Native.VK_RETURN, Native.VK_ESCAPE, Native.VK_MENU, Native.VK_CONTROL, Native.VK_SHIFT, Native.VK_LWIN, Native.VK_RWIN, Native.VK_LBUTTON,
        }.Any(Native.IsDown);

        // Clicar fora fecha sem inserir nada.
        protected override void OnDeactivate(EventArgs e)
        {
            base.OnDeactivate(e);
            Hide();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Dismiss(); }
            base.OnFormClosing(e);
        }

        // Soltar o Alt do atalho não pode abrir o menu da janela.
        protected override void WndProc(ref Message m)
        {
            if (m.Msg == Native.WM_SYSCOMMAND && ((int)(long)m.WParam & 0xFFF0) == Native.SC_KEYMENU) return;
            base.WndProc(ref m);
        }
    }
}
