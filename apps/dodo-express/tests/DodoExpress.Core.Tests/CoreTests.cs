using System;
using System.IO;
using System.Linq;
using DodoExpress.Core;
using Xunit;

// Códigos fictícios (9xx): a tabela real do mercado nunca entra no repositório.
public sealed class CoreTests : IDisposable
{
    private readonly string _dir = Path.Combine(Path.GetTempPath(), "dodo-" + Guid.NewGuid().ToString("N"));
    private readonly CatalogService _service;

    public CoreTests()
    {
        _service = new CatalogService(new FolderCatalogStore(_dir));
        Add("Frango Natural", "901", Category.Acougue);
        Add("Frango Congelado", "902", Category.Acougue);
        Add("Alcatra", "903", Category.Acougue);
        Add("Maçã GG", "904");
        Add("Maçã PP", "905");
        Add("Coco Seco GG", "906");
        Add("Pitaya", "0907", aliases: "Pitaia");
    }

    public void Dispose() => Directory.Delete(_dir, true);

    private Product Add(string name, string code, string category = Category.Hortifruti, params string[] aliases) =>
        _service.Save(new Product { Name = name, Code = code, Category = category, Aliases = aliases.ToList() });

    private Product ByCode(string code) => _service.List(null, "").Single(p => p.Code == code);
    private CatalogService Reopen() => new CatalogService(new FolderCatalogStore(_dir));

    [Theory]
    [InlineData(Category.Acougue, "", "ALCATRA,FRANGO CONGELADO,FRANGO NATURAL")]
    [InlineData(Category.Acougue, "alc", "ALCATRA")]
    [InlineData(Category.Acougue, "FRANG N", "FRANGO CONGELADO,FRANGO NATURAL")]
    [InlineData(Category.Acougue, "FRANG NAT", "FRANGO NATURAL")]
    [InlineData(Category.Acougue, "  nat   frang ", "FRANGO NATURAL")]
    [InlineData(Category.Acougue, "902", "FRANGO CONGELADO")]
    [InlineData(Category.Acougue, "maca", "")]
    [InlineData(Category.Hortifruti, "MAÇ", "MAÇÃ GG,MAÇÃ PP")]
    [InlineData(Category.Hortifruti, "mac gg", "MAÇÃ GG")]
    [InlineData(Category.Hortifruti, "coco gg", "COCO SECO GG")]
    [InlineData(Category.Hortifruti, "pitaia", "PITAYA")]
    [InlineData(Category.Hortifruti, "xyz", "")]
    public void Pesquisa(string category, string query, string expected) =>
        Assert.Equal(expected, string.Join(",", _service.Search(category, query).Select(p => p.Name)));

    [Fact]
    public void Codigo_repetido_e_recusado_ate_de_outra_categoria_ou_inativo()
    {
        _service.SetActive(ByCode("903").Id, false);
        var e = Assert.Throws<CatalogException>(() => Add("Outro", "903"));
        Assert.Contains("ALCATRA", e.Message);
        var other = ByCode("901");
        other.Code = "902";
        Assert.Throws<CatalogException>(() => _service.Save(other));
        Assert.Equal(7, _service.Count);
    }

    [Theory]
    [InlineData("", "1")]
    [InlineData("X", "")]
    [InlineData("X", "12a")]
    [InlineData("X", "1\n2")]
    public void Dados_invalidos_sao_recusados(string name, string code) => Assert.Throws<CatalogException>(() => Add(name, code));

    [Fact]
    public void Inativo_some_do_caixa_e_volta_ao_reativar()
    {
        var id = ByCode("903").Id;
        _service.SetActive(id, false);
        Assert.Empty(_service.Search(Category.Acougue, "alcatra"));
        Assert.Single(_service.List(Category.Acougue, "alcatra"));
        _service.SetActive(id, true);
        Assert.Single(_service.Search(Category.Acougue, "alcatra"));
    }

    [Fact]
    public void Tudo_continua_salvo_ao_reabrir_com_zeros_no_codigo()
    {
        var p = Reopen().Search(Category.Hortifruti, "pitaia").Single();
        Assert.Equal("0907", p.Code);
        Assert.Equal("PITAIA", p.Aliases.Single());
    }

