using System.Runtime.Serialization;

namespace DodoExpress.Core
{
    /// <summary>Preferências deste computador (não vão junto com o catálogo exportado).</summary>
    [DataContract]
    public sealed class Settings
    {
        public const int ModAlt = 1, ModControl = 2, ModShift = 4;

        [DataMember(Name = "atalhoHortifrutiModificadores")] public int HortifrutiModifiers { get; set; }
        [DataMember(Name = "atalhoHortifrutiTecla")] public int HortifrutiKey { get; set; }
        [DataMember(Name = "atalhoAcougueModificadores")] public int AcougueModifiers { get; set; }
        [DataMember(Name = "atalhoAcougueTecla")] public int AcougueKey { get; set; }
        [DataMember(Name = "largura")] public int Width { get; set; }
        [DataMember(Name = "altura")] public int Height { get; set; }
        /// <summary>centro, alto-esquerda, alto-direita, baixo-esquerda ou baixo-direita.</summary>
        [DataMember(Name = "posicao")] public string Position { get; set; } = "";
        /// <summary>0 = conforme a largura da janela.</summary>
        [DataMember(Name = "colunas")] public int Columns { get; set; }
        /// <summary>P, M ou G.</summary>
        [DataMember(Name = "tamanhoCard")] public string CardSize { get; set; } = "";
        /// <summary>setas, home ou nenhum: como o cursor volta para antes do código.</summary>
        [DataMember(Name = "cursor")] public string CursorMode { get; set; } = "";
        /// <summary>Pausa entre as teclas, para PDV que perde teclas muito rápidas. 0 = tudo de uma vez.</summary>
        [DataMember(Name = "pausaTeclasMs")] public int KeyDelayMs { get; set; }
        /// <summary>Nome do programa do PDV (sem .exe). Vazio = a janela que estava aberta.</summary>
        [DataMember(Name = "programaPdv")] public string PdvProcess { get; set; } = "";
        /// <summary>Identifica o catálogo inicial já aplicado, para não reaplicar a cada abertura.</summary>
        [DataMember(Name = "catalogoInicial")] public string SeedApplied { get; set; } = "";

        public Settings() => Fill(default);

        [OnDeserialized]
        private void Fill(StreamingContext _)
        {
            if (HortifrutiKey == 0) { HortifrutiModifiers = ModAlt; HortifrutiKey = 'F'; }
            if (AcougueKey == 0) { AcougueModifiers = ModAlt; AcougueKey = 'C'; }
            if (Width < 480) Width = 900;
            if (Height < 360) Height = 620;
            if (Columns < 0 || Columns > 12) Columns = 0;
            if (KeyDelayMs < 0 || KeyDelayMs > 200) KeyDelayMs = 0;
            if (string.IsNullOrEmpty(Position)) Position = "centro";
            if (string.IsNullOrEmpty(CardSize)) CardSize = "M";
            if (string.IsNullOrEmpty(CursorMode)) CursorMode = "setas";
            PdvProcess ??= "";
            SeedApplied ??= "";
        }
    }
}
