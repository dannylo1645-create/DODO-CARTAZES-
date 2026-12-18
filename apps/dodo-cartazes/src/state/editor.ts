import type { FormatId, Headline, PaperColor, Poster, PosterPart, Sheet } from '@dodo/types';
import {
  clearSheet, clearSlot, emptyFreePoster, sheetHeadline, createSheet, duplicateSlot, isPosterEmpty, repeatInAll, setCutLines, setFormat,
  applyHeadlineToAll, resetScale, scalePart, setCutMode, setPaper, swapSlots, updateAllPosters, updatePoster,
} from '@dodo/cartazes-core';

/** Estado da tela de criação. Toda regra de cartaz vem do @dodo/cartazes-core. */
export interface EditorState {
  sheet: Sheet;
  selected: number;
  /** "Mesmo produto em todos os espaços" × "produtos diferentes". */
  sameForAll: boolean;
  /** Índice de origem quando o usuário está trocando posições. */
  swapFrom: number | null;
  /** Aba: cartaz de preço ou cartaz livre. */
  kind: 'price' | 'free';
}

export type EditorAction =
  | { type: 'load'; sheet: Sheet }
  | { type: 'paper'; paper: PaperColor }
  | { type: 'headline'; headline: Headline; custom?: string }
  | { type: 'cutLines'; mode: 'none' | 'middle' | 'all' }
  | { type: 'format'; format: FormatId }
  | { type: 'select'; index: number }
  | { type: 'sameForAll'; on: boolean }
  | { type: 'edit'; patch: Partial<Poster> }
  | { type: 'duplicate' }
  | { type: 'clearSlot' }
  | { type: 'startSwap' }
  | { type: 'cancelSwap' }
  | { type: 'repeatAll' }
  | { type: 'clearAll' }
  | { type: 'newSheet' }
  | { type: 'scalePart'; part: PosterPart; delta: number }
  | { type: 'resetScale' };

export function blankSheet(kind: 'price' | 'free', base?: Sheet): Sheet {
  return createSheet({
    format: base?.format ?? 'full-landscape',
    paper: base?.paper ?? 'white',
    headline: kind === 'free' ? 'off' : base ? sheetHeadline(base) : 'on',
    cutLines: base?.cutLines ?? true,
  });
}

export function initialState(sheet?: Sheet | null, kind: 'price' | 'free' = 'price'): EditorState {
  const s = sheet ?? blankSheet(kind);
  // Cada espaço é sempre um produto independente; "Repetir em todos" copia quando preciso.
  return { sheet: s, selected: 0, sameForAll: false, swapFrom: null, kind };
}

export function editorReducer(state: EditorState, a: EditorAction): EditorState {
  const { sheet } = state;
  const multi = sheet.slots.length > 1;
  switch (a.type) {
    case 'load':
      return initialState(a.sheet, state.kind);
    case 'paper':
      return { ...state, sheet: setPaper(sheet, a.paper) };
    case 'headline':
      return { ...state, sheet: applyHeadlineToAll(sheet, a.headline, a.custom) };
    case 'cutLines':
      return { ...state, sheet: setCutMode(sheet, a.mode) };
    case 'format': {
      let next = setFormat(sheet, a.format);
      const n = next.slots.length;
      if (state.sameForAll && n > 1) next = repeatInAll(next, 0);
      return { ...state, sheet: next, selected: Math.min(state.selected, n - 1), swapFrom: null, sameForAll: state.sameForAll && n > 1 };
    }
    case 'select': {
      if (state.swapFrom !== null) {
        if (a.index === state.swapFrom) return { ...state, swapFrom: null };
        return { ...state, sheet: swapSlots(sheet, state.swapFrom, a.index), selected: a.index, swapFrom: null };
      }
      return { ...state, selected: a.index };
    }
    case 'sameForAll':
      return {
        ...state,
        sameForAll: a.on,
        sheet: a.on && multi ? repeatInAll(sheet, state.selected) : sheet,
      };
    case 'edit': {
      // No cartaz livre, um espaço vazio começa com as linhas padrão.
      const patch = state.kind === 'free' && isPosterEmpty(sheet.slots[state.selected]) && !sheet.slots[state.selected]
        ? { ...emptyFreePoster(), ...a.patch }
        : a.patch;
      return {
        ...state,
        sheet: state.sameForAll && multi ? updateAllPosters(sheet, patch, state.selected) : updatePoster(sheet, state.selected, patch),
      };
    }
    case 'duplicate': {
      const r = duplicateSlot(sheet, state.selected);
      return { ...state, sheet: r.sheet, selected: r.target };
    }
    case 'clearSlot':
      return { ...state, sheet: state.sameForAll ? clearSheet(sheet) : clearSlot(sheet, state.selected) };
    case 'startSwap':
      if (sheet.slots.length === 2) {
        return { ...state, sheet: swapSlots(sheet, 0, 1), selected: 1 - state.selected };
      }
      return { ...state, swapFrom: state.selected };
    case 'cancelSwap':
      return { ...state, swapFrom: null };
    case 'repeatAll':
      return { ...state, sheet: repeatInAll(sheet, state.selected) };
    case 'clearAll':
      return { ...state, sheet: clearSheet(sheet), selected: 0, swapFrom: null };
    case 'scalePart': {
      const next = scalePart(sheet, state.selected, a.part, a.delta);
      return { ...state, sheet: state.sameForAll && multi ? repeatInAll(next, state.selected) : next };
    }
    case 'resetScale': {
      const next = resetScale(sheet, state.selected);
      return { ...state, sheet: state.sameForAll && multi ? repeatInAll(next, state.selected) : next };
    }
    case 'newSheet':
      // Começa do zero: 1 produto, A4 horizontal, papel branco, OFERTA (padrões de fábrica).
      return { ...state, sheet: blankSheet(state.kind), selected: 0, swapFrom: null, sameForAll: false };
  }
}
