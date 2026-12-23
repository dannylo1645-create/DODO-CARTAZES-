using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

namespace DodoExpress.Core
{
    public static class TextSearch
    {
        /// <summary>MAIÚSCULAS, sem acentos e com espaços simples.</summary>
        public static string Normalize(string? text)
        {
            var sb = new StringBuilder();
            foreach (var c in (text ?? "").Normalize(NormalizationForm.FormD))
            {
                if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
                sb.Append(char.IsWhiteSpace(c) ? ' ' : char.ToUpperInvariant(c));
            }
            return string.Join(" ", sb.ToString().Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries));
        }

        /// <summary>
        /// Todos os pedaços digitados precisam aparecer no nome, nos termos alternativos ou no código, em qualquer ordem.
        /// </summary>
        public static bool Matches(Product product, string query)
        {
            var haystack = Normalize(product.Name + " | " + string.Join(" | ", product.Aliases) + " | " + product.Code);
            return Normalize(query).Split(' ').All(term => haystack.Contains(term));
        }

        public static List<Product> Filter(IEnumerable<Product> products, string query) =>
            products.Where(p => Matches(p, query))
                .OrderBy(p => Normalize(p.Name), StringComparer.Ordinal)
                .ThenBy(p => p.Code, StringComparer.Ordinal)
                .ToList();

        /// <summary>Nome para arquivo: "MAÇÃ GG" vira "maca-gg".</summary>
        public static string Slug(string text)
        {
            var chars = Normalize(text).ToLowerInvariant().Select(c => (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') ? c : '-');
            return string.Join("-", new string(chars.ToArray()).Split(new[] { '-' }, StringSplitOptions.RemoveEmptyEntries));
        }
    }
}
