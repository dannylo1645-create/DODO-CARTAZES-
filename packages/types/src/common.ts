/** Valor monetário sempre em centavos inteiros (evita erros de ponto flutuante). */
export type Cents = number;

/** Unidades de comercialização usadas no supermercado. */
export const UNIT_CODES = ['KG', 'UN', 'PCT', 'CX', 'BANDEJA', 'LITRO', 'GRAMAS', 'SEM_UNIDADE', 'OUTRA'] as const;
export type UnitCode = (typeof UNIT_CODES)[number];

export const UNIT_LABELS: Record<UnitCode, string> = {
  KG: 'KG',
  UN: 'UND',
  PCT: 'PCT',
  CX: 'CX',
  BANDEJA: 'BANDEJA',
  LITRO: 'LITRO',
  GRAMAS: 'GRAMAS',
  SEM_UNIDADE: 'SEM UNIDADE',
  OUTRA: 'OUTRA',
};

/** Entidade com identificador, usada pelas camadas de armazenamento. */
export interface Entity {
  id: string;
}
