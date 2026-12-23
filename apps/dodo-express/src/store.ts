import { IndexedDbRepository } from '@dodo/shared';
import type { Product } from './catalog';

/**
 * A tabela do mercado fica SÓ no aparelho: o repositório e o site são públicos,
 * então nenhum produto ou código real pode entrar no código-fonte.
 * É gravada como um único registro para a troca de tabela ser tudo ou nada.
 */
interface CatalogRecord {
  id: string;
  products: Product[];
}

const repo = new IndexedDbRepository<CatalogRecord>('dodo-express', 'catalogo');
const KEY = 'atual';

export const loadCatalog = async () => (await repo.get(KEY))?.products ?? [];
export const saveCatalog = (products: Product[]) => repo.put({ id: KEY, products });
