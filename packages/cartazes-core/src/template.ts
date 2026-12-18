/**
 * MODELO VISUAL PROVISÓRIO DOS CARTAZES
 * -------------------------------------
 * Todo o visual do cartaz (cores, fontes, proporções, margens) está concentrado
 * neste arquivo. Quando chegarem as imagens de referência do supermercado,
 * basta ajustar/substituir este objeto — o restante do sistema não muda.
 */
export interface PosterTemplate {
  id: string;
  name: string;
  /** Amarelo impresso — tonalidade fixa (sem controles para o usuário). */
  printYellow: string;
  /** Fundo impresso conforme o papel: no branco não imprime fundo (cartaz branco), no amarelo imprime o amarelo. */
  printBackground: { white: string | null; yellow: string | null };
  /** Cores usadas apenas na pré-visualização para representar o papel físico. */
  paperPreview: { white: string; yellow: string };
  colors: { offer: string; name: string; price: string; unit: string; complement: string; cutLine: string };
  /** Cores da explosão do preço (fundo, contorno, preço e unidade). */
  burst: Record<'yellow' | 'red', { fill: string; stroke: string; price: string; unit: string }>;
  /** Margem mínima da impressora nas bordas da folha (mm). */
  printerMarginMm: number;
  /** Afastamento de cada cartaz em relação à linha de corte interna (mm). */
  gutterMm: number;
  /** Respiro interno do cartaz, proporcional ao menor lado. */
  paddingRatio: number;
  /** Proporções verticais em relação à altura útil do cartaz. */
  layout: {
    offerHeight: number;
    nameMaxWithOffer: number;
    nameMaxWithoutOffer: number;
    complementHeight: number;
    gap: number;
    /** Altura extra permitida quando o nome ocupa duas linhas. */
    twoLineBoost: number;
  };
  /** Fator aplicado à altura do título e do nome conforme o tamanho do preço escolhido. */
  priceSizeFactor: { normal: number; large: number; huge: number };
  /** Proporções do preço em relação ao tamanho dos números inteiros. */
  price: { currencyScale: number; centsScale: number; unitScale: number; gapAfterCurrency: number; gapAfterInt: number; gapCentsUnit: number };
  /** Folga de segurança aplicada a todo texto para nunca encostar nas bordas. */
  safety: number;
}

export const PROVISIONAL_TEMPLATE: PosterTemplate = {
  id: 'provisorio-v1',
  name: 'Modelo provisório',
  printYellow: '#FFE100',
  printBackground: { white: null, yellow: '#FFE100' },
  paperPreview: { white: '#FFFFFF', yellow: '#FBE870' },
  colors: {
    offer: '#D7101B',
    name: '#111111',
    price: '#D7101B',
    unit: '#111111',
    complement: '#111111',
    cutLine: '#8A8A8A',
  },
  burst: {
    yellow: { fill: '#FFE100', stroke: '#D7101B', price: '#D7101B', unit: '#111111' },
    red: { fill: '#D7101B', stroke: '#8E0A12', price: '#FFFFFF', unit: '#FFFFFF' },
  },
  printerMarginMm: 5,
  gutterMm: 3,
  paddingRatio: 0.06,
  layout: {
    offerHeight: 0.17,
    nameMaxWithOffer: 0.23,
    nameMaxWithoutOffer: 0.29,
    complementHeight: 0.08,
    gap: 0.035,
    twoLineBoost: 1.35,
  },
  priceSizeFactor: { normal: 1, large: 0.7, huge: 0.5 },
  price: { currencyScale: 0.27, centsScale: 0.42, unitScale: 0.2, gapAfterCurrency: 0.04, gapAfterInt: 0.03, gapCentsUnit: 0.07 },
  safety: 0.97,
};
