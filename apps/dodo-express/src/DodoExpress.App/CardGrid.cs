using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>Grade de cards desenhada diretamente. Não recebe foco: quem digita é sempre o campo de pesquisa.</summary>
    internal sealed class CardGrid : Control
    {
        private readonly ThumbnailCache _thumbs;
        private readonly VScrollBar _bar = new VScrollBar { Dock = DockStyle.Right, TabStop = false };
        private readonly Font _name = Theme.Font(10f, FontStyle.Bold);
        private readonly Font _code = Theme.Font(17f, FontStyle.Bold);
        private readonly Font _initial = Theme.Font(26f, FontStyle.Bold);
        private readonly Font _empty = Theme.Font(16f, FontStyle.Bold);
        private readonly int _gap = Theme.Px(10);

        private List<Product> _items = new List<Product>();
        private string _category = Category.Hortifruti;
        private int _columnsWanted, _photo = Theme.Px(96), _minWidth = Theme.Px(140);
        private int _pressedAt = -1, _pressedY, _pressedScroll;
        private bool _dragging;

        public int Selected { get; private set; } = -1;
        public Product? Current => Selected >= 0 && Selected < _items.Count ? _items[Selected] : null;
        public event Action? Picked;

        public CardGrid(ThumbnailCache thumbs)
        {
            _thumbs = thumbs;
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);
            SetStyle(ControlStyles.Selectable, false);
            BackColor = Theme.Background;
            _bar.ValueChanged += (_, __) => Invalidate();
            Controls.Add(_bar);
        }

        private int Columns => _columnsWanted > 0 ? _columnsWanted : Math.Max(1, (Area - _gap) / (_minWidth + _gap));
        private int Area => Math.Max(1, ClientSize.Width - _bar.Width);
        private int CardWidth => Math.Max(1, (Area - _gap) / Columns - _gap);
        private int CardHeight => _photo + Theme.Px(12) + _name.Height * 2 + _code.Height;
        private int RowHeight => CardHeight + _gap;
        private int MaxScroll => Math.Max(0, (_items.Count + Columns - 1) / Columns * RowHeight + _gap - ClientSize.Height);

        public void Configure(int columns, string size)
        {
            _columnsWanted = columns;
            _photo = Theme.Px(size == "P" ? 68 : size == "G" ? 132 : 96);
            _minWidth = Theme.Px(size == "P" ? 116 : size == "G" ? 176 : 140);
            UpdateBar();
        }

        /// <summary>Mostra os produtos e destaca o primeiro.</summary>
        public void ShowItems(string category, List<Product> items)
        {
            _category = category;
            _items = items;
            Selected = items.Count > 0 ? 0 : -1;
            UpdateBar();
            _bar.Value = 0;
            Invalidate();
        }

        public void MoveSelection(Move move)
        {
            Selected = GridNavigation.Next(Selected, _items.Count, Columns, Math.Max(1, ClientSize.Height / RowHeight), move);
            if (Selected >= 0)
            {
                var top = Selected / Columns * RowHeight;
                if (top < _bar.Value) ScrollTo(top);
                else if (top + RowHeight + _gap > _bar.Value + ClientSize.Height) ScrollTo(top + RowHeight + _gap - ClientSize.Height);
            }
            Invalidate();
        }

        public void ScrollBy(int delta) => ScrollTo(_bar.Value + delta);
        private void ScrollTo(int value) => _bar.Value = Math.Max(0, Math.Min(MaxScroll, value));

        private void UpdateBar()
        {
            var max = MaxScroll;
            _bar.Enabled = max > 0;
            _bar.SmallChange = Math.Max(1, RowHeight / 2);
            _bar.LargeChange = Math.Max(1, ClientSize.Height);
            _bar.Maximum = max + _bar.LargeChange - 1;
            if (_bar.Value > max) _bar.Value = max;
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            UpdateBar();
        }

        private Rectangle CardAt(int index) => new Rectangle(
            _gap + index % Columns * (CardWidth + _gap), _gap + index / Columns * RowHeight - _bar.Value, CardWidth, CardHeight);

        private int HitTest(Point point)
        {
            for (var i = 0; i < _items.Count; i++) if (CardAt(i).Contains(point)) return i;
            return -1;
        }

        // Toque e mouse: arrastar rola a lista; soltar sobre o mesmo card escolhe o produto.
        protected override void OnMouseDown(MouseEventArgs e)
        {
            if (e.Button != MouseButtons.Left) return;
            _pressedAt = HitTest(e.Location);
            _pressedY = e.Y;
            _pressedScroll = _bar.Value;
            _dragging = false;
            if (_pressedAt >= 0) { Selected = _pressedAt; Invalidate(); }
        }

        protected override void OnMouseMove(MouseEventArgs e)
        {
            if (e.Button != MouseButtons.Left) return;
            if (Math.Abs(e.Y - _pressedY) > Theme.Px(14)) _dragging = true;
            if (_dragging) ScrollTo(_pressedScroll + _pressedY - e.Y);
        }

        protected override void OnMouseUp(MouseEventArgs e)
        {
            if (e.Button != MouseButtons.Left) return;
            var index = _dragging ? -1 : HitTest(e.Location);
            if (index >= 0 && index == _pressedAt) Picked?.Invoke();
            _pressedAt = -1;
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            if (_items.Count == 0)
            {
                TextRenderer.DrawText(g, "NENHUM PRODUTO ENCONTRADO", _empty, new Rectangle(0, 0, Area, ClientSize.Height), Theme.Muted,
                    TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.WordBreak);
                return;
            }
            for (var i = 0; i < _items.Count; i++)
            {
                var card = CardAt(i);
                if (card.Bottom < 0 || card.Top > ClientSize.Height) continue;
                DrawCard(g, card, _items[i], i == Selected);
            }
        }

        private void DrawCard(Graphics g, Rectangle card, Product product, bool selected)
        {
            var accent = Theme.Of(_category);
            using (var path = Theme.Rounded(card, Theme.Px(8)))
            using (var fill = new SolidBrush(selected ? Theme.LightOf(_category) : Color.White))
            using (var pen = new Pen(selected ? accent : Theme.Line, selected ? Theme.Px(4) : 1))
            {
                g.FillPath(fill, path);
                g.DrawPath(pen, path);
            }
            var pad = Theme.Px(6);
            var photo = new Rectangle(card.X + pad, card.Y + pad, card.Width - pad * 2, _photo);
            var image = _thumbs.Get(product, photo.Size);
            if (image != null) g.DrawImageUnscaled(image, photo.Location);
            else
            {
                // Foto pendente: só a inicial, para não sugerir outro produto.
                using (var path = Theme.Rounded(photo, Theme.Px(6)))
                using (var fill = new SolidBrush(Theme.BlueLight)) g.FillPath(fill, path);
                TextRenderer.DrawText(g, product.Name.Substring(0, 1), _initial, photo, Theme.Blue,
                    TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix);
            }
            const TextFormatFlags center = TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix | TextFormatFlags.EndEllipsis;
            var name = new Rectangle(card.X + 2, photo.Bottom + Theme.Px(2), card.Width - 4, _name.Height * 2);
            TextRenderer.DrawText(g, product.Name, _name, name, Theme.Ink, center | TextFormatFlags.WordBreak);
            TextRenderer.DrawText(g, product.Code, _code, new Rectangle(card.X, name.Bottom, card.Width, _code.Height), accent, center);
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { _name.Dispose(); _code.Dispose(); _initial.Dispose(); _empty.Dispose(); }
            base.Dispose(disposing);
        }
    }
}
