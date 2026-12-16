import type { SavedSheet, Sheet } from '@dodo/types';
import type { Repository } from '@dodo/shared';
import { IndexedDbRepository, MemoryRepository, newId } from '@dodo/shared';
import { toSavedSheet } from '@dodo/cartazes-core';

/**
 * Duas listas, ambas locais (IndexedDB) e trocáveis por um banco compartilhado no futuro
 * (mesma interface Repository<SavedSheet>):
 *  - SALVOS: o que o funcionário mandou guardar (botão SALVAR ou NOVO). Não tem limite.
 *  - HISTÓRICO: registro automático e fiel de cada impressão/PDF. Guarda os 30 últimos.
 */
export const PRINTED_LIMIT = 30;

function resilient(dbName: string, store: string): Repository<SavedSheet> {
  const memory = new MemoryRepository<SavedSheet>();
  if (typeof indexedDB === 'undefined') return memory;
  const idb = new IndexedDbRepository<SavedSheet>(dbName, store);
  // Se o navegador bloquear o IndexedDB (ex.: moldura protegida), usa memória sem travar a tela.
  let target: Promise<Repository<SavedSheet>> | null = null;
  const pick = () => (target ??= idb.list().then(() => idb as Repository<SavedSheet>, () => memory));
  return {
    get: (id) => pick().then((r) => r.get(id)),
    list: () => pick().then((r) => r.list()),
    put: (item) => pick().then((r) => r.put(item)),
    delete: (id) => pick().then((r) => r.delete(id)),
  };
}

// "historico" era o nome do store dos salvos na v0.1 — mantido para não perder o que já foi salvo.
export const savedRepo = resilient('dodo-cartazes', 'historico');
export const printedRepo = resilient('dodo-cartazes-impressos', 'impressos');
/** Compatibilidade com código antigo. */
export const historyRepo = savedRepo;

export async function saveToSaved(sheet: Sheet): Promise<SavedSheet> {
  return savedRepo.put(toSavedSheet(sheet));
}
/** Compatibilidade. */
export const saveToHistory = saveToSaved;

export async function listSaved(): Promise<SavedSheet[]> {
  return (await savedRepo.list()).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** Registra uma cópia fiel do que foi impresso/baixado e mantém só os 30 últimos. */
export async function recordPrinted(sheet: Sheet, action: 'print' | 'pdf'): Promise<void> {
  const now = new Date().toISOString();
  const entry: SavedSheet = { ...toSavedSheet(sheet), id: newId(), printedAt: now, printAction: action };
  await printedRepo.put(entry);
  const all = await listPrinted();
  await Promise.all(all.slice(PRINTED_LIMIT).map((s) => printedRepo.delete(s.id)));
}

export async function listPrinted(): Promise<SavedSheet[]> {
  return (await printedRepo.list()).sort((a, b) => (b.printedAt ?? b.savedAt).localeCompare(a.printedAt ?? a.savedAt));
}
