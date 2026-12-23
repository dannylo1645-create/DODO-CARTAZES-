using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>Cadastro ou edição de um produto.</summary>
    internal sealed class ProductDialog : Form
    {
        private readonly CatalogService _catalog;
        private readonly Product _product;
        private readonly TextBox _name = new TextBox { CharacterCasing = CharacterCasing.Upper, MaxLength = 60 };
        private readonly TextBox _code = new TextBox { MaxLength = 14 };
        private readonly ComboBox _category = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
        private readonly TextBox _aliases = new TextBox { CharacterCasing = CharacterCasing.Upper };
        private readonly ComboBox _unit = new ComboBox { MaxLength = 12 };
        private readonly CheckBox _active = new CheckBox { Text = "Ativo (aparece no caixa)", AutoSize = true };
        private readonly PictureBox _picture = new PictureBox { SizeMode = PictureBoxSizeMode.Zoom, BorderStyle = BorderStyle.FixedSingle, BackColor = Color.White };
        private byte[]? _newPhoto;
        private bool _removePhoto;

        public ProductDialog(CatalogService catalog, Product product)
        {
            _catalog = catalog;
            _product = product;
            Text = product.Id == "" ? "Novo produto" : "Editar produto";
            Font = Theme.Font(10.5f);
            AutoScaleMode = AutoScaleMode.None;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterParent;
            MaximizeBox = MinimizeBox = ShowInTaskbar = false;
            BackColor = Color.White;
            ClientSize = new Size(Theme.Px(660), Theme.Px(400));

            _category.Items.AddRange(Category.All.Select(Category.Label).Cast<object>().ToArray());
            _unit.Items.AddRange(new object[] { "", "KG", "UND", "PCT", "CX", "BANDEJA" });
            _name.Text = product.Name;
            _code.Text = product.Code;
            _category.SelectedIndex = Array.IndexOf(Category.All, product.Category);
            _aliases.Text = string.Join(", ", product.Aliases);
            _unit.Text = product.Unit;
            _active.Checked = product.Active;
            _code.KeyPress += (_, e) => e.Handled = !char.IsControl(e.KeyChar) && (e.KeyChar < '0' || e.KeyChar > '9');

            var y = Theme.Px(18);
            void Row(string label, Control control)
            {
                Controls.Add(new Label { Text = label, AutoSize = true, Location = new Point(Theme.Px(20), y), ForeColor = Theme.Muted });
                control.SetBounds(Theme.Px(20), y + Theme.Px(22), Theme.Px(360), control.Height);
                Controls.Add(control);
                y += Theme.Px(62);
            }
            Row("Nome", _name);
            Row("Código do PDV", _code);
            Row("Categoria", _category);
            Row("Outros nomes para a pesquisa (separe com vírgula)", _aliases);
            Row("Unidade (opcional, ainda não aparece no caixa)", _unit);

            _picture.SetBounds(Theme.Px(410), Theme.Px(20), Theme.Px(230), Theme.Px(200));
            Controls.Add(_picture);
            Controls.Add(Button("Escolher foto…", 410, 230, 135, ChoosePhoto));
            Controls.Add(Button("Tirar foto", 550, 230, 90, () => { _newPhoto = null; _removePhoto = true; ShowPhoto(null); }));
            _active.Location = new Point(Theme.Px(410), Theme.Px(285));
            Controls.Add(_active);

            var save = Button("Salvar", 410, 345, 110, Save);
            save.BackColor = Theme.Blue;
            save.ForeColor = Color.White;
            var cancel = Button("Cancelar", 530, 345, 110, Close);
            Controls.Add(save);
            Controls.Add(cancel);
            AcceptButton = save;
            CancelButton = cancel;
            ShowPhoto(catalog.Photo(product));
        }

        private static Button Button(string text, int x, int y, int width, Action action)
        {
            var b = new Button { Text = text, FlatStyle = FlatStyle.Flat, Bounds = new Rectangle(Theme.Px(x), Theme.Px(y), Theme.Px(width), Theme.Px(38)) };
            b.Click += (_, __) => action();
            return b;
        }

        private void ShowPhoto(byte[]? content)
        {
            _picture.Image?.Dispose();
            _picture.Image = null;
            if (content == null) return;
            try { _picture.Image = PhotoFile.Decode(content); }
            catch (CatalogException) { }
        }

        private void ChoosePhoto()
        {
            using (var dialog = new OpenFileDialog { Title = "Foto do produto", Filter = "Fotos|*.jpg;*.jpeg;*.png;*.webp;*.bmp" })
            {
                if (dialog.ShowDialog(this) != DialogResult.OK) return;
                try
                {
                    _newPhoto = PhotoFile.Prepare(File.ReadAllBytes(dialog.FileName));
                    _removePhoto = false;
                    ShowPhoto(_newPhoto);
                }
                catch (Exception e) when (e is CatalogException || e is IOException || e is UnauthorizedAccessException) { Warn(e.Message); }
            }
        }

        private void Save()
        {
            var item = _product.Clone();
            item.Name = _name.Text;
            item.Code = _code.Text;
            item.Category = Category.All[_category.SelectedIndex];
            item.Aliases = _aliases.Text.Split(',').ToList();
            item.Unit = _unit.Text;
            item.Active = _active.Checked;
            try
            {
                var saved = _catalog.Save(item);
                _product.Id = saved.Id;   // se só a foto falhar, tentar de novo não duplica o produto
                if (_newPhoto != null) _catalog.SetPhoto(saved.Id, _newPhoto, ".jpg");
                else if (_removePhoto && saved.Photo != "") _catalog.RemovePhoto(saved.Id);
                DialogResult = DialogResult.OK;
            }
            catch (Exception e) when (e is CatalogException || e is IOException || e is UnauthorizedAccessException) { Warn(e.Message); }
        }

        private void Warn(string text) => MessageBox.Show(this, text, "Dodó Express", MessageBoxButtons.OK, MessageBoxIcon.Warning);

        protected override void Dispose(bool disposing)
        {
            if (disposing) _picture.Image?.Dispose();
            base.Dispose(disposing);
        }
    }
}
