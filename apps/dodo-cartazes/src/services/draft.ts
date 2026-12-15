import type { Sheet } from '@dodo/types';
import { FORMATS } from '@dodo/cartazes-core';

/** Rascunho atual guardado no navegador para não perder o trabalho ao recarregar. */
const KEY = 'dodo-cartazes:rascunho';

export function loadDraft(): Sheet | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Sheet;
    if (!FORMATS[s.format] || !Array.isArray(s.slots)) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveDraft(sheet: Sheet) {
  try {
    localStorage.setItem(KEY, JSON.stringify(sheet));
  } catch {
    /* armazenamento cheio ou bloqueado: ignora */
  }
}
