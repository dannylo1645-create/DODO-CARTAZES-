import { useEffect, useMemo, useRef, useState } from 'react';
import { groupsOf, searchProducts, type Product } from './catalog';
import { loadCatalog, saveCatalog } from './store';
import { InstallButton } from './InstallButton';
import { ProductsView } from './ProductsView';

export function App() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState('');
  const [managing, setManaging] = useState(false);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [selected, setSelected] = useState<Product | null>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadCatalog().then(setProducts, () => {
      setProducts([]);
      setError('Este navegador bloqueou o armazenamento. A tabela não vai ficar salva.');
    });
  }, []);

  const groups = useMemo(() => groupsOf(products ?? []), [products]);
  const activeGroup = group && groups.includes(group) ? group : null;
  const hits = useMemo(() => searchProducts(products ?? [], query, activeGroup), [products, query, activeGroup]);

  const change = async (next: Product[]) => {
    try {
      await saveCatalog(next);
      setProducts(next);
      setSelected(null);
      setError('');
      return true;
    } catch {
      setError('Não consegui salvar a tabela neste aparelho.');
      return false;
    }
  };

  const choose = (p: Product) => {
    setSelected(p);
    setQuery('');
    search.current?.focus();
  };

  if (!products) return null;
  return (
    <div className="app">
      <header>
        <h1>Dodó <b>Express</b></h1>
        <InstallButton />
        <button type="button" className="ghost" data-testid="btn-manage" onClick={() => setManaging(!managing)}>
          {managing ? '← Voltar ao caixa' : 'Produtos'}
        </button>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {managing ? (
        <ProductsView products={products} onChange={change} />
      ) : products.length === 0 ? (
        <main className="empty">
          <h2>Nenhum produto cadastrado</h2>
          <button type="button" className="primary" onClick={() => setManaging(true)}>Cadastrar produtos</button>
        </main>
      ) : (
        <main className="cashier">
          <section className="result" aria-live="polite" data-testid="result">
            {selected ? (
              <>
                <span className="result-name">{selected.name}</span>
                <strong className="result-code" data-testid="result-code">{selected.code}</strong>
              </>
            ) : (
              <span className="result-hint">Toque no produto para ver o código</span>
            )}
          </section>
          <input
            ref={search}
            className="search"
            data-testid="search"
            autoFocus
            autoComplete="off"
            placeholder="Buscar pelo nome ou código"
            aria-label="Buscar produto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim() && hits[0]) choose(hits[0]);
              if (e.key === 'Escape') setQuery('');
            }}
          />
          {groups.length > 1 && (
            <nav className="groups" aria-label="Grupos">
              {[null, ...groups].map((g) => (
                <button type="button" key={g ?? ''} aria-pressed={activeGroup === g} onClick={() => setGroup(g)}>
                  {g ?? 'TODOS'}
                </button>
              ))}
            </nav>
          )}
          <div className="grid">
            {hits.map((p) => (
              <button type="button" key={p.id} data-testid="product" aria-pressed={selected?.id === p.id} onClick={() => choose(p)}>
                <span>{p.name}</span>
                <b>{p.code}</b>
              </button>
            ))}
          </div>
          {hits.length === 0 && <p className="none">Nenhum produto encontrado.</p>}
        </main>
      )}
    </div>
  );
}
