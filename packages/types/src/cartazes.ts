import type { Cents, Entity, UnitCode } from './common';

/** Cor física do papel colocado na impressora. */
export type PaperColor = 'white' | 'yellow';

/** Oferta de um cartaz: herda o padrão da folha ou força com/sem. */
export type OfferMode = 'inherit' | 'on' | 'off';

export type FormatId =
  | 'full-landscape'
  | 'full-portrait'
  | 'half-top'
  | 'half-bottom'
  | 'half-top-bottom'
  | 'half-left'
  | 'half-right'
  | 'half-side-by-side'
  | 'quarters';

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
  /** Configuração geral de oferta (padrão para cartazes com offer = 'inherit'). */
  offerDefault: boolean;
  cutLines: boolean;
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
