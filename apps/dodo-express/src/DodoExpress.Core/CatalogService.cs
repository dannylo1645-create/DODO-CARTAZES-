using System;
using System.Collections.Generic;
using System.Linq;

namespace DodoExpress.Core
{
    /// <summary>
    /// Todas as operações do catálogo, sem interface. É o que as telas usam hoje e o que o Dodó Gestão deverá chamar.
    /// Cada alteração valida, grava e só então passa a valer; se a gravação falhar, nada muda.
    /// </summary>
    public sealed class CatalogService
    {
        private readonly ICatalogStore _store;
        private Catalog _catalog;

        public event Action? Changed;

        public CatalogService(ICatalogStore store)
        {
            _store = store;
            _catalog = store.Load() ?? new Catalog();
        }

        // ---- consulta ----

        /// <summary>O que o caixa vê: só ativos da categoria, filtrados, em ordem alfabética.</summary>
        public List<Product> Search(string category, string query) =>
            Clones(TextSearch.Filter(_catalog.Products.Where(p => p.Active && p.Category == category), query));

        /// <summary>O que a administração vê: todos, inclusive inativos.</summary>
        public List<Product> List(string? category, string query) =>
            Clones(TextSearch.Filter(_catalog.Products.Where(p => category == null || p.Category == category), query));

        // Cópias: quem consulta não consegue alterar o catálogo sem passar por Save.
        private static List<Product> Clones(List<Product> products) => products.ConvertAll(p => p.Clone());

        public List<PendingItem> Pending() => _catalog.Pending.ToList();
        public int Count => _catalog.Products.Count;
        public int WithoutPhoto => _catalog.Products.Count(p => p.Photo == "");
        public byte[]? Photo(Product product) => product.Photo == "" ? null : _store.ReadPhoto(product.Photo);

        // ---- cadastro ----

        /// <summary>Inclui (Id vazio) ou altera um produto.</summary>
        public Product Save(Product input)
        {
            var next = Copy();
            var item = Clean(input);
            Validate(item, next.Products);
            var old = item.Id == "" ? null : next.Products.FirstOrDefault(p => p.Id == item.Id)
                ?? throw new CatalogException("Este produto não existe mais.");
            var oldPhoto = old?.Photo ?? "";
            item.Photo = oldPhoto;
            if (oldPhoto != "")
            {
                // O arquivo da foto acompanha o código e o nome do produto.
                var renamed = PhotoName.For(item, System.IO.Path.GetExtension(oldPhoto));
                var content = renamed == oldPhoto ? null : _store.ReadPhoto(oldPhoto);
                if (content != null)
                {
                    _store.WritePhoto(renamed, content);
                    item.Photo = renamed;
                }
            }
            Touch(item);
            if (old == null)
            {
                item.Id = Guid.NewGuid().ToString("N");
                next.Products.Add(item);
            }
            else next.Products[next.Products.IndexOf(old)] = item;
            next.Pending.RemoveAll(x => x.Code != "" && x.Code == item.Code);
            Commit(next);
            if (oldPhoto != "" && oldPhoto != item.Photo) _store.DeletePhoto(oldPhoto);
            return item.Clone();
        }

        public void SetActive(string id, bool active) => Change(id, p => p.Active = active);

        /// <summary>Troca a foto. <paramref name="extension"/> inclui o ponto (".jpg").</summary>
        public void SetPhoto(string id, byte[] content, string extension)
        {
            var old = "";
            Change(id, p =>
            {
                old = p.Photo;
                p.Photo = PhotoName.For(p, extension);
                _store.WritePhoto(p.Photo, content);
            }, p => { if (old != "" && old != p.Photo) _store.DeletePhoto(old); });
        }

        public void RemovePhoto(string id)
        {
            var old = "";
            Change(id, p => { old = p.Photo; p.Photo = ""; }, _ => { if (old != "") _store.DeletePhoto(old); });
        }

        // ---- pendentes ----

        public void AddPending(PendingItem item)
        {
            if (item.Code.Trim() == "" && item.Name.Trim() == "") throw new CatalogException("Informe o código ou o nome.");
            var next = Copy();
            next.Pending.Add(new PendingItem { Code = item.Code.Trim(), Name = CleanName(item.Name), Category = item.Category, Note = item.Note.Trim() });
            Commit(next);
        }

        public void RemovePending(PendingItem item)
        {
            var next = Copy();
            var index = next.Pending.FindIndex(x => x.Code == item.Code && x.Name == item.Name && x.Category == item.Category);
            if (index < 0) return;
            next.Pending.RemoveAt(index);
            Commit(next);
        }

        // ---- backup e troca entre computadores ----

        public CatalogPackage Export()
        {
            var photos = new Dictionary<string, byte[]>();
            foreach (var p in _catalog.Products.Where(p => p.Photo != ""))
            {
                var content = _store.ReadPhoto(p.Photo);
                if (content != null) photos[p.Photo] = content;
            }
            return new CatalogPackage(Copy(), photos);
        }

