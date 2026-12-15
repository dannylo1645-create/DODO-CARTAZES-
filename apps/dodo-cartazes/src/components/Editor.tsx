import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { PosterEngine } from '@dodo/cartazes-core';
import { FORMATS, isPosterEmpty, sheetHeadline } from '@dodo/cartazes-core';
import type { FormatId, Headline, PaperColor, Sheet } from '@dodo/types';
import { editorReducer, initialState } from '../state/editor';
import { saveDraft } from '../services/draft';
import { saveToHistory } from '../services/history';
import { downloadBlob } from '../services/download';
import { createPrintService } from '../services/print';
import { FormatPicker } from './FormatPicker';
import { PosterForm } from './PosterForm';
import { Preview } from './Preview';
import { Segmented } from './Segmented';
import { useToast } from './Toast';

/** Formato padrão para uma quantidade de produtos, mantendo a orientação atual da folha. */
function formatForCount(n: number, orientation: 'portrait' | 'landscape'): FormatId {
  const land = orientation === 'landscape';
  if (n === 1) return land ? 'full-landscape' : 'full-portrait';
  if (n === 2) return land ? 'half-side-by-side' : 'half-top-bottom';
  return land ? 'quarters' : 'quarters-portrait';
}

export const HEADLINE_OPTIONS: { value: Headline; label: string }[] = [
  { value: 'on', label: 'OFERTA' },
  { value: 'promo', label: 'PROMOÇÃO' },
  { value: 'new', label: 'NOVIDADE' },
  { value: 'off', label: 'SEM TÍTULO' },
];

