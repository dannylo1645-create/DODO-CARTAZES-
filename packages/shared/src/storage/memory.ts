import type { Entity } from '@dodo/types';
import type { Repository } from './repository';

/** Repositório em memória (testes e ambientes sem IndexedDB). */
export class MemoryRepository<T extends Entity> implements Repository<T> {
  private items = new Map<string, T>();
  async get(id: string) {
    const v = this.items.get(id);
    return v ? structuredClone(v) : undefined;
  }
  async list() {
    return [...this.items.values()].map((v) => structuredClone(v));
  }
  async put(item: T) {
    this.items.set(item.id, structuredClone(item));
    return item;
  }
  async delete(id: string) {
    this.items.delete(id);
  }
}
