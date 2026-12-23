using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>Cores da identidade do Comercial Dodó (as mesmas de packages/ui/src/tokens.css) e medidas por DPI.</summary>
    internal static class Theme
    {
        public static readonly Color Ink = ColorTranslator.FromHtml("#08254d");
        public static readonly Color Blue = ColorTranslator.FromHtml("#0b3570");
        public static readonly Color BlueLight = ColorTranslator.FromHtml("#e6effb");
        public static readonly Color Background = ColorTranslator.FromHtml("#f3f7fd");
        public static readonly Color Line = ColorTranslator.FromHtml("#c9d1dc");
        public static readonly Color Muted = ColorTranslator.FromHtml("#5b6676");
        public static readonly Color Green = ColorTranslator.FromHtml("#12805c");
        public static readonly Color GreenLight = ColorTranslator.FromHtml("#dcf3ea");
        public static readonly Color Red = ColorTranslator.FromHtml("#c1121f");
        public static readonly Color RedLight = ColorTranslator.FromHtml("#fce3e5");

        public static Color Of(string category) => category == Category.Acougue ? Red : Green;
        public static Color LightOf(string category) => category == Category.Acougue ? RedLight : GreenLight;

        private static readonly float Scale = ReadScale();
        private static float ReadScale() { using (var g = Graphics.FromHwnd(System.IntPtr.Zero)) return g.DpiX / 96f; }

        public static int Px(int value) => (int)(value * Scale + 0.5f);
        public static Font Font(float points, FontStyle style = FontStyle.Regular) => new Font("Segoe UI", points, style);

        public static GraphicsPath Rounded(Rectangle r, int radius)
        {
            var d = radius * 2;
            var path = new GraphicsPath();
            path.AddArc(r.X, r.Y, d, d, 180, 90);
            path.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            path.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            path.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }
    }

    /// <summary>Botão plano que não tira o foco do campo de pesquisa.</summary>
    internal sealed class FlatTab : Button
    {
        public FlatTab()
        {
            SetStyle(ControlStyles.Selectable, false);
            TabStop = false;
            FlatStyle = FlatStyle.Flat;
            FlatAppearance.BorderSize = 0;
            UseMnemonic = false;
        }
    }
}