    [Fact]
    public void Arquivo_danificado_usa_a_copia_anterior()
    {
        File.WriteAllText(Path.Combine(_dir, "catalogo.json"), "{ quebra");
        Assert.Equal(6, Reopen().Count);
    }

    [Fact]
    public void Foto_acompanha_o_produto()
    {
        var p = ByCode("904");
        _service.SetPhoto(p.Id, new byte[] { 1 }, ".JPG");
        p = ByCode("904");
        Assert.Equal("hortifruti/904-maca-gg.jpg", p.Photo);
        p.Code = "954";
        p.Photo = "";  // a tela de edição não controla o arquivo
        _service.Save(p);
        p = ByCode("954");
        Assert.Equal("hortifruti/954-maca-gg.jpg", p.Photo);
        Assert.Equal(new byte[] { 1 }, _service.Photo(p));
        Assert.False(File.Exists(Path.Combine(_dir, "fotos", "hortifruti", "904-maca-gg.jpg")));
        _service.SetPhoto(p.Id, new byte[] { 2 }, ".jpg");
        Assert.Equal(new byte[] { 2 }, _service.Photo(ByCode("954")));
        _service.RemovePhoto(p.Id);
        Assert.Null(_service.Photo(ByCode("954")));
    }

    [Fact]
    public void Pendente_nao_aparece_no_caixa_e_sai_da_lista_ao_cadastrar()
    {
        _service.AddPending(new PendingItem { Code = "950", Category = Category.Acougue });
        Assert.Empty(_service.Search(Category.Acougue, "950"));
        Assert.Single(Reopen().Pending());
        Add("Confirmado", "950", Category.Acougue);
        Assert.Empty(_service.Pending());
    }

    [Fact]
    public void Exportar_e_importar_em_outro_computador()
    {
        _service.SetPhoto(ByCode("904").Id, new byte[] { 7 }, ".jpg");
        var zip = Path.Combine(_dir, "copia.zip");
        _service.Export().Write(zip);
        var other = new CatalogService(new FolderCatalogStore(Path.Combine(_dir, "outro")));
        other.Import(CatalogPackage.Read(zip));
        Assert.Equal(_service.List(null, "").Select(p => p.Name + p.Code), other.List(null, "").Select(p => p.Name + p.Code));
        Assert.Equal(new byte[] { 7 }, other.Photo(other.List(null, "904").Single()));
    }

    [Fact]
    public void Importacao_com_erro_nao_muda_nada()
    {
        var bad = new Catalog();
        bad.Products.Add(new Product { Name = "A", Code = "1" });
        bad.Products.Add(new Product { Name = "B", Code = "1" });
        Assert.Throws<CatalogException>(() => _service.Import(new CatalogPackage(bad, new())));
        Assert.Throws<CatalogException>(() => _service.Import(new CatalogPackage(new Catalog(), new())));
        Assert.Equal(7, Reopen().Count);
        var file = Path.Combine(_dir, "x.zip");
        File.WriteAllText(file, "não é zip");
        Assert.Throws<CatalogException>(() => CatalogPackage.Read(file));
    }

    [Theory]
    [InlineData("../x.jpg")]
    [InlineData("hortifruti/../x.jpg")]
    [InlineData("hortifruti/..")]
    [InlineData("outra/x.jpg")]
    public void Foto_fora_da_pasta_e_recusada(string photo) => Assert.False(PhotoName.IsValid(photo));

    [Fact]
    public void Atualizacao_troca_so_as_fotos_do_instalador()
    {
        _service.SetPhoto(ByCode("904").Id, new byte[] { 1 }, ".jpg");   // escolhida pelo mercado
        _service.SetPhoto(ByCode("906").Id, new byte[] { 6 }, ".png");   // veio do instalador antigo
        var package = _service.Export();
        foreach (var (code, name) in new[] { ("904", "maca-gg"), ("905", "maca-pp"), ("906", "coco-seco-gg") })
        {
            var photo = $"hortifruti/{code}-{name}.jpg";
            package.Catalog.Products.Single(p => p.Code == code).Photo = photo;
            package.Photos[photo] = new byte[] { 9 };
        }
        package.Catalog.PreviousPhotos = new() { Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(new byte[] { 6 })).ToLowerInvariant() };
        var edited = ByCode("906");
        edited.Unit = "UND";
        _service.Save(edited);