        /// <summary>Substitui o catálogo inteiro pelo do pacote. Pacote com qualquer erro é recusado por completo.</summary>
        public void Import(CatalogPackage package)
        {
            var next = new Catalog { Pending = package.Catalog.Pending.ToList() };
            foreach (var source in package.Catalog.Products)
            {
                var item = Clean(source);
                Validate(item, next.Products);
                if (item.Id == "" || next.Products.Any(p => p.Id == item.Id)) item.Id = Guid.NewGuid().ToString("N");
                if (!package.Photos.ContainsKey(item.Photo)) item.Photo = "";
                next.Products.Add(item);
            }
            if (next.Products.Count == 0) throw new CatalogException("O arquivo não tem nenhum produto.");
            var before = _catalog.Products.Select(p => p.Photo).Where(x => x != "").ToList();
            foreach (var photo in next.Products.Where(p => p.Photo != "").Select(p => p.Photo).Distinct())
                _store.WritePhoto(photo, package.Photos[photo]);
            Commit(next);
            foreach (var photo in before.Except(next.Products.Select(p => p.Photo))) _store.DeletePhoto(photo);
        }

        /// <summary>
        /// Atualização do programa: completa as fotos que faltam e troca as que vieram de um instalador antigo.
        /// Não toca em foto escolhida pelo mercado nem em nenhum outro dado do cadastro.
        /// </summary>
        public int UpdatePhotos(CatalogPackage package)
        {
            var replaceable = new HashSet<string>(package.Catalog.PreviousPhotos ?? new List<string>(), StringComparer.OrdinalIgnoreCase);
            var next = Copy();
            var obsolete = new List<string>();
            var updated = 0;
            foreach (var p in next.Products)
            {
                var current = p.Photo == "" ? null : _store.ReadPhoto(p.Photo);
                if (current != null && !replaceable.Contains(Sha256(current))) continue;
                var source = package.Catalog.Products.FirstOrDefault(x =>
                    x.Code == p.Code && x.Category == p.Category && TextSearch.Normalize(x.Name) == TextSearch.Normalize(p.Name));
                if (source == null || !package.Photos.TryGetValue(source.Photo, out var content)) continue;
                var old = p.Photo;
                p.Photo = PhotoName.For(p, System.IO.Path.GetExtension(source.Photo));
                if (old != "" && old != p.Photo) obsolete.Add(old);
                _store.WritePhoto(p.Photo, content);
                updated++;
            }
            if (updated > 0) Commit(next);
            foreach (var photo in obsolete) _store.DeletePhoto(photo);
            return updated;
        }

        // ---- internos ----

        private void Change(string id, Action<Product> change, Action<Product>? afterSave = null)
        {
            var next = Copy();
            var item = next.Products.FirstOrDefault(p => p.Id == id) ?? throw new CatalogException("Este produto não existe mais.");
            change(item);
            Touch(item);
            Commit(next);
            afterSave?.Invoke(item);
        }

        private void Commit(Catalog next)
        {
            _store.Save(next);
            _catalog = next;
            Changed?.Invoke();
        }

        private Catalog Copy() => new Catalog
        {
            Products = _catalog.Products.Select(p => p.Clone()).ToList(),
            Pending = _catalog.Pending.ToList(),
        };

        private static string Sha256(byte[] content)
        {
            using (var sha = System.Security.Cryptography.SHA256.Create())
                return BitConverter.ToString(sha.ComputeHash(content)).Replace("-", "");
        }

        private static void Touch(Product p) => p.UpdatedAt = DateTime.UtcNow.ToString("o");

        private static string CleanName(string text) =>
            string.Join(" ", (text ?? "").Split(new[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)).ToUpperInvariant();

        private static Product Clean(Product input)
        {
            var p = input.Clone();
            p.Name = CleanName(p.Name);
            p.Code = p.Code.Trim();
            p.Unit = CleanName(p.Unit);
            p.Aliases = p.Aliases.Select(CleanName).Where(a => a != "").Distinct().ToList();
            return p;
        }

        private static void Validate(Product p, List<Product> others)
        {
            if (p.Name == "") throw new CatalogException("Escreva o nome do produto.");
            if (p.Code.Length == 0 || p.Code.Length > 14 || p.Code.Any(c => c < '0' || c > '9'))
                throw new CatalogException("O código de " + p.Name + " deve ter só números (até 14).");
            if (!Category.All.Contains(p.Category)) throw new CatalogException("Categoria inválida em " + p.Name + ".");
            var same = others.FirstOrDefault(x => x.Code == p.Code && x.Id != p.Id) ?? (p.Id == "" ? others.FirstOrDefault(x => x.Code == p.Code) : null);
            if (same != null)
                throw new CatalogException("O código " + p.Code + " já é de " + same.Name + " (" + Category.Label(same.Category) + (same.Active ? "" : ", inativo") + ").");
        }
    }
}
