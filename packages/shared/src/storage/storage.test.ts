import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { IndexedDbRepository } from './indexeddb';
import { MemoryRepository } from './memory';

for (const [name, make] of [
  ['IndexedDB', () => new IndexedDbRepository<{ id: string; v: number }>('teste', 'itens')],
  ['Memória', () => new MemoryRepository<{ id: string; v: number }>()],
] as const) {
  describe(`Repositório ${name}`, () => {
    it('grava, lista, atualiza e exclui', async () => {
      const repo = make();
      await repo.put({ id: 'a', v: 1 });
      await repo.put({ id: 'b', v: 2 });
      await repo.put({ id: 'a', v: 3 });
      expect((await repo.list()).length).toBe(2);
      expect((await repo.get('a'))?.v).toBe(3);
      await repo.delete('a');
      expect(await repo.get('a')).toBeUndefined();
    });
  });
}