export function Editor(props: { engine: PosterEngine; initial: Sheet | null; incoming: { sheet: Sheet; nonce: number } | null }) {
  const { engine } = props;
  const [state, dispatch] = useReducer(editorReducer, props.initial, initialState);
  const { sheet, selected, sameForAll, swapFrom } = state;
  const toast = useToast();
  const nameRef = useRef<HTMLInputElement>(null);
  const printer = useMemo(() => createPrintService(engine), [engine]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (props.incoming) dispatch({ type: 'load', sheet: props.incoming.sheet });
  }, [props.incoming]);

  useEffect(() => {
    const t = setTimeout(() => saveDraft(sheet), 250);
    return () => clearTimeout(t);
  }, [sheet]);

  const fmt = FORMATS[sheet.format];
  const multi = sheet.slots.length > 1;
  const hasContent = sheet.slots.some((p) => !isPosterEmpty(p));

  const requireContent = () => {
    if (!hasContent) {
      toast({ text: 'Preencha pelo menos um cartaz', kind: 'error' });
      nameRef.current?.focus();
      return false;
    }
    return true;
  };

  const onSave = async () => {
    if (!requireContent()) return;
    await saveToHistory(sheet);
    toast({ text: 'Salvo no histórico', kind: 'ok' });
  };

  const onPdf = async () => {
    if (!requireContent()) return;
    const saved = await downloadBlob(engine.pdfBlob(sheet), engine.fileName(sheet));
    toast(saved ? { text: 'PDF gerado', kind: 'ok' } : { text: 'Não foi possível salvar o PDF', kind: 'error' });
  };

  const onPrint = async () => {
    if (!requireContent()) return;
    setBusy(true);
    try {
      const r = await printer.print({ sheet });
      if (!r.ok) toast({ text: r.message ?? 'Falha ao imprimir', kind: 'error' });
      else if (r.message) toast({ text: r.message, kind: 'info' });
    } finally {
      setBusy(false);
    }
  };

  const onClear = () => {
    const previous = sheet;
    dispatch({ type: 'newSheet' });
    nameRef.current?.focus();
    if (hasContent) {
      toast({ text: 'Folha limpa', kind: 'info', action: { label: 'Desfazer', run: () => dispatch({ type: 'load', sheet: previous }) } });
    }
  };

  return (
    <div className="editor">
      <section className="panel controls-top" aria-label="Papel e oferta">
        <Segmented<PaperColor>
          label="Cor do papel na impressora"
          size="lg"
          className="paper-switch"
          value={sheet.paper}
          onChange={(paper) => dispatch({ type: 'paper', paper })}
          options={[
            { value: 'white', label: <><i className="swatch white" />PAPEL BRANCO</>, hint: 'Folha branca: o amarelo é impresso na área do cartaz' },
            { value: 'yellow', label: <><i className="swatch yellow" />PAPEL AMARELO</>, hint: 'Folha amarela: margens continuam amarelas' },
          ]}
        />
        <Segmented<Headline>
          label="Título do cartaz"
          size="lg"
          className="offer-switch"
          value={sheetHeadline(sheet)}
          onChange={(headline) => dispatch({ type: 'headline', headline })}
          options={HEADLINE_OPTIONS}
        />
      </section>

      <section className="preview-area" aria-label="Pré-visualização">
        <div className="preview-toolbar">
          <span className="preview-info">
            A4 {fmt.orientation === 'landscape' ? 'horizontal' : 'vertical'}{fmt.group !== 'full' && ` · ${fmt.label}`}
            {swapFrom != null && <b className="swap-tip"> · Toque no espaço de destino</b>}
          </span>
          <div className="cut-control">
            <span>Linhas de corte:</span>
            <Segmented<'none' | 'middle' | 'all'>
              label="Linhas de corte"
              size="sm"
              className="cut-switch"
              value={!sheet.cutLines ? 'none' : (sheet.cutMode ?? 'all')}
              onChange={(mode) => dispatch({ type: 'cutLines', mode })}
              options={[
                { value: 'none', label: 'Sem' },
                { value: 'middle', label: 'Só do meio' },
                { value: 'all', label: 'Em toda a volta' },
              ]}
            />
          </div>
        </div>
        <div className="preview-stage">
          <Preview
            engine={engine}
            sheet={sheet}
            interactive
            selected={multi ? selected : undefined}
            swapFrom={swapFrom}
            onSelect={(i) => {
              dispatch({ type: 'select', index: i });
            }}
          />
        </div>
      </section>

      <section className="panel controls" aria-label="Formato e produto">
        <h2>Quantos produtos nesta folha?</h2>
        <Segmented<'1' | '2' | '4'>
          label="Quantos produtos nesta folha"
          size="lg"
          className="count-switch"
          value={String(sheet.slots.length) as '1' | '2' | '4'}
          onChange={(v) => dispatch({ type: 'format', format: formatForCount(Number(v), fmt.orientation) })}
          options={[
            { value: '1', label: '1 produto' },
            { value: '2', label: '2 produtos' },
            { value: '4', label: '4 produtos' },
          ]}
        />

        <h2>Formato</h2>
        <FormatPicker value={sheet.format} onChange={(format) => dispatch({ type: 'format', format })} />
        {fmt.group === 'half' && !multi && (
          <p className="hint">
            Este formato usa só metade da folha, com 1 produto. Para 2 produtos diferentes, escolha
            <b> Em cima e embaixo</b> ou <b>Lado a lado</b>.
          </p>
        )}

        {multi && !sameForAll ? (
          <div className="product-tabs" role="tablist" aria-label="Produtos da folha">
            {sheet.slots.map((p, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={selected === i}
                data-testid={`tab-${i}`}
                className={`product-tab ${selected === i ? 'on' : ''} ${isPosterEmpty(p) ? 'empty' : ''}`}
                onClick={() => dispatch({ type: 'select', index: i })}
              >
                <b>PRODUTO {i + 1}</b>
                <span>{isPosterEmpty(p) ? 'vazio' : p!.name || 'sem nome'}</span>
              </button>
            ))}
          </div>
        ) : (
          <h2>Produto</h2>
        )}
        <PosterForm
          poster={sheet.slots[selected]}
          headlineDefault={sheetHeadline(sheet)}
          nameRef={nameRef}
          onChange={(patch) => dispatch({ type: 'edit', patch })}
        />

        {multi && (
          <div className="slot-actions">
            <button type="button" onClick={() => nameRef.current?.focus()}>✎ Editar</button>
            {!sameForAll && <button type="button" onClick={() => dispatch({ type: 'duplicate' })} data-testid="act-duplicate">⧉ Duplicar</button>}
            <button type="button" onClick={() => dispatch({ type: 'clearSlot' })} data-testid="act-clear-slot">⌫ Limpar</button>
            {!sameForAll &&
              (swapFrom == null ? (
                <button type="button" onClick={() => dispatch({ type: 'startSwap' })} data-testid="act-swap">⇄ Trocar posição</button>
              ) : (
                <button type="button" className="warn" onClick={() => dispatch({ type: 'cancelSwap' })}>✕ Cancelar troca</button>
              ))}
            {!sameForAll && <button type="button" onClick={() => dispatch({ type: 'repeatAll' })} data-testid="act-repeat">▦ Repetir este produto em todos</button>}
          </div>
        )}
      </section>

      <footer className="action-bar">
        <button type="button" className="btn ghost" onClick={onClear} data-testid="btn-clear">LIMPAR</button>
        <button type="button" className="btn outline" onClick={onSave} data-testid="btn-save">SALVAR</button>
        <button type="button" className="btn outline" onClick={onPdf} data-testid="btn-pdf">BAIXAR PDF</button>
        <button type="button" className="btn primary" onClick={onPrint} disabled={busy} data-testid="btn-print">IMPRIMIR</button>
      </footer>
    </div>
  );
}
