using System;
using System.Collections.Generic;
using System.Runtime.Serialization;

namespace DodoExpress.Core
{
    public static class Category
    {
        public const string Hortifruti = "hortifruti";
        public const string Acougue = "acougue";
        public static readonly string[] All = { Hortifruti, Acougue };

        public static string Label(string category) => category == Acougue ? "AÇOUGUE" : "HORTIFRUTI";
    }

    [DataContract]
    public sealed class Product
    {
        [DataMember(Name = "id", Order = 0)] public string Id { get; set; } = "";
        [DataMember(Name = "nome", Order = 1)] public string Name { get; set; } = "";
        /// <summary>Texto, e não número: zeros à esquerda fazem parte do código.</summary>
        [DataMember(Name = "codigo", Order = 2)] public string Code { get; set; } = "";
        [DataMember(Name = "categoria", Order = 3)] public string Category { get; set; } = Core.Category.Hortifruti;
        [DataMember(Name = "termos", Order = 4)] public List<string> Aliases { get; set; } = new List<string>();
        /// <summary>KG, UND… Só no cadastro: ainda não aparece na janela do caixa (decisão do usuário).</summary>
        [DataMember(Name = "unidade", Order = 5)] public string Unit { get; set; } = "";
        [DataMember(Name = "ativo", Order = 6)] public bool Active { get; set; } = true;
        /// <summary>Caminho relativo dentro da pasta de fotos (ex.: hortifruti/001-exemplo.jpg). Vazio = foto pendente.</summary>
        [DataMember(Name = "foto", Order = 7)] public string Photo { get; set; } = "";
        /// <summary>Data da última alteração (UTC, ISO 8601), para a futura sincronização entre caixas.</summary>
        [DataMember(Name = "alteradoEm", Order = 8)] public string UpdatedAt { get; set; } = "";

        // O DataContractJsonSerializer não executa os inicializadores acima.
        [OnDeserialized]
        private void Fill(StreamingContext _)
        {
            Id ??= ""; Name ??= ""; Code ??= ""; Category ??= Core.Category.Hortifruti;
            Aliases ??= new List<string>(); Unit ??= ""; Photo ??= ""; UpdatedAt ??= "";
        }

        public Product Clone()
        {
            var copy = (Product)MemberwiseClone();
            copy.Aliases = new List<string>(Aliases);
            return copy;
        }
    }

    /// <summary>Cadastro à espera de confirmação. Nunca aparece na janela do caixa.</summary>
    [DataContract]
    public sealed class PendingItem
    {
        [DataMember(Name = "codigo", Order = 0)] public string Code { get; set; } = "";
        [DataMember(Name = "nome", Order = 1)] public string Name { get; set; } = "";
        [DataMember(Name = "categoria", Order = 2)] public string Category { get; set; } = Core.Category.Hortifruti;
        [DataMember(Name = "observacao", Order = 3)] public string Note { get; set; } = "";

        [OnDeserialized]
        private void Fill(StreamingContext _)
        {
            Code ??= ""; Name ??= ""; Category ??= Core.Category.Hortifruti; Note ??= "";
        }
    }

    [DataContract]
    public sealed class Catalog
    {
        [DataMember(Name = "versao", Order = 0)] public int Version { get; set; } = 1;
        [DataMember(Name = "produtos", Order = 1)] public List<Product> Products { get; set; } = new List<Product>();
        [DataMember(Name = "pendentes", Order = 2)] public List<PendingItem> Pending { get; set; } = new List<PendingItem>();
        /// <summary>Só no catálogo do instalador: SHA-256 das fotos de instaladores antigos, que a atualização pode trocar.</summary>
        [DataMember(Name = "fotosAnteriores", Order = 3, EmitDefaultValue = false)] public List<string>? PreviousPhotos { get; set; }

        [OnDeserialized]
        private void Fill(StreamingContext _)
        {
            Products ??= new List<Product>();
            Pending ??= new List<PendingItem>();
        }
    }

    /// <summary>Erro com mensagem pronta para mostrar ao usuário.</summary>
    public sealed class CatalogException : Exception
    {
        public CatalogException(string message) : base(message) { }
    }
}
