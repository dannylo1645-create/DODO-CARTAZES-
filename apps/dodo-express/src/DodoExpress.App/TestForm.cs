using System.Drawing;
using System.Windows.Forms;

namespace DodoExpress.App
{
    /// <summary>PDV simulado: recebe o código como o sistema de vendas receberia, sem registrar venda nenhuma.</summary>
    internal sealed class TestForm : Form
    {
        public TestForm(string hortifruti, string acougue)
        {
            Text = "PDV simulado (teste)";
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Theme.Background;
            ClientSize = new Size(Theme.Px(720), Theme.Px(460));
            Padding = new Padding(Theme.Px(20));
            var help = new Label
            {
                Dock = DockStyle.Top, Height = Theme.Px(100), Font = Theme.Font(11f), ForeColor = Theme.Ink, UseMnemonic = false,
                Text = "1. Clique no campo e aperte " + hortifruti + " ou " + acougue + ".\n2. Escolha um produto. O código aparece com o cursor antes do primeiro número.\n3. Digite 2* e aperte Enter: o campo deve ficar como 2*código.",
            };
            var field = new TextBox { Dock = DockStyle.Top, Font = Theme.Font(30f, FontStyle.Bold), ForeColor = Theme.Ink };
            var status = new Label { Dock = DockStyle.Top, Height = Theme.Px(36), Font = Theme.Font(11f, FontStyle.Bold), ForeColor = Theme.Muted, TextAlign = ContentAlignment.MiddleLeft };
            var log = new ListBox { Dock = DockStyle.Fill, Font = Theme.Font(13f), IntegralHeight = false };
            void Update() => status.Text = "Posição do cursor: " + field.SelectionStart + (field.TextLength > 0 && field.SelectionStart == 0 ? "  (antes do código)" : "");
            field.KeyUp += (_, __) => Update();
            field.MouseUp += (_, __) => Update();
            field.TextChanged += (_, __) => Update();
            field.KeyDown += (_, e) =>
            {
                if (e.KeyCode != Keys.Enter) return;
                e.SuppressKeyPress = true;
                log.Items.Insert(0, "Enter recebido:  " + (field.TextLength == 0 ? "(campo vazio)" : field.Text));
                field.Clear();
            };
            Update();
            Controls.Add(log);
            Controls.Add(status);
            Controls.Add(field);
            Controls.Add(help);
            Shown += (_, __) => field.Focus();
        }
    }
}
