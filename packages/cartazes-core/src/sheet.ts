import type { CutMode, FormatId, FreeLine, Headline, PosterPart, PaperColor, Poster, SavedSheet, Sheet } from '@dodo/types';
import { HEADLINE_TEXT, UNIT_LABELS } from '@dodo/types';
import { newId } from '@dodo/shared';
import { getFormat } from './formats';

/**
 * Operações puras (imutáveis) sobre folhas e cartazes.
 * Todas retornam uma NOVA folha — facilitam desfazer, salvar e uso via API.
 */

export function emptyPoster(partial: Partial<Poster> = {}): Poster {
  return { price: null, unit: null, offer: 'inherit', ...partial, name: normalizeName(partial.name ?? '') };
}

/** Nome do produto sempre em maiúsculas, sem espaços duplicados. */
/** Máximo de linhas do nome do produto (quebra manual). */
export const MAX_NAME_LINES = 3;

export function normalizeName(name: string): string {
  // Quebras de linha escolhidas pelo usuário (\n) são mantidas, no máximo 3 linhas.
  const lines = name.toLocaleUpperCase('pt-BR').replace(/\r/g, '').split('\n').map((l) => l.replace(/[^\S\n]+/g, ' ').replace(/^ /, ''));
  const kept = lines.length > MAX_NAME_LINES ? [...lines.slice(0, MAX_NAME_LINES - 1), lines.slice(MAX_NAME_LINES - 1).join(' ')] : lines;
  return kept.join('\n').replace(/^\n+/, '');
}

