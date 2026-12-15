import type { Entity } from '@dodo/types';
import type { Repository } from './repository';

/**
 * Repositório sobre IndexedDB. Cada aplicativo usa seu próprio banco
 * (ex.: "dodo-cartazes") e um object store por coleção.
 */
export class IndexedDbRepository<T extends Entity> implements Repository<T> {
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(
    private readonly dbName: string,
    private readonly storeName: string,
    private readonly version = 1,
    private readonly factory: IDBFactory = globalThis.indexedDB,
  ) {}

  private db(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const req = this.factory.open(this.dbName, this.version);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(this.storeName)) {
            db.createObjectStore(this.storeName, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return this.dbPromise;
  }

  private async run<R>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
    const db = await this.db();
    return new Promise<R>((resolve, reject) => {
      const tx = db.transaction(this.storeName, mode);
      const req = fn(tx.objectStore(this.storeName));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  get(id: string) {
    return this.run('readonly', (s) => s.get(id) as IDBRequest<T | undefined>);
  }
  list() {
    return this.run('readonly', (s) => s.getAll() as IDBRequest<T[]>);
  }
  async put(item: T) {
    await this.run('readwrite', (s) => s.put(item));
    return item;
  }
  async delete(id: string) {
    await this.run('readwrite', (s) => s.delete(id));
  }
}
