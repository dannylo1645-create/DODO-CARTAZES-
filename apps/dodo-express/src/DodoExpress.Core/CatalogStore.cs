using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;

namespace DodoExpress.Core
{
    /// <summary>
    /// Onde o catálogo fica guardado. Hoje é uma pasta do próprio computador; para compartilhar o catálogo entre
    /// os caixas basta outra implementação deste contrato (ex.: servidor do Dodó Gestão), sem mexer nas telas.
    /// </summary>
    public interface ICatalogStore
    {
        /// <summary>Nulo quando ainda não existe catálogo.</summary>
        Catalog? Load();
        void Save(Catalog catalog);
        byte[]? ReadPhoto(string photo);
        void WritePhoto(string photo, byte[] content);
        void DeletePhoto(string photo);
    }

    public sealed class FolderCatalogStore : ICatalogStore
    {
        private readonly string _file;
        private readonly string _photos;

        public FolderCatalogStore(string folder)
        {
            _file = Path.Combine(folder, "catalogo.json");
            _photos = Path.Combine(folder, "fotos");
        }

        public Catalog? Load()
        {
            var catalog = JsonFile.ReadSafely<Catalog>(_file);
            if (catalog == null && File.Exists(_file))
                throw new CatalogException("O arquivo do catálogo está danificado: " + _file + ". Restaure um backup.");
            return catalog;
        }

        public void Save(Catalog catalog) => JsonFile.WriteSafely(_file, catalog);

        public byte[]? ReadPhoto(string photo)
        {
            var path = PhotoPath(photo);
            return path != null && File.Exists(path) ? File.ReadAllBytes(path) : null;
        }

        public void WritePhoto(string photo, byte[] content)
        {
            var path = PhotoPath(photo) ?? throw new CatalogException("Nome de foto inválido: " + photo);
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            File.WriteAllBytes(path, content);
        }

        public void DeletePhoto(string photo)
        {
            var path = PhotoPath(photo);
            if (path != null && File.Exists(path)) File.Delete(path);
        }

        private string? PhotoPath(string photo) =>
            PhotoName.IsValid(photo) ? Path.Combine(_photos, photo.Replace('/', Path.DirectorySeparatorChar)) : null;
    }

    public static class PhotoName
    {
        /// <summary>Só aceita categoria/arquivo.ext, para um backup alterado não gravar fora da pasta de fotos.</summary>
        public static bool IsValid(string photo)
        {
            var parts = (photo ?? "").Split('/');
            return parts.Length == 2 && Category.All.Contains(parts[0]) && !parts[1].StartsWith(".") && parts[1].Length > 0
                && parts[1].All(c => (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '.');
        }

        public static string For(Product p, string extension) =>
            p.Category + "/" + p.Code + "-" + TextSearch.Slug(p.Name) + extension.ToLowerInvariant();
    }

    /// <summary>Catálogo completo (cadastro e fotos) num único arquivo .zip, para backup e para levar a outro caixa.</summary>
    public sealed class CatalogPackage
    {
        private const string CatalogEntry = "catalogo.json";
        private const long MaxPhotoBytes = 20 * 1024 * 1024;

        public Catalog Catalog { get; }
        public Dictionary<string, byte[]> Photos { get; }

        public CatalogPackage(Catalog catalog, Dictionary<string, byte[]> photos)
        {
            Catalog = catalog;
            Photos = photos;
        }

        public void Write(string path)
        {
            var temp = path + ".tmp";
            using (var file = File.Create(temp)) Write(file);
            if (File.Exists(path)) File.Delete(path);
            File.Move(temp, path);
        }

        public void Write(Stream stream)
        {
            using (var zip = new ZipArchive(stream, ZipArchiveMode.Create, true))
            {
                using (var s = zip.CreateEntry(CatalogEntry).Open()) JsonFile.Write(s, Catalog);
                foreach (var photo in Photos)
                    using (var s = zip.CreateEntry("fotos/" + photo.Key, CompressionLevel.NoCompression).Open())
                        s.Write(photo.Value, 0, photo.Value.Length);
            }
        }

        /// <summary>Muda quando qualquer dado ou foto muda; não depende do computador.</summary>
        public string ContentId()
        {
            using (var memory = new MemoryStream())
            {
                JsonFile.Write(memory, Catalog);
                foreach (var photo in Photos.OrderBy(p => p.Key, StringComparer.Ordinal))
                {
                    var line = System.Text.Encoding.UTF8.GetBytes(photo.Key + " " + Hash.Sha256(photo.Value) + "\n");
                    memory.Write(line, 0, line.Length);
                }
                return Hash.Sha256(memory.ToArray());
            }
        }

        public static CatalogPackage Read(string path)
        {
            using (var file = File.OpenRead(path)) return Read(file);
        }

        public static CatalogPackage Read(Stream stream)
        {
            try
            {
                using (var zip = new ZipArchive(stream, ZipArchiveMode.Read, true))
                {
                    var entry = zip.GetEntry(CatalogEntry) ?? throw new CatalogException("Este arquivo não é um catálogo do Dodó Express.");
                    Catalog catalog;
                    using (var s = entry.Open()) catalog = JsonFile.Read<Catalog>(s);
                    var photos = new Dictionary<string, byte[]>();
                    foreach (var name in catalog.Products.Select(p => p.Photo).Where(PhotoName.IsValid).Distinct())
                    {
                        var photo = zip.GetEntry("fotos/" + name);
                        if (photo == null || photo.Length > MaxPhotoBytes) continue;
                        using (var s = photo.Open())
                        using (var memory = new MemoryStream())
                        {
                            s.CopyTo(memory);
                            photos[name] = memory.ToArray();
                        }
                    }
                    return new CatalogPackage(catalog, photos);
                }
            }
            catch (Exception e) when (e is InvalidDataException || e is System.Runtime.Serialization.SerializationException)
            {
                throw new CatalogException("Este arquivo não é um catálogo do Dodó Express ou está danificado.");
            }
        }
    }
}
