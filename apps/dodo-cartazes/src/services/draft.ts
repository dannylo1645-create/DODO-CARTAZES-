import type { Sheet } from '@dodo/types';
import { FORMATS } from '@dodo/cartazes-core';

/** Rascunhos guardados no navegador para não perder o trabalho ao recarregar (um por aba). */
export type DraftKind = 'price' | 'free';
const KEYS: Record<DraftKind, string> = {
  price: 'dodo-cartazes:rascunho',
  free: 'dodo-cartazes:rascunho-livre',
};

export function loadDraft(kind: DraftKind = 'price'): Sheet | null {
  try {
    const raw = localStorage.getItem(KEYS[kind]);
    if (!raw) return null;
    const s = JSON.parse(raw) as Sheet;
    if (!FORMATS[s.format] || !Array.isArray(s.slots)) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveDraft(sheet: Sheet, kind: DraftKind = 'price') {
  try {
    localStorage.setItem(KEYS[kind], JSON.stringify(sheet));
  } catch {
    /* armazenamento cheio ou bloqueado: ignora */
  }
}
