import type { Cents, Entity, UnitCode } from './common';

/** Cor física do papel colocado na impressora. */
export type PaperColor = 'white' | 'yellow';

/** Linhas de corte. */
export type CutMode = 'middle' | 'all';

/**
 * Título (selo) do cartaz. 'on' = OFERTA, 'promo' = PROMOÇÃO, 'new' = NOVIDADE, 'off' = sem título.
 * (O nome "offer" foi mantido por compatibilidade com folhas já salvas.)
 */
export type Headline = 'on' | 'promo' | 'new' | 'off';
/** No cartaz: herda o padrão da folha ('inherit') ou escolhe um título. */
export type OfferMode = 'inherit' | Headline;

export const HEADLINE_TEXT: Record<Headline, string | null> = {
  on: 'OFERTA',
  promo: 'PROMOÇÃO',
  new: 'NOVIDADE',
  off: null,
};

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
  /** Nome do produto (sempre em maiúsculas). */
  name: string;
  /** Preço em centavos; null = sem preço preenchido. */
  price: Cents | null;
  unit: UnitCode;
  /** Usado quando unit = 'OUTRA'. */
  customUnit?: string;
  /** Informação complementar opcional (ex.: "LEVE 3 PAGUE 2"). */
  complement?: string;
  offer: OfferMode;
}

/** Uma folha A4 com um ou mais espaços (cartazes). */
export interface Sheet extends Entity {
  format: FormatId;
  paper: PaperColor;
  /** Legado: padrão COM/SEM OFERTA. Usado só quando `headline` não existe. */
  offerDefault: boolean;
  /** Título geral (padrão para cartazes com offer = 'inherit'). */
  headline?: Headline;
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
  savedAt: string;
  /** Texto de busca (nomes dos produtos) gerado ao salvar. */
  searchText: string;
}
