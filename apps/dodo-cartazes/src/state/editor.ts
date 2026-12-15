import type { FormatId, Headline, PaperColor, Poster, Sheet } from '@dodo/types';
import {
  clearSheet, clearSlot, sheetHeadline, createSheet, duplicateSlot, isPosterEmpty, repeatInAll, setCutLines, setFormat,
  setHeadline, setPaper, swapSlots, updateAllPosters, updatePoster,
} from '@dodo/cartazes-core';

/** Estado da tela de criação. Toda regra de cartaz vem do @dodo/cartazes-core. */
export interface EditorState {
  sheet: Sheet;
  selected: number;
  /** "Mesmo produto em todos os espaços" × "produtos diferentes". */
  sameForAll: boolean;
  /** Índice de origem quando o usuário está trocando posições. */
  swapFrom: number | null;
}

export type EditorAction =
  | { type: 'load'; sheet: Sheet }
  | { type: 'paper'; paper: PaperColor }
  | { type: 'headline'; headline: Headline }
  | { type: 'cutLines'; on: boolean }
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
  | { type: 'newSheet' };

export function initialState(sheet?: Sheet | null): EditorState {
  const s = sheet ?? createSheet({ format: 'full-landscape', paper: 'white', offerDefault: true });
  const n = s.slots.length;
  const filled = s.slots.filter((p) => !isPosterEmpty(p));
  const same = n > 1 && filled.length === n && filled.every((p) => JSON.stringify(p) === JSON.stringify(filled[0]));
  return { sheet: s, selected: 0, sameForAll: same, swapFrom: null };
}

export function editorReducer(state: EditorState, a: EditorAction): EditorState {
  const { sheet } = state;
  const multi = sheet.slots.length > 1;
  switch (a.type) {
    case 'load':
      return initialState(a.sheet);
    case 'paper':
      return { ...state, sheet: setPaper(sheet, a.paper) };
    case 'headline':
      return { ...state, sheet: setHeadline(sheet, a.headline) };
    case 'cutLines':
      return { ...state, sheet: setCutLines(sheet, a.on) };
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
    case 'edit':
      return {
        ...state,
        sheet: state.sameForAll && multi ? updateAllPosters(sheet, a.patch, state.selected) : updatePoster(sheet, state.selected, a.patch),
      };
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
    case 'newSheet': {
      // Nova folha: mesmo papel/formato/oferta, sem cartazes, novo id no histórico.
      const fresh = createSheet({ format: sheet.format, paper: sheet.paper, headline: sheetHeadline(sheet), cutLines: sheet.cutLines });
      return { ...state, sheet: fresh, selected: 0, swapFrom: null };
    }
  }
}
