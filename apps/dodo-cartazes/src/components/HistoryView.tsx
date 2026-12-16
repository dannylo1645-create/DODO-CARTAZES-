import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PosterEngine } from '@dodo/cartazes-core';
import { FORMATS, cloneSheet, isPosterEmpty, matchesSearch, sheetProductNames, updatePoster } from '@dodo/cartazes-core';
import { centsFromDigits, formatCents } from '@dodo/shared';
import type { SavedSheet, Sheet } from '@dodo/types';
import { PRINTED_LIMIT, listPrinted, listSaved, printedRepo, recordPrinted, savedRepo, saveToSaved } from '../services/history';
import { downloadBlob } from '../services/download';
import { createPrintService } from '../services/print';
import { Preview } from './Preview';
import { useToast } from './Toast';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * mode 'saved': o que o funcionário guardou (SALVAR/NOVO) — pode editar preço, duplicar, excluir.
 * mode 'printed': histórico automático e fiel dos últimos impressos/PDF — abrir cria uma CÓPIA para editar.
 */
export function HistoryView({ engine, onOpen, mode, version = 0 }: { engine: PosterEngine; onOpen: (s: Sheet) => void; mode: 'saved' | 'printed'; version?: number }) {
  const printedMode = mode === 'printed';
  const repo = printedMode ? printedRepo : savedRepo;
  const [items, setItems] = useState<SavedSheet[] | null>(null);
  const [query, setQuery] = useState('');
  const toast = useToast();
  const printer = useMemo(() => createPrintService(engine), [engine]);

  const reload = useCallback(() => (printedMode ? listPrinted() : listSaved()).then(setItems), [printedMode]);
  useEffect(() => {
    reload();
  }, [reload, version]);

  const filtered = (items ?? []).filter((s) => matchesSearch(s, query));

  return (
    <div className="history">
      <div className="history-head">
        <div>
          <h1>{printedMode ? 'Histórico de impressões' : 'Cartazes salvos'}</h1>
          <p className="muted sub">
            {printedMode
              ? `Tudo o que foi impresso ou baixado em PDF fica aqui automaticamente, do jeito que saiu (os ${PRINTED_LIMIT} últimos).`
              : 'Cartazes que você guardou com SALVAR ou NOVO. Ficam aqui até você excluir.'}
          </p>
        </div>
        <input
          type="search"
          className="search"
          placeholder="Pesquisar pelo nome do produto"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="history-search"
        />
      </div>
      {items === null && <p className="muted">Carregando…</p>}
      {items && items.length === 0 && (
        <p className="muted empty-state">
          {printedMode ? 'Nada impresso ainda. Ao imprimir ou baixar o PDF, o cartaz aparece aqui.' : 'Nenhum cartaz salvo ainda. Use SALVAR ou NOVO na tela de criação.'}
        </p>
      )}
      {items && items.length > 0 && filtered.length === 0 && <p className="muted">Nenhum cartaz encontrado para “{query}”.</p>}
      <div className="history-list">
        {filtered.map((s) => (
          <HistoryCard
            key={s.id}
            sheet={s}
            engine={engine}
            printedMode={printedMode}
            onOpen={() => onOpen(printedMode ? cloneSheet(s) : s)}
            onDuplicate={async () => {
              await saveToSaved(cloneSheet(s));
              toast({ text: printedMode ? 'Guardado em Salvos' : 'Cópia criada', kind: 'ok' });
              reload();
            }}
            onPrint={async () => {
              const r = await printer.print({ sheet: s });
              if (r.ok) await recordPrinted(s, 'print');
              reload();
            }}
            onPdf={async () => {
              if (await downloadBlob(engine.pdfBlob(s), engine.fileName(s))) await recordPrinted(s, 'pdf');
              reload();
            }}
            onDelete={async () => {
              await repo.delete(s.id);
              toast({ text: 'Cartaz excluído', kind: 'info', action: { label: 'Desfazer', run: () => repo.put(s).then(reload) } });
              reload();
            }}
            onSavePrices={async (next) => {
              await saveToSaved(next);
              toast({ text: 'Preço atualizado', kind: 'ok' });
              reload();
            }}
          />
        ))}
      </div>
    </div>
  );
}

function HistoryCard(props: {
  sheet: SavedSheet;
  engine: PosterEngine;
  printedMode: boolean;
  onOpen: () => void;
  onDuplicate: () => void;
  onPrint: () => void | Promise<void>;
  onPdf: () => void | Promise<void>;
  onDelete: () => void;
  onSavePrices: (s: Sheet) => void;
}) {
  const { sheet } = props;
  const [editing, setEditing] = useState<Sheet | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const names = sheetProductNames(sheet);
  const fmt = FORMATS[sheet.format];

  return (
    <article className="history-card" data-testid="history-card">
      <div className="history-thumb">
        <Preview engine={props.engine} sheet={editing ?? sheet} />
      </div>
      <div className="history-body">
        <h3>{names.join(' · ') || 'Sem produtos'}</h3>
        <p className="muted">
          {fmt.label} · Papel {sheet.paper === 'white' ? 'branco' : 'amarelo'} ·{' '}
          {props.printedMode
            ? `${sheet.printAction === 'pdf' ? 'PDF baixado' : 'Impresso'} em ${dateFmt.format(new Date(sheet.printedAt ?? sheet.savedAt))}`
            : dateFmt.format(new Date(sheet.savedAt))}
        </p>

        {editing ? (
          <div className="price-edit">
            {editing.slots.map((p, i) =>
              isPosterEmpty(p) || p!.kind === 'free' ? null : (
                <label key={i} className="price-edit-row">
                  <span>{p!.name || `Espaço ${i + 1}`}</span>
                  <div className="price-input sm">
                    <em>R$</em>
                    <input
                      inputMode="numeric"
                      data-testid="history-price"
                      value={p!.price == null ? '' : formatCents(p!.price)}
                      onChange={(e) => setEditing(updatePoster(editing, i, { price: centsFromDigits(e.target.value) }))}
                    />
                  </div>
                </label>
              ),
            )}
            <div className="row">
              <button className="btn primary sm" onClick={() => { props.onSavePrices(editing); setEditing(null); }} data-testid="history-save-price">
                Salvar preço
              </button>
              <button className="btn ghost sm" onClick={() => setEditing(null)}>Cancelar</button>
            </div>
          </div>
        ) : (
          <div className="history-actions">
            {props.printedMode ? (
              <>
                <button onClick={props.onOpen} data-testid="history-open">Abrir para editar</button>
                <button onClick={props.onDuplicate} data-testid="history-keep">Guardar em Salvos</button>
              </>
            ) : (
              <>
                <button onClick={() => setEditing(structuredClone(sheet))} data-testid="history-edit-price">Editar preço</button>
                <button onClick={props.onOpen} data-testid="history-open">Alterar modelo</button>
                <button onClick={props.onDuplicate} data-testid="history-duplicate">Duplicar</button>
              </>
            )}
            <button onClick={props.onPrint}>Reimprimir</button>
            <button onClick={props.onPdf} data-testid="history-pdf">Baixar PDF</button>
            {confirmDelete ? (
              <>
                <button className="danger" onClick={props.onDelete} data-testid="history-confirm-delete">Confirmar exclusão</button>
                <button onClick={() => setConfirmDelete(false)}>Cancelar</button>
              </>
            ) : (
              <button className="danger-ghost" onClick={() => setConfirmDelete(true)} data-testid="history-delete">Excluir</button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
