import { useEffect, useState } from 'react';
import type { PosterEngine } from '@dodo/cartazes-core';
import { createPosterEngine } from '@dodo/cartazes-core';
import type { Sheet } from '@dodo/types';
import { loadFonts } from './services/fonts';
import { Editor } from './components/Editor';
import { HistoryView } from './components/HistoryView';
import { Logo } from './components/Logo';
import { ToastProvider } from './components/Toast';
import { loadDraft } from './services/draft';

type Tab = 'criar' | 'historico';

export function App() {
  const [engine, setEngine] = useState<PosterEngine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('criar');
  const [incoming, setIncoming] = useState<{ sheet: Sheet; nonce: number } | null>(null);
  const [initial] = useState(() => loadDraft());

  useEffect(() => {
    loadFonts()
      .then((fonts) => setEngine(createPosterEngine(fonts)))
      .catch((e) => setError(String(e?.message ?? e)));
  }, []);

  const openInEditor = (sheet: Sheet) => {
    setIncoming({ sheet, nonce: Date.now() });
    setTab('criar');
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
          <nav className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'criar'} className={tab === 'criar' ? 'active' : ''} onClick={() => setTab('criar')}>
              Criar cartaz
            </button>
            <button role="tab" aria-selected={tab === 'historico'} className={tab === 'historico' ? 'active' : ''} onClick={() => setTab('historico')}>
              Histórico
            </button>
          </nav>
        </header>

        {error && <div className="fatal">Não foi possível carregar as fontes dos cartazes: {error}</div>}
        {!engine && !error && <div className="loading">Carregando…</div>}
        {engine && (
          <>
            <div hidden={tab !== 'criar'} className="tab-panel">
              <Editor engine={engine} initial={initial} incoming={incoming} />
            </div>
            {tab === 'historico' && <HistoryView engine={engine} onOpen={openInEditor} />}
          </>
        )}
      </div>
    </ToastProvider>
  );
}
