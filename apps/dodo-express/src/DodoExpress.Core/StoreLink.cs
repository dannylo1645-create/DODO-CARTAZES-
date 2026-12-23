using System;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Security.Cryptography;
using System.Text;

namespace DodoExpress.Core
{
    /// <summary>
    /// rede.json, que vem no instalador do mercado (nunca no repositório). O computador principal passa o catálogo e as
    /// versões do programa aos caixas pela rede local.
    /// </summary>
    [DataContract]
    public sealed class StoreConfig
    {
        public const int Port = 47831;

        /// <summary>Nome do computador principal. Os outros recebem dele.</summary>
        [DataMember(Name = "principal")] public string Principal { get; set; } = "";
        /// <summary>Senha do mercado: prova, nos dois sentidos, que o pedido e a resposta são do Dodó Express daqui.</summary>
        [DataMember(Name = "segredo")] public string Secret { get; set; } = "";
        [DataMember(Name = "intervaloSegundos")] public int PollSeconds { get; set; }
        /// <summary>Tempo sem ninguém tocar no computador antes de trocar o programa, para não atrapalhar uma venda.</summary>
        [DataMember(Name = "esperaSegundos")] public int IdleSeconds { get; set; }

        [OnDeserialized]
        private void Fill(StreamingContext _)
        {
            Principal ??= "";
            Secret ??= "";
            if (PollSeconds <= 0) PollSeconds = 60;
            if (IdleSeconds <= 0) IdleSeconds = 300;
        }

        /// <summary>Nulo quando o instalador não trouxe a ligação entre os computadores.</summary>
        public static StoreConfig? Load(string path)
        {
            var config = JsonFile.ReadSafely<StoreConfig>(path);
            return config == null || config.Principal == "" || config.Secret.Length < 32 ? null : config;
        }

        public bool IsPrincipal(string computer) => string.Equals(Principal, computer, StringComparison.OrdinalIgnoreCase);

        /// <summary>HMAC das partes. As partes não podem conter quebra de linha.</summary>
        public string Sign(params string[] parts)
        {
            using (var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(Secret)))
                return Hash.Hex(hmac.ComputeHash(Encoding.UTF8.GetBytes(string.Join("\n", parts))));
        }

        public bool IsSigned(string? signature, params string[] parts)
        {
            var expected = Sign(parts);
            if (signature == null || signature.Length != expected.Length) return false;
            var difference = 0;
            for (var i = 0; i < expected.Length; i++) difference |= expected[i] ^ signature[i];
            return difference == 0;
        }
    }

    /// <summary>O que o computador principal tem para oferecer.</summary>
    [DataContract]
    public sealed class StoreStatus
    {
        [DataMember(Name = "catalogo")] public string Catalog { get; set; } = "";
        /// <summary>Versão do instalador disponível; vazia se não houver.</summary>
        [DataMember(Name = "versao")] public string Version { get; set; } = "";
    }

    /// <summary>O que este caixa já recebeu.</summary>
    [DataContract]
    public sealed class StoreState
    {
        [DataMember(Name = "recebido")] public string Received { get; set; } = "";
        /// <summary>Como o catálogo ficou depois de recebido: se mudou, alguém alterou aqui e vale guardar uma cópia.</summary>
        [DataMember(Name = "gravado")] public string Stored { get; set; } = "";
        [DataMember(Name = "endereco")] public string Address { get; set; } = "";
        [DataMember(Name = "tentativa")] public string Attempt { get; set; } = "";
    }

    public static class Hash
    {
        public static string Hex(byte[] bytes) => BitConverter.ToString(bytes).Replace("-", "").ToLowerInvariant();

        public static string Sha256(byte[] content)
        {
            using (var sha = SHA256.Create()) return Hex(sha.ComputeHash(content));
        }
    }

    /// <summary>
    /// Instalador assinado: o .exe seguido de versão, assinatura RSA e marca (ver instalador/assinar.py). O programa roda como
    /// administrador, então nenhuma atualização é executada sem esta conferência.
    /// </summary>
    public static class SignedInstaller
    {
        private const string Mark = "DODOASS1";
        private const int VersionBytes = 16, SignatureBytes = 384;

        /// <summary>A versão assinada, ou nulo se o arquivo não veio de quem tem a chave.</summary>
        public static Version? VersionOf(byte[] file, string publicModulus)
        {
            var signed = file.Length - Mark.Length - SignatureBytes;
            if (signed <= VersionBytes || Encoding.ASCII.GetString(file, file.Length - Mark.Length, Mark.Length) != Mark) return null;
            var content = file.Take(signed).ToArray();
            var signature = file.Skip(signed).Take(SignatureBytes).ToArray();
            using (var rsa = RSA.Create())
            {
                rsa.ImportParameters(new RSAParameters { Modulus = Convert.FromBase64String(publicModulus.Trim()), Exponent = new byte[] { 1, 0, 1 } });
                if (!rsa.VerifyData(content, signature, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1)) return null;
            }
            return Version.TryParse(Encoding.ASCII.GetString(content, signed - VersionBytes, VersionBytes).Trim(), out var version) ? version : null;
        }
    }
}
