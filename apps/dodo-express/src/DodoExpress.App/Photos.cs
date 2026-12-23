using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using DodoExpress.Core;

namespace DodoExpress.App
{
    /// <summary>Miniaturas em memória, já no tamanho do card.</summary>
    internal sealed class ThumbnailCache : IDisposable
    {
        private readonly CatalogService _catalog;
        private readonly Dictionary<string, Image?> _images = new Dictionary<string, Image?>();
        private Size _size;

        public ThumbnailCache(CatalogService catalog)
        {
            _catalog = catalog;
            catalog.Changed += Clear;
        }

        public Image? Get(Product product, Size size)
        {
            if (product.Photo == "") return null;
            if (size != _size) { Clear(); _size = size; }
            if (_images.TryGetValue(product.Photo, out var cached)) return cached;
            Image? image = null;
            var content = _catalog.Photo(product);
            if (content != null)
                try { using (var full = PhotoFile.Decode(content)) image = PhotoFile.Fit(full, size); }
                catch (CatalogException) { }   // foto danificada aparece como pendente
            return _images[product.Photo] = image;
        }

        private void Clear()
        {
            foreach (var image in _images.Values) image?.Dispose();
            _images.Clear();
        }

        public void Dispose() => Clear();
    }

    internal static class PhotoFile
    {
        private const int StoredSize = 480;

        /// <summary>Lê a foto escolhida e devolve um JPG quadrado, leve e com fundo branco.</summary>
        public static byte[] Prepare(byte[] content)
        {
            using (var source = Decode(content))
            using (var fitted = Fit(source, new Size(StoredSize, StoredSize)))
            using (var memory = new MemoryStream())
            using (var options = new EncoderParameters(1))
            {
                options.Param[0] = new EncoderParameter(Encoder.Quality, 88L);
                fitted.Save(memory, ImageCodecInfo.GetImageEncoders().First(c => c.FormatID == ImageFormat.Jpeg.Guid), options);
                return memory.ToArray();
            }
        }

        public static Bitmap Decode(byte[] content)
        {
            try
            {
                using (var stream = new MemoryStream(content))
                using (var image = Image.FromStream(stream))
                {
                    ApplyOrientation(image);
                    return new Bitmap(image);
                }
            }
            catch (ArgumentException) { return DecodeWithWindows(content); }
        }

        // O GDI+ não lê .webp; o Windows 10/11 lê quando a extensão de imagens WebP está instalada (vem de fábrica).
        private static Bitmap DecodeWithWindows(byte[] content)
        {
            try
            {
                using (var input = new MemoryStream(content))
                using (var output = new MemoryStream())
                {
                    var frame = System.Windows.Media.Imaging.BitmapFrame.Create(input,
                        System.Windows.Media.Imaging.BitmapCreateOptions.None, System.Windows.Media.Imaging.BitmapCacheOption.OnLoad);
                    var png = new System.Windows.Media.Imaging.PngBitmapEncoder();
                    png.Frames.Add(frame);
                    png.Save(output);
                    output.Position = 0;
                    using (var image = Image.FromStream(output)) return new Bitmap(image);
                }
            }
            catch (Exception e) when (!(e is OutOfMemoryException))
            {
                throw new CatalogException("Não consegui abrir esta imagem. Use uma foto JPG ou PNG.");
            }
        }

        // Fotos de celular guardam a rotação à parte.
        private static void ApplyOrientation(Image image)
        {
            const int orientation = 0x0112;
            if (!image.PropertyIdList.Contains(orientation)) return;
            var value = image.GetPropertyItem(orientation).Value;
            switch (value.Length > 0 ? value[0] : 1)
            {
                case 3: image.RotateFlip(RotateFlipType.Rotate180FlipNone); break;
                case 6: image.RotateFlip(RotateFlipType.Rotate90FlipNone); break;
                case 8: image.RotateFlip(RotateFlipType.Rotate270FlipNone); break;
            }
        }

        /// <summary>Imagem inteira, centralizada sobre branco.</summary>
        public static Bitmap Fit(Image source, Size size)
        {
            var result = new Bitmap(size.Width, size.Height, PixelFormat.Format24bppRgb);
            using (var g = Graphics.FromImage(result))
            {
                g.Clear(Color.White);
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                var ratio = Math.Min((float)size.Width / source.Width, (float)size.Height / source.Height);
                float w = source.Width * ratio, h = source.Height * ratio;
                g.DrawImage(source, (size.Width - w) / 2, (size.Height - h) / 2, w, h);
            }
            return result;
        }
    }
}
