import type { FormatId, Headline, OfferMode, PaperColor, Sheet, UnitCode } from '@dodo/types';
import { parsePrice } from '@dodo/shared';
import { FORMATS } from './formats';
import { createSheet, emptyPoster } from './sheet';

/**
 * CAMADA DE COMANDOS (preparação para o assistente Claude do Dodó Gestão)
 * ---------------------------------------------------------------------
 * Funções de alto nível, com entrada simples em JSON, que poderão ser expostas
 * por uma API autorizada. Ex.: "Crie um cartaz de tomate a R$ 4,99" vira
 * buildSheet({ products: [{ name: 'tomate', price: '4,99', unit: 'KG' }] }).
 * Nenhuma integração com IA é feita aqui — só a estrutura.
 */
export interface ProductInput {
  name: string;
  /** Aceita "4,99", "R$ 4,99", 4.99 ou centavos via priceCents. */
  price?: string | number;
  priceCents?: number;
  unit?: UnitCode;
  customUnit?: string;
  complement?: string;
  offer?: OfferMode;
}

export interface BuildSheetInput {
  format?: FormatId;
  paper?: PaperColor;
  offer?: boolean;
  /** Título geral: 'on' OFERTA, 'promo' PROMOÇÃO, 'new' NOVIDADE, 'off' sem. */
  headline?: Headline;
  cutLines?: boolean;
  products: ProductInput[];
  /** Repete o primeiro produto em todos os espaços do formato. */
  repeat?: boolean;
}

export function buildSheet(input: BuildSheetInput): Sheet {
  const format = input.format ?? defaultFormatFor(input.products.length);
  const count = FORMATS[format].slots.length;
  if (input.products.length > count) {
    throw new Error(`O formato ${FORMATS[format].label} comporta ${count} cartaz(es); recebidos ${input.products.length}`);
  }
  const posters = input.products.map((p) =>
    emptyPoster({
      name: p.name,
      price: p.priceCents ?? (p.price !== undefined ? parsePrice(p.price) : null),
      unit: p.unit ?? null,
      customUnit: p.customUnit,
      complement: p.complement,
      offer: p.offer ?? 'inherit',
    }),
  );
  const slots = input.repeat && posters[0] ? Array.from({ length: count }, () => ({ ...posters[0] })) : posters;
  return createSheet({ format, paper: input.paper, offerDefault: input.offer ?? true, headline: input.headline, cutLines: input.cutLines, slots });
}

/** Formato sugerido pela quantidade de produtos. */
export function defaultFormatFor(n: number): FormatId {
  if (n <= 1) return 'full-landscape';
  if (n === 2) return 'half-top-bottom';
  return 'quarters';
}

/** Descrição dos comandos para futura exposição como ferramentas (tool use). */
export const CARTAZES_COMMANDS = [
  {
    name: 'cartazes.criar_folha',
    description: 'Cria uma folha A4 com um ou mais cartazes de preço.',
    input: 'BuildSheetInput',
  },
  { name: 'cartazes.gerar_pdf', description: 'Gera o PDF A4 de uma folha.', input: '{ sheetId: string }' },
  { name: 'cartazes.imprimir', description: 'Solicita a impressão de uma folha.', input: 'PrintJob' },
  { name: 'cartazes.buscar_historico', description: 'Busca folhas salvas pelo nome do produto.', input: '{ query: string }' },
] as const;