/** Nome em uma linha só (para listas, busca e rótulos). */
export function nameOneLine(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

export function isPosterEmpty(p: Poster | null | undefined): boolean {
  if (!p) return true;
  if (p.kind === 'free') return !(p.lines ?? []).some((l) => l.text.trim());
  return !p.name.trim() && p.price == null && !(p.complement ?? '').trim();
}

/** Nome para listas e busca (no cartaz livre, as linhas de texto). */
export function posterLabel(p: Poster): string {
  if (p.kind === 'free') return (p.lines ?? []).map((l) => l.text.trim()).filter(Boolean).join(' ');
  return nameOneLine(p.name);
}

export const DEFAULT_FREE_LINES: FreeLine[] = [
  { text: '', font: 'display', color: '#D7101B', size: 2 },
  { text: '', font: 'display', color: '#111111', size: 3 },
  { text: '', font: 'body', color: '#111111', size: 1 },
];

export function emptyFreePoster(): Poster {
  return { kind: 'free', name: '', price: null, unit: null, offer: 'off', lines: structuredClone(DEFAULT_FREE_LINES) };
}

/** Texto da unidade exibido no cartaz ('' = sem unidade). */
export function unitText(p: Poster): string {
  if (!p.unit || p.unit === 'SEM_UNIDADE') return '';
  if (p.unit === 'OUTRA') return normalizeName(p.customUnit ?? '').trim();
  return UNIT_LABELS[p.unit];
}

/** Título geral da folha (compatível com folhas antigas que só tinham offerDefault). */
export function sheetHeadline(sheet: Sheet): Headline {
  return sheet.headline ?? (sheet.offerDefault ? 'on' : 'off');
}

/** Título efetivo de um cartaz: o dele ou o geral da folha. */
export function resolveHeadline(sheet: Sheet, index: number): Headline {
  const p = sheet.slots[index];
  if (!p || p.offer === 'inherit') return sheetHeadline(sheet);
  return p.offer;
}

/** Texto do título do cartaz (null = sem título). */
export function resolveHeadlineText(sheet: Sheet, index: number): string | null {
  const h = resolveHeadline(sheet, index);
  if (h === 'custom') {
    const p = sheet.slots[index];
    const own = p && p.offer === 'custom' ? p.headlineCustom : sheet.headlineCustom;
    const txt = (own ?? '').trim().toLocaleUpperCase('pt-BR');
    return txt || null;
  }
  return HEADLINE_TEXT[h];
}

/** Compatibilidade: true quando o cartaz tem algum título. */
export function resolveOffer(sheet: Sheet, index: number): boolean {
  return resolveHeadlineText(sheet, index) !== null;
}

export interface CreateSheetOptions {
  format?: FormatId;
  paper?: PaperColor;
  offerDefault?: boolean;
  headline?: Headline;
  cutLines?: boolean;
  slots?: (Partial<Poster> | null)[];
}

export function createSheet(opts: CreateSheetOptions = {}): Sheet {
  const format = opts.format ?? 'full-landscape';
  const count = getFormat(format).slots.length;
  const now = new Date().toISOString();
  const slots: (Poster | null)[] = Array.from({ length: count }, (_, i) => {
    const s = opts.slots?.[i];
    return s ? emptyPoster(s) : null;
  });
  return {
    id: newId(),
    format,
    paper: opts.paper ?? 'white',
    offerDefault: opts.headline ? opts.headline !== 'off' : (opts.offerDefault ?? true),
    headline: opts.headline ?? ((opts.offerDefault ?? true) ? 'on' : 'off'),
    cutLines: opts.cutLines ?? true,
    slots,
    createdAt: now,
    updatedAt: now,
  };
}

function touch(sheet: Sheet, patch: Partial<Sheet>): Sheet {
  return { ...sheet, ...patch, updatedAt: new Date().toISOString() };
}

/** Troca o formato preservando os cartazes já preenchidos (na ordem). */
export function setFormat(sheet: Sheet, format: FormatId): Sheet {
  const count = getFormat(format).slots.length;
  const filled = sheet.slots;
  const slots = Array.from({ length: count }, (_, i) => filled[i] ?? null);
  // Se o novo formato tem menos espaços, tenta não perder cartazes preenchidos.
  if (count < filled.length && slots.every((s) => isPosterEmpty(s))) {
    const firstFilled = filled.find((s) => !isPosterEmpty(s));
    if (firstFilled) slots[0] = firstFilled;
  }
  return touch(sheet, { format, slots });
}

export function setPaper(sheet: Sheet, paper: PaperColor): Sheet {
  return touch(sheet, { paper });
}

export function setOfferDefault(sheet: Sheet, offerDefault: boolean): Sheet {
  return touch(sheet, { offerDefault, headline: offerDefault ? 'on' : 'off' });
}

export function setHeadline(sheet: Sheet, headline: Headline): Sheet {
  return touch(sheet, { headline, offerDefault: headline !== 'off' });
}

/** Título geral aplicado a TODOS os cartazes (apaga escolhas individuais). */
export function applyHeadlineToAll(sheet: Sheet, headline: Headline, custom?: string): Sheet {
  const slots = sheet.slots.map((p) => (p && p.kind !== 'free' ? { ...p, offer: 'inherit' as const } : p));
  const patch: Partial<Sheet> = { headline, offerDefault: headline !== 'off', slots };
  if (custom !== undefined) patch.headlineCustom = custom.toLocaleUpperCase('pt-BR');
  return touch(sheet, patch);
}

/** Linhas de corte: 'none' desliga, 'middle' só divisões, 'all' divisões + laterais. */
export function setCutMode(sheet: Sheet, mode: CutMode | 'none'): Sheet {
  return mode === 'none' ? touch(sheet, { cutLines: false }) : touch(sheet, { cutLines: true, cutMode: mode });
}

export function setCutLines(sheet: Sheet, cutLines: boolean): Sheet {
  return touch(sheet, { cutLines });
}

export function updatePoster(sheet: Sheet, index: number, patch: Partial<Poster>): Sheet {
  assertIndex(sheet, index);
  const slots = [...sheet.slots];
  const base = slots[index] ?? emptyPoster();
  const next: Poster = { ...base, ...patch };
  if (patch.name !== undefined) next.name = normalizeName(patch.name);
  slots[index] = next;
  return touch(sheet, { slots });
}

/** Aplica a mesma alteração a todos os espaços (modo "mesmo produto"). */
export function updateAllPosters(sheet: Sheet, patch: Partial<Poster>, from = 0): Sheet {
  const source = { ...(sheet.slots[from] ?? emptyPoster()), ...patch };
  if (patch.name !== undefined) source.name = normalizeName(patch.name);
  return touch(sheet, { slots: sheet.slots.map(() => ({ ...source })) });
}

export function clearSlot(sheet: Sheet, index: number): Sheet {
  assertIndex(sheet, index);
  const slots = [...sheet.slots];
  slots[index] = null;
  return touch(sheet, { slots });
}

/**
 * Duplica o cartaz para o próximo espaço vazio (ou o próximo espaço, se todos
 * estiverem ocupados). Retorna a folha e o índice de destino.
 */
export function duplicateSlot(sheet: Sheet, index: number): { sheet: Sheet; target: number } {
  assertIndex(sheet, index);
  const n = sheet.slots.length;
  if (n < 2) return { sheet, target: index };
  let target = -1;
  for (let k = 1; k < n; k++) {
    const i = (index + k) % n;
    if (isPosterEmpty(sheet.slots[i])) { target = i; break; }
  }
  if (target === -1) target = (index + 1) % n;
  const slots = [...sheet.slots];
  slots[target] = sheet.slots[index] ? { ...sheet.slots[index]! } : null;
  return { sheet: touch(sheet, { slots }), target };
}

export function swapSlots(sheet: Sheet, a: number, b: number): Sheet {
  assertIndex(sheet, a);
  assertIndex(sheet, b);
  const slots = [...sheet.slots];
  [slots[a], slots[b]] = [slots[b], slots[a]];
  return touch(sheet, { slots });
}

export function repeatInAll(sheet: Sheet, index: number): Sheet {
  assertIndex(sheet, index);
  const src = sheet.slots[index];
  return touch(sheet, { slots: sheet.slots.map(() => (src ? { ...src } : null)) });
}

/** Limpa todos os cartazes mantendo papel, formato e configurações. */
export function clearSheet(sheet: Sheet): Sheet {
  return touch(sheet, { slots: sheet.slots.map(() => null) });
}

/** Cópia com novo id (usada ao duplicar do histórico). */
export function cloneSheet(sheet: Sheet): Sheet {
  const now = new Date().toISOString();
  const { savedAt: _a, searchText: _b, ...rest } = sheet as SavedSheet;
  return { ...structuredClone(rest), id: newId(), createdAt: now, updatedAt: now };
}

export function toSavedSheet(sheet: Sheet): SavedSheet {
  const { savedAt: _a, searchText: _b, ...rest } = sheet as SavedSheet;
  return {
    ...structuredClone(rest),
    savedAt: new Date().toISOString(),
    searchText: sheetProductNames(sheet).join(' | '),
  };
}

export function sheetProductNames(sheet: Sheet): string[] {
  return sheet.slots.filter((s): s is Poster => !isPosterEmpty(s)).map((s) => posterLabel(s) || '(sem nome)');
}

/** Busca sem acentos e sem diferenciar maiúsculas. */
export function matchesSearch(sheet: SavedSheet, query: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const q = norm(query.trim());
  if (!q) return true;
  return norm(sheet.searchText || sheetProductNames(sheet).join(' ')).includes(q);
}

function assertIndex(sheet: Sheet, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= sheet.slots.length) {
    throw new Error(`Espaço ${index + 1} não existe neste formato`);
  }
}

