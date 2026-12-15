import type { Entity } from '@dodo/types';

/**
 * Contrato de armazenamento usado pelos aplicativos.
 * Hoje a implementação é local (IndexedDB). Para migrar para um banco de dados
 * compartilhado entre os aplicativos, basta criar uma nova implementação deste
 * contrato (ex.: HttpRepository falando com uma API no servidor local) e trocá-la
 * na criação do repositório — a interface do aplicativo não muda.
 */
export interface Repository<T extends Entity> {
  get(id: string): Promise<T | undefined>;
  list(): Promise<T[]>;
  put(item: T): Promise<T>;
  delete(id: string): Promise<void>;
}
