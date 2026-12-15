import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PosterEngine } from '@dodo/cartazes-core';
import { FORMATS, cloneSheet, isPosterEmpty, matchesSearch, sheetProductNames, updatePoster } from '@dodo/cartazes-core';
import { centsFromDigits, formatCents } from '@dodo/shared';
import type { SavedSheet, Sheet } from '@dodo/types';
import { historyRepo, listHistory, saveToHistory } from '../services/history';
import { downloadBlob } from '../services/download';
import { createPrintService } from '../services/print';
import { Preview } from './Preview';
import { useToast } from './Toast';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function HistoryView({ engine, onOpen }: { engine: PosterEngine; onOpen: (s: Sheet) => void }) {
  const [items, setItems] = useState<SavedSheet[] | null>(null);
  const [query, setQuery] = useState('');
  const toast = useToast();
  const printer = useMemo(() => createPrintService(engine), [engine]);

  const reload = useCallback(() => listHistory().then(setItems), []);
  useEffect(() => {
    reload();
  }, [reload]);

  const filtered = (items ?? []).filter((s) => matchesSearch(s, query));

  return (
    <div className="history">
      <div className="history-head">
        <h1>Histórico de cartazes</h1>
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
      {items && items.length === 0 && <p className="muted empty-state">Nenhum cartaz salvo ainda. Use o botão SALVAR na tela de criação.</p>}
      {items && items.length > 0 && filtered.length === 0 && <p className="muted">Nenhum cartaz encontrado para “{query}”.</p>}
      <div className="history-list">
        {filtered.map((s) => (
          <HistoryCard
            key={s.id}
            sheet={s}
            engine={engine}
            onOpen={() => onOpen(s)}
            onDuplicate={async () => {
              await saveToHistory(cloneSheet(s));
              toast({ text: 'Cópia criada', kind: 'ok' });
              reload();
            }}
            onPrint={() => printer.print({ sheet: s })}
            onPdf={() => downloadBlob(engine.pdfBlob(s), engine.fileName(s))}
            onDelete={async () => {
              await historyRepo.delete(s.id);
              toast({ text: 'Cartaz excluído', kind: 'info', action: { label: 'Desfazer', run: () => historyRepo.put(s).then(reload) } });
              reload();
            }}
            onSavePrices={async (next) => {
              await saveToHistory(next);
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
  onOpen: () => void;
  onDuplicate: () => void;
  onPrint: () => void;
  onPdf: () => void;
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
          {fmt.label} · Papel {sheet.paper === 'white' ? 'branco' : 'amarelo'} · {dateFmt.format(new Date(sheet.savedAt))}
        </p>

        {editing ? (
          <div className="price-edit">
            {editing.slots.map((p, i) =>
              isPosterEmpty(p) ? null : (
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
            <button onClick={() => setEditing(structuredClone(sheet))} data-testid="history-edit-price">Editar preço</button>
            <button onClick={props.onOpen} data-testid="history-open">Alterar modelo</button>
            <button onClick={props.onDuplicate} data-testid="history-duplicate">Duplicar</button>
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
