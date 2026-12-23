import { newId } from '@dodo/shared';

/** Produto do caixa. O código é TEXTO: zeros à esquerda fazem parte dele. */
export interface Product {
  id: string;
  name: string;
  code: string;
  group: string;
}

export const DEFAULT_GROUP = 'HORTIFRÚTI';

export const normalize = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

export function makeProduct(name: string, code: string, group = ''): Product {
  return {
    id: newId(),
    name: clean(name).toUpperCase(),
    code: clean(code),
    group: clean(group).toUpperCase() || DEFAULT_GROUP,
  };
}

/** Busca sem acento por qualquer pedaço do nome, ou pelo começo do código. */
export function searchProducts(products: Product[], query: string, group: string | null): Product[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const hits = products.filter((p) => {
    if (group && p.group !== group) return false;
    const name = normalize(p.name);
    return words.every((w) => name.includes(w)) || (words.length === 1 && p.code.startsWith(words[0]));
  });
  const first = words[0] ?? '';
  const rank = (p: Product) => (first && normalize(p.name).startsWith(first) ? 0 : 1);
  return hits.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
}

export const groupsOf = (products: Product[]) =>
  [...new Set(products.map((p) => p.group))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

export interface ParsedTable {
  products: Product[];
  /** Linhas que não puderam ser lidas (nunca são descartadas em silêncio). */
  errors: { line: number; text: string; reason: string }[];
}

/**
 * Lê a tabela colada do Excel ou de um arquivo: NOME, CÓDIGO e GRUPO (opcional),
 * separados por tabulação ou ponto e vírgula. O cabeçalho é opcional.
 */
export function parseTable(text: string): ParsedTable {
  const products: Product[] = [];
  const errors: ParsedTable['errors'] = [];
  const codes = new Map<string, string>();
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    if (!raw.trim()) return;
    const cells = raw.split(raw.includes('\t') ? '\t' : ';').map(clean);
    const [name = '', code = '', group = ''] = cells;
    if (products.length === 0 && errors.length === 0 && ['CODIGO', 'COD', 'COD.'].includes(normalize(code))) return;
    const fail = (reason: string) => errors.push({ line: i + 1, text: raw.trim(), reason });
    if (!name) return fail('falta o nome');
    if (!code) return fail('falta o código');
    if (!/^\d+$/.test(code)) return fail('o código deve ter só números');
    const other = codes.get(code);
    if (other) return fail(`código repetido (já é de ${other})`);
    const product = makeProduct(name, code, group);
    codes.set(code, product.name);
    products.push(product);
  });
  return { products, errors };
}

export const toTable = (products: Product[]) =>
  ['NOME;CÓDIGO;GRUPO', ...products.map((p) => [p.name, p.code, p.group].map((c) => c.replace(/;/g, ',')).join(';'))].join('\r\n');
