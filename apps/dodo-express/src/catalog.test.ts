import { describe, expect, it } from 'vitest';
import { groupsOf, parseTable, searchProducts, toTable } from './catalog';

// Produtos e códigos fictícios: a tabela real nunca entra no repositório.
const TABLE = 'Nome;Código;Grupo\nMaçã teste;0012;Frutas\nBanana teste;34;Frutas\nCouve teste;56;Verduras';

describe('tabela', () => {
  it('lê nome, código e grupo, preservando zeros à esquerda', () => {
    const { products, errors } = parseTable(TABLE);
    expect(errors).toEqual([]);
    expect(products.map((p) => [p.name, p.code, p.group])).toEqual([
      ['MAÇÃ TESTE', '0012', 'FRUTAS'],
      ['BANANA TESTE', '34', 'FRUTAS'],
      ['COUVE TESTE', '56', 'VERDURAS'],
    ]);
    expect(groupsOf(products)).toEqual(['FRUTAS', 'VERDURAS']);
  });
  it('aceita colagem do Excel (tabulação) sem cabeçalho nem grupo', () => {
    expect(parseTable('Alho\t7\r\n').products[0]).toMatchObject({ name: 'ALHO', code: '7', group: 'HORTIFRÚTI' });
  });
  it('aponta linhas com problema em vez de descartá-las', () => {
    const { products, errors } = parseTable('A;1\nB\n;3\nC;4x\nD;1');
    expect(products).toHaveLength(1);
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4, 5]);
    expect(errors[3].reason).toContain('A');
  });
  it('exportar e abrir de novo mantém tudo igual', () => {
    const strip = (t: string) => parseTable(t).products.map(({ id: _id, ...p }) => p);
    expect(strip('\uFEFF' + toTable(parseTable(TABLE).products))).toEqual(strip(TABLE));
  });
});

describe('busca', () => {
  const { products } = parseTable(TABLE);
  const names = (q: string, g: string | null = null) => searchProducts(products, q, g).map((p) => p.name);
  it('ignora acento e maiúsculas', () => expect(names('maca')).toEqual(['MAÇÃ TESTE']));
  it('acha pelo começo do código', () => expect(names('00')).toEqual(['MAÇÃ TESTE']));
  it('filtra por grupo e ordena por nome', () => {
    expect(names('', 'FRUTAS')).toEqual(['BANANA TESTE', 'MAÇÃ TESTE']);
    expect(names('banana', 'VERDURAS')).toEqual([]);
  });
});
