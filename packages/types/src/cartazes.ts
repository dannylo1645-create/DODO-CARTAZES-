import type { Cents, Entity, UnitCode } from './common';

/** Cor física do papel colocado na impressora. */
export type PaperColor = 'white' | 'yellow';

/** Partes do cartaz de preço que podem ser aumentadas/diminuídas. */
export type PosterPart = 'headline' | 'name' | 'price' | 'complement';

/** Tamanho do preço no cartaz. */
export type PriceSize = 'normal' | 'large' | 'huge';
/** Explosão (estrela de oferta) atrás do preço. */
export type PriceBurst = 'off' | 'yellow' | 'red';

/** Linhas de corte. */
export type CutMode = 'middle' | 'all';

/**
 * Título (selo) do cartaz. 'on' = OFERTA, 'promo' = PROMOÇÃO, 'new' = NOVIDADE, 'off' = sem título,
 * 'custom' = texto escrito pelo usuário (headlineCustom).
 * (O nome "offer" foi mantido por compatibilidade com folhas já salvas.)
 */
export type Headline = 'on' | 'promo' | 'new' | 'off' | 'custom';
/** No cartaz: herda o padrão da folha ('inherit') ou escolhe um título. */
export type OfferMode = 'inherit' | Headline;

export const HEADLINE_TEXT: Record<Headline, string | null> = {
  on: 'OFERTA',
  promo: 'PROMOÇÃO',
  new: 'NOVIDADE',
  off: null,
  custom: null,
};

/** Fontes disponíveis: grossa (Anton), simples (Roboto Condensed Bold), pincel (Permanent Marker). */
export type PosterFont = 'display' | 'body' | 'marker';

/** Linha de um cartaz livre. */
export interface FreeLine {
  text: string;
  font: PosterFont;
  color: string;
  /** Peso relativo da altura da linha: 1 pequeno, 2 médio, 3 grande. */
  size: 1 | 2 | 3;
}

export type FormatId =
  | 'full-landscape'
  | 'full-portrait'
  | 'half-top'
  | 'half-bottom'
  | 'half-top-bottom'
  | 'half-left'
  | 'half-right'
  | 'half-side-by-side'
  | 'quarters'
  | 'quarters-portrait';

/** Conteúdo de um cartaz. */
export interface Poster {
  /** 'price' (padrão): cartaz de preço. 'free': cartaz livre com linhas de texto. */
  kind?: 'price' | 'free';
  /** Linhas do cartaz livre. */
  lines?: FreeLine[];
  /** Título escrito à mão quando offer = 'custom'. */
  headlineCustom?: string;
  /** Nome do produto (sempre em maiúsculas). */
  name: string;
  /** Preço em centavos; null = sem preço preenchido. */
  price: Cents | null;
  /** null = ainda não escolhida (o funcionário precisa escolher). */
  unit: UnitCode | null;
  /** Usado quando unit = 'OUTRA'. */
  customUnit?: string;
  /** Informação complementar opcional (ex.: "LEVE 3 PAGUE 2"). */
  complement?: string;
  offer: OfferMode;
  /** Destaque do preço: quanto maior, mais o título e o nome encolhem. Padrão 'large'. */
  priceSize?: PriceSize;
  /** Preço dentro de uma explosão colorida. Padrão: sem explosão. */
  burst?: PriceBurst;
  /** Ajuste fino de tamanho por parte (1 = padrão; 0,5 a 2). Botões + e − na prévia. */
  scale?: Partial<Record<PosterPart, number>>;
}

/** Uma folha A4 com um ou mais espaços (cartazes). */
export interface Sheet extends Entity {
  format: FormatId;
  paper: PaperColor;
  /** Legado: padrão COM/SEM OFERTA. Usado só quando `headline` não existe. */
  offerDefault: boolean;
  /** Título geral (padrão para cartazes com offer = 'inherit'). */
  headline?: Headline;
  /** Texto do título geral quando headline = 'custom'. */
  headlineCustom?: string;
  cutLines: boolean;
  /** Quando cutLines = true: 'middle' só as divisões da folha; 'all' também as laterais de cada cartaz (padrão). */
  cutMode?: CutMode;
  /** Um item por espaço do formato; null = espaço vazio (não recebe tinta). */
  slots: (Poster | null)[];
  createdAt: string;
  updatedAt: string;
}

/** Folha salva no histórico. */
export interface SavedSheet extends Sheet {
  /** Só no histórico automático: quando foi impresso ou baixado em PDF. */
  printedAt?: string;
  printAction?: 'print' | 'pdf';
  savedAt: string;
  /** Texto de busca (nomes dos produtos) gerado ao salvar. */
  searchText: string;
}
