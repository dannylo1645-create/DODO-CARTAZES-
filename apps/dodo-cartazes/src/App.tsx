import { useEffect, useState } from 'react';
import type { PosterEngine } from '@dodo/cartazes-core';
import { createPosterEngine, isPosterEmpty } from '@dodo/cartazes-core';
import type { Sheet } from '@dodo/types';
import { loadFonts } from './services/fonts';
import { Editor } from './components/Editor';
import { HistoryView } from './components/HistoryView';
import { InstallButton } from './components/InstallButton';
import { Logo } from './components/Logo';
import { ToastProvider } from './components/Toast';
import { loadDraft } from './services/draft';

type Tab = 'preco' | 'livre' | 'salvos' | 'historico';

const TABS: { id: Tab; long: string; short: string }[] = [
  { id: 'preco', long: 'Cartaz de preço', short: 'Preço' },
  { id: 'livre', long: 'Cartaz livre', short: 'Livre' },
  { id: 'salvos', long: 'Salvos', short: 'Salvos' },
  { id: 'historico', long: 'Histórico', short: 'Histórico' },
];

export function App() {
  const [engine, setEngine] = useState<PosterEngine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('preco');
  // Folha vinda de Salvos/Histórico, aberta na próxima montagem do editor daquela aba.
  const [pending, setPending] = useState<{ kind: 'price' | 'free'; sheet: Sheet; nonce: number } | null>(null);
  const [version, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);

  useEffect(() => {
    loadFonts()
      .then((fonts) => setEngine(createPosterEngine(fonts)))
      .catch((e) => setError(String(e?.message ?? e)));
  }, []);

  /** Abre uma folha salva/impressa na aba certa (preço ou livre). */
  const openInEditor = (sheet: Sheet) => {
    const isFree = sheet.slots.some((p) => !isPosterEmpty(p) && p!.kind === 'free');
    setPending({ kind: isFree ? 'free' : 'price', sheet, nonce: Date.now() });
    setTab(isFree ? 'livre' : 'preco');
  };

  return (
    <ToastProvider>
      <div className="app">
        <header className="topbar">
          <div className="brand">
            <Logo size={34} />
            <div className="brand-text">
              <strong>Dodó Cartazes</strong>
              <span>Comercial Dodó</span>
            </div>
          </div>
          <InstallButton />
          <nav className="tabs" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)} data-testid={`nav-${t.id}`}>
                <span className="long">{t.long}</span>
                <span className="short">{t.short}</span>
              </button>
            ))}
          </nav>
        </header>

        {error && <div className="fatal">Não foi possível carregar as fontes dos cartazes: {error}</div>}
        {!engine && !error && <div className="loading">Carregando…</div>}
        {engine && (
          <>
            {(tab === 'preco' || tab === 'livre') && (() => {
              const kind = tab === 'preco' ? 'price' : 'free';
              const incoming = pending?.kind === kind ? pending : null;
              // o rascunho de cada aba fica no navegador, então trocar de aba não perde nada
              return (
                <div className="tab-panel">
                  <Editor
                    key={kind}
                    engine={engine}
                    kind={kind}
                    initial={incoming?.sheet ?? loadDraft(kind)}
                    incoming={null}
                    onMounted={() => incoming && setPending(null)}
                    onChanged={bump}
                  />
                </div>
              );
            })()}
            {tab === 'salvos' && <HistoryView engine={engine} mode="saved" onOpen={openInEditor} version={version} />}
            {tab === 'historico' && <HistoryView engine={engine} mode="printed" onOpen={openInEditor} version={version} />}
          </>
        )}
      </div>
    </ToastProvider>
  );
}
