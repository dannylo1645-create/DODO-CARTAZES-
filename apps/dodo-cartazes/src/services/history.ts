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
  if (typeof indexedDB === 'undefined') return new MemoryRepository<SavedSheet>();
  return new IndexedDbRepository<SavedSheet>('dodo-cartazes', 'historico');
}

export const historyRepo = createRepository();

export async function saveToHistory(sheet: Sheet): Promise<SavedSheet> {
  return historyRepo.put(toSavedSheet(sheet));
}

export async function listHistory(): Promise<SavedSheet[]> {
  const all = await historyRepo.list();
  return all.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
