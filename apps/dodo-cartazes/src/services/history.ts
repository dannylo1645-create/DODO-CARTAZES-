import type { SavedSheet, Sheet } from '@dodo/types';
import type { Repository } from '@dodo/shared';
import { IndexedDbRepository, MemoryRepository } from '@dodo/shared';
import { toSavedSheet } from '@dodo/cartazes-core';

/**
 * Histórico de cartazes. Hoje: IndexedDB local do navegador.
 * Para usar um banco compartilhado no futuro, troque a implementação do
 * repositório aqui (mesma interface Repository<SavedSheet>).
 */
function createRepository(): Repository<SavedSheet> {
  const memory = new MemoryRepository<SavedSheet>();
  if (typeof indexedDB === 'undefined') return memory;
  const idb = new IndexedDbRepository<SavedSheet>('dodo-cartazes', 'historico');
  // Se o navegador bloquear o IndexedDB (ex.: moldura protegida), usa memória sem travar a tela.
  let target: Promise<Repository<SavedSheet>> | null = null;
  const pick = () =>
    (target ??= idb.list().then(
      () => idb as Repository<SavedSheet>,
      () => memory,
    ));
  return {
    get: (id) => pick().then((r) => r.get(id)),
    list: () => pick().then((r) => r.list()),
    put: (item) => pick().then((r) => r.put(item)),
    delete: (id) => pick().then((r) => r.delete(id)),
  };
}

export const historyRepo = createRepository();

export async function saveToHistory(sheet: Sheet): Promise<SavedSheet> {
  return historyRepo.put(toSavedSheet(sheet));
}

export async function listHistory(): Promise<SavedSheet[]> {
  const all = await historyRepo.list();
  return all.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
