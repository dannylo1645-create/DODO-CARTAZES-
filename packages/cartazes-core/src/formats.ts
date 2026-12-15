import type { FormatId } from '@dodo/types';

/** Dimensões reais da folha A4 em milímetros. */
export const A4 = { short: 210, long: 297 } as const;

export type Orientation = 'portrait' | 'landscape';
export type FormatGroup = 'full' | 'half' | 'quarter';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface FormatDef {
  id: FormatId;
  group: FormatGroup;
  label: string;
  orientation: Orientation;
  /** Espaços (células) do formato, em mm, antes de descontar margens. */
  slots: Rect[];
  /** Divisões internas da folha (onde ficam as linhas de corte). */
  divisions: Line[];
}

const P = { w: A4.short, h: A4.long }; // retrato
const L = { w: A4.long, h: A4.short }; // paisagem
const HALF_P = A4.long / 2; // 148,5
const HALF_L = A4.long / 2; // 148,5
const QH = A4.short / 2; // 105

const hLine: Line = { x1: 0, y1: HALF_P, x2: P.w, y2: HALF_P };
const vLine: Line = { x1: HALF_L, y1: 0, x2: HALF_L, y2: L.h };

const top: Rect = { x: 0, y: 0, w: P.w, h: HALF_P };
const bottom: Rect = { x: 0, y: HALF_P, w: P.w, h: HALF_P };
const left: Rect = { x: 0, y: 0, w: HALF_L, h: L.h };
const right: Rect = { x: HALF_L, y: 0, w: HALF_L, h: L.h };

export const FORMATS: Record<FormatId, FormatDef> = {
  'full-landscape': {
    id: 'full-landscape', group: 'full', label: 'A4 horizontal', orientation: 'landscape',
    slots: [{ x: 0, y: 0, ...L }], divisions: [],
  },
  'full-portrait': {
    id: 'full-portrait', group: 'full', label: 'A4 vertical', orientation: 'portrait',
    slots: [{ x: 0, y: 0, ...P }], divisions: [],
  },
  'half-top': {
    id: 'half-top', group: 'half', label: 'Metade superior', orientation: 'portrait',
    slots: [top], divisions: [hLine],
  },
  'half-bottom': {
    id: 'half-bottom', group: 'half', label: 'Metade inferior', orientation: 'portrait',
    slots: [bottom], divisions: [hLine],
  },
  'half-top-bottom': {
    id: 'half-top-bottom', group: 'half', label: 'Em cima e embaixo', orientation: 'portrait',
    slots: [top, bottom], divisions: [hLine],
  },
  'half-left': {
    id: 'half-left', group: 'half', label: 'Metade esquerda', orientation: 'landscape',
    slots: [left], divisions: [vLine],
  },
  'half-right': {
    id: 'half-right', group: 'half', label: 'Metade direita', orientation: 'landscape',
    slots: [right], divisions: [vLine],
  },
  'half-side-by-side': {
    id: 'half-side-by-side', group: 'half', label: 'Lado a lado', orientation: 'landscape',
    slots: [left, right], divisions: [vLine],
  },
  quarters: {
    id: 'quarters', group: 'quarter', label: '4 partes horizontal', orientation: 'landscape',
    slots: [
      { x: 0, y: 0, w: HALF_L, h: QH },
      { x: HALF_L, y: 0, w: HALF_L, h: QH },
      { x: 0, y: QH, w: HALF_L, h: QH },
      { x: HALF_L, y: QH, w: HALF_L, h: QH },
    ],
    divisions: [vLine, { x1: 0, y1: QH, x2: L.w, y2: QH }],
  },
  'quarters-portrait': {
    id: 'quarters-portrait', group: 'quarter', label: '4 partes vertical', orientation: 'portrait',
    slots: [
      { x: 0, y: 0, w: QH, h: HALF_P },
      { x: QH, y: 0, w: QH, h: HALF_P },
      { x: 0, y: HALF_P, w: QH, h: HALF_P },
      { x: QH, y: HALF_P, w: QH, h: HALF_P },
    ],
    divisions: [{ x1: QH, y1: 0, x2: QH, y2: P.h }, hLine],
  },
};

export const FORMAT_GROUPS: { group: FormatGroup; label: string; formats: FormatId[] }[] = [
  { group: 'full', label: 'Folha inteira', formats: ['full-landscape', 'full-portrait'] },
  {
    group: 'half',
    label: 'Meia folha',
    formats: ['half-top', 'half-bottom', 'half-top-bottom', 'half-left', 'half-right', 'half-side-by-side'],
  },
  { group: 'quarter', label: 'Quatro partes', formats: ['quarters', 'quarters-portrait'] },
];

export function getFormat(id: FormatId): FormatDef {
  const f = FORMATS[id];
  if (!f) throw new Error(`Formato desconhecido: ${id}`);
  return f;
}

export function sheetSize(orientation: Orientation) {
  return orientation === 'portrait' ? { w: P.w, h: P.h } : { w: L.w, h: L.h };
}