        Assert.Equal(2, _service.UpdatePhotos(package));
        Assert.Equal(new byte[] { 1 }, _service.Photo(ByCode("904")));
        Assert.Equal(new byte[] { 9 }, _service.Photo(ByCode("905")));
        Assert.Equal(new byte[] { 9 }, _service.Photo(ByCode("906")));
        Assert.Equal("UND", ByCode("906").Unit);
        Assert.False(File.Exists(Path.Combine(_dir, "fotos", "hortifruti", "906-coco-seco-gg.png")));
        Assert.Equal(0, _service.UpdatePhotos(package));
    }

    [Theory]
    [InlineData(0, Move.Left, 0)]
    [InlineData(0, Move.Right, 1)]
    [InlineData(1, Move.Down, 5)]
    [InlineData(7, Move.Down, 9)]
    [InlineData(9, Move.Down, 9)]
    [InlineData(9, Move.Right, 9)]
    [InlineData(5, Move.Up, 1)]
    [InlineData(1, Move.Up, 1)]
    [InlineData(1, Move.PageDown, 9)]
    [InlineData(9, Move.PageUp, 1)]
    public void Setas_na_grade_de_10_com_4_colunas(int from, Move move, int to) =>
        Assert.Equal(to, GridNavigation.Next(from, 10, 4, 2, move));

    [Fact]
    public void Catalogo_recebido_tem_a_mesma_identidade_do_enviado()
    {
        _service.SetPhoto(ByCode("904").Id, new byte[] { 1, 2 }, ".jpg");
        _service.AddPending(new PendingItem { Code = "999", Note = "Conferir" });
        var sent = _service.Export();
        using var memory = new MemoryStream();
        sent.Write(memory);
        memory.Position = 0;
        var received = CatalogPackage.Read(memory);
        Assert.Equal(sent.ContentId(), received.ContentId());

        var other = new CatalogService(new FolderCatalogStore(Path.Combine(_dir, "caixa")));
        other.Import(received);
        Assert.Equal(sent.ContentId(), other.Export().ContentId());

        _service.SetPhoto(ByCode("904").Id, new byte[] { 1, 3 }, ".jpg");
        Assert.NotEqual(sent.ContentId(), _service.Export().ContentId());
    }

    [Fact]
    public void Pedido_so_vale_com_a_senha_do_mercado_e_sem_alteracao()
    {
        var store = new StoreConfig { Principal = "PC-1", Secret = new string('a', 40) };
        var other = new StoreConfig { Principal = "PC-1", Secret = new string('b', 40) };
        var signature = store.Sign("pedido", "1", "/dodo/catalogo");
        Assert.True(store.IsSigned(signature, "pedido", "1", "/dodo/catalogo"));
        Assert.False(store.IsSigned(signature, "pedido", "2", "/dodo/catalogo"));
        Assert.False(other.IsSigned(signature, "pedido", "1", "/dodo/catalogo"));
        Assert.False(store.IsSigned(null, "pedido", "1", "/dodo/catalogo"));
        Assert.True(store.IsPrincipal("pc-1"));
    }

    [Fact]
    public void Instalador_so_e_aceito_com_a_assinatura_certa()
    {
        using var key = System.Security.Cryptography.RSA.Create(3072);
        using var stranger = System.Security.Cryptography.RSA.Create(3072);
        var publicKey = Convert.ToBase64String(key.ExportParameters(false).Modulus!);
        byte[] Sign(System.Security.Cryptography.RSA with)
        {
            var content = new byte[] { 77, 90, 1, 2, 3 }.Concat(System.Text.Encoding.ASCII.GetBytes("1.4.0".PadRight(16))).ToArray();
            var signature = with.SignData(content, System.Security.Cryptography.HashAlgorithmName.SHA256, System.Security.Cryptography.RSASignaturePadding.Pkcs1);
            return content.Concat(signature).Concat(System.Text.Encoding.ASCII.GetBytes("DODOASS1")).ToArray();
        }
        var file = Sign(key);
        Assert.Equal(new Version(1, 4, 0), SignedInstaller.VersionOf(file, publicKey));
        Assert.Null(SignedInstaller.VersionOf(Sign(stranger), publicKey));
        file[3] ^= 1;
        Assert.Null(SignedInstaller.VersionOf(file, publicKey));
        Assert.Null(SignedInstaller.VersionOf(new byte[] { 1, 2, 3 }, publicKey));
    }
}
