using System.Drawing;
using System.Windows.Forms;

namespace DodoExpress.App
{
    /// <summary>Aviso que aparece por alguns segundos sem tirar o foco do PDV.</summary>
    internal sealed class Notice : Form
    {
        private readonly Timer _timer = new Timer { Interval = 15000 };

        private Notice(string title, string text)
        {
            FormBorderStyle = FormBorderStyle.None;
            AutoScaleMode = AutoScaleMode.None;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            BackColor = Theme.Ink;
            Padding = new Padding(Theme.Px(16));
            Size = new Size(Theme.Px(480), Theme.Px(200));
            var area = Screen.PrimaryScreen.WorkingArea;
            Location = new Point(area.Right - Width - Theme.Px(16), area.Bottom - Height - Theme.Px(16));
            var body = new Label { Dock = DockStyle.Fill, Text = text, ForeColor = Color.White, Font = Theme.Font(10.5f), UseMnemonic = false };
            var head = new Label { Dock = DockStyle.Top, Height = Theme.Px(44), Text = title, ForeColor = Color.White, Font = Theme.Font(16f, FontStyle.Bold), UseMnemonic = false, AutoEllipsis = true };
            Controls.Add(body);
            Controls.Add(head);
            body.Click += (_, __) => Close();
            head.Click += (_, __) => Close();
            _timer.Tick += (_, __) => Close();
            _timer.Start();
        }

        private static Notice? _current;

        public static void Show(string title, string text)
        {
            _current?.Close();
            _current = new Notice(title, text);
            _current.Show();
        }

        protected override bool ShowWithoutActivation => true;

        protected override CreateParams CreateParams
        {
            get
            {
                var p = base.CreateParams;
                p.ExStyle |= 0x08000000 | 0x00000008;   // WS_EX_NOACTIVATE | WS_EX_TOPMOST
                return p;
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { _timer.Dispose(); if (_current == this) _current = null; }
            base.Dispose(disposing);
        }
    }
}