/** Aumenta/diminui uma parte do cartaz (passo de 10%, entre 50% e 200%). */
export function scalePart(sheet: Sheet, index: number, part: PosterPart, delta: number): Sheet {
  const p = sheet.slots[index];
  if (!p) return sheet;
  const cur = p.scale?.[part] ?? 1;
  const next = Math.round(Math.min(2, Math.max(0.5, cur + delta)) * 10) / 10;
  return updatePoster(sheet, index, { scale: { ...p.scale, [part]: next } });
}

/** Volta todas as partes de um cartaz ao tamanho padrão. */
export function resetScale(sheet: Sheet, index: number): Sheet {
  const p = sheet.slots[index];
  if (!p) return sheet;
  return updatePoster(sheet, index, { scale: undefined, priceSize: undefined });
}

/**
 * Quebra o nome do produto em uma nova linha na posição do cursor.
 * - Cursor encostado num espaço: o espaço vira a quebra.
 * - Cursor no meio de uma palavra: quebra depois dessa palavra.
 * - Cursor no início/fim (ou sem cursor): desce a última palavra.
 * Retorna o novo nome e onde o cursor deve ficar.
 */
export function breakNameAt(name: string, pos?: number | null): { name: string; cursor: number } {
  const len = name.length;
  let at: number;
  const p = pos == null ? len : Math.max(0, Math.min(len, pos));
  if (p === 0 || p >= name.trimEnd().length) {
    at = name.trimEnd().lastIndexOf(' ');
  } else if (name[p - 1] === ' ') at = p - 1;
  else if (name[p] === ' ') at = p;
  else {
    at = name.indexOf(' ', p);
    if (at < 0) at = name.lastIndexOf(' ', p);
  }
  if (at <= 0) return { name, cursor: p };
  return { name: normalizeName(name.slice(0, at) + '\n' + name.slice(at + 1)), cursor: at + 1 };
}

/** Junta as linhas do nome (desfaz quebras manuais). */
export function joinNameLines(name: string): string {
  return normalizeName(name.replace(/\s*\n\s*/g, ' '));
}
