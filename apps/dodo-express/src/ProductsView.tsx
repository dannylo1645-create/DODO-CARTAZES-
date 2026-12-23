import { useState } from 'react';
import { groupsOf, makeProduct, parseTable, searchProducts, toTable, type ParsedTable, type Product } from './catalog';

interface Props {
  products: Product[];
  onChange: (next: Product[]) => Promise<boolean>;
}

/** Cadastro: incluir, corrigir e apagar produtos, ou trocar a tabela inteira. */
export function ProductsView({ products, onChange }: Props) {
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [group, setGroup] = useState('');
  const [problem, setProblem] = useState('');
  const [query, setQuery] = useState('');
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedTable | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const edit = (p: Product | null) => {
    setEditing(p);
    setName(p?.name ?? '');
    setCode(p?.code ?? '');
    setGroup(p?.group ?? group);
    setProblem('');
  };

  const submit = async () => {
    if (!name.trim()) return setProblem('Escreva o nome do produto.');
    if (!/^\d+$/.test(code.trim())) return setProblem('O código deve ter só números.');
    const same = products.find((p) => p.code === code.trim() && p.id !== editing?.id);
    if (same) return setProblem(`Este código já é de ${same.name}.`);
    const item = makeProduct(name, code, group);
    const next = editing
      ? products.map((p) => (p.id === editing.id ? { ...item, id: p.id } : p))
      : [...products, item];
    if (await onChange(next)) edit(null);
  };

  const read = (value: string) => {
    setText(value);
    setParsed(value.trim() ? parseTable(value) : null);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + toTable(products)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tabela-dodo-express.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main className="manage">
      <form className="card" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <h2>{editing ? 'Corrigir produto' : 'Novo produto'}</h2>
        <label>Nome<input data-testid="in-name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Código<input data-testid="in-code" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} /></label>
        <label>Grupo<input list="groups" placeholder="HORTIFRÚTI" value={group} onChange={(e) => setGroup(e.target.value)} /></label>
        <datalist id="groups">{groupsOf(products).map((g) => <option key={g} value={g} />)}</datalist>
        {problem && <p className="error" role="alert">{problem}</p>}
        <div className="row">
          <button type="submit" className="primary" data-testid="btn-save">Salvar</button>
          {editing && <button type="button" onClick={() => edit(null)}>Cancelar</button>}
        </div>
      </form>

      <section className="card">
        <h2>Tabela inteira</h2>
        <p>Cole do Excel (nome, código e grupo) ou abra o arquivo salvo em outro caixa.</p>
        <textarea data-testid="table-text" rows={4} value={text} onChange={(e) => read(e.target.value)} aria-label="Tabela" />
        <input
          type="file"
          accept=".csv,.txt"
          aria-label="Abrir arquivo da tabela"
          data-testid="table-file"
          onChange={async (e) => {
            const input = e.currentTarget;
            const file = input.files?.[0];
            if (file) read(await file.text());
            input.value = '';
          }}
        />
        {parsed && (
          <div data-testid="table-check">
            <p><b>{parsed.products.length}</b> produtos lidos{parsed.errors.length > 0 && `, ${parsed.errors.length} linhas com problema`}.</p>
            {parsed.errors.length > 0 && (
              <ul className="error">
                {parsed.errors.map((x) => <li key={x.line}>Linha {x.line}: {x.reason} ({x.text})</li>)}
              </ul>
            )}
            <button
              type="button"
              className="primary"
              data-testid="btn-replace"
              disabled={parsed.products.length === 0 || parsed.errors.length > 0}
              onClick={async () => { if (await onChange(parsed.products)) read(''); }}
            >
              {products.length ? `Trocar os ${products.length} produtos atuais por estes` : 'Usar esta tabela'}
            </button>
          </div>
        )}
        <button type="button" onClick={download} disabled={products.length === 0}>Salvar arquivo para outro caixa</button>
      </section>

      <section className="card list">
        <h2>{products.length} produtos</h2>
        <input placeholder="Buscar" aria-label="Buscar no cadastro" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ul>
          {searchProducts(products, query, null).map((p) => (
            <li key={p.id}>
              <span>{p.name}<small>{p.group}</small></span>
              <b>{p.code}</b>
              <button type="button" onClick={() => edit(p)}>Corrigir</button>
              <button
                type="button"
                className="danger"
                onBlur={() => setConfirming(null)}
                onClick={() => {
                  if (confirming !== p.id) return setConfirming(p.id);
                  setConfirming(null);
                  if (editing?.id === p.id) edit(null);
                  void onChange(products.filter((x) => x.id !== p.id));
                }}
              >
                {confirming === p.id ? 'Apagar mesmo?' : 'Apagar'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
