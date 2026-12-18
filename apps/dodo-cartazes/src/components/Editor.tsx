import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { PosterEngine } from '@dodo/cartazes-core';
import { FORMATS, SCALE_MAX, SCALE_MIN, breakNameAt, isPosterEmpty, joinNameLines, posterLabel, sheetHeadline } from '@dodo/cartazes-core';
import type { FormatId, Headline, PaperColor, PosterPart, Sheet } from '@dodo/types';
import { editorReducer, initialState } from '../state/editor';
import type { DraftKind } from '../services/draft';
import { saveDraft } from '../services/draft';
import { recordPrinted, saveToSaved } from '../services/history';
import { downloadBlob } from '../services/download';
import { createPrintService } from '../services/print';
import { FormatPicker } from './FormatPicker';
import { PosterForm } from './PosterForm';
import { FreePosterForm } from './FreePosterForm';
import { PART_LABEL, Preview } from './Preview';
import { Segmented } from './Segmented';
import { SmartInput } from './SmartInput';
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

export function Editor(props: {
  engine: PosterEngine;
  kind: DraftKind;
  initial: Sheet | null;
  incoming: { sheet: Sheet; nonce: number } | null;
  onChanged?: () => void;
  onMounted?: () => void;
}) {
  const { engine, kind } = props;
  const free = kind === 'free';
  const [state, dispatch] = useReducer(editorReducer, null, () => initialState(props.initial, kind));
  const { sheet, selected, sameForAll, swapFrom } = state;
  const toast = useToast();
  const nameRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const [activePart, setActivePart] = useState<PosterPart | null>(null);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZoom(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);
  const printer = useMemo(() => createPrintService(engine), [engine]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    props.onMounted?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (props.incoming) dispatch({ type: 'load', sheet: props.incoming.sheet });
  }, [props.incoming]);

  useEffect(() => {
    saveDraft(sheet, kind);
  }, [sheet, kind]);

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
    await saveToSaved(sheet);
    props.onChanged?.();
    toast({ text: 'Guardado em Salvos', kind: 'ok' });
  };

  const onPdf = async () => {
    if (!requireContent()) return;
    const saved = await downloadBlob(engine.pdfBlob(sheet), engine.fileName(sheet));
    if (saved) recordPrinted(sheet, 'pdf').then(() => props.onChanged?.());
    toast(saved ? { text: 'PDF gerado', kind: 'ok' } : { text: 'Não foi possível salvar o PDF', kind: 'error' });
  };

  const onPrint = async () => {
    if (!requireContent()) return;
    setBusy(true);
    try {
      const r = await printer.print({ sheet });
      if (r.ok) recordPrinted(sheet, 'print').then(() => props.onChanged?.());
      if (!r.ok) toast({ text: r.message ?? 'Falha ao imprimir', kind: 'error' });
      else if (r.message) toast({ text: r.message, kind: 'info' });
    } finally {
      setBusy(false);
    }
  };

  const onClear = () => {
    const previous = sheet;
    dispatch({ type: 'clearAll' });
    nameRef.current?.focus();
    if (hasContent) {
      toast({ text: 'Folha limpa', kind: 'info', action: { label: 'Desfazer', run: () => dispatch({ type: 'load', sheet: previous }) } });
    }
  };

  /** NOVO: guarda o cartaz atual em Salvos (se tiver algo) e começa outro em branco. */
  const onNew = () => {
    const previous = sheet;
    dispatch({ type: 'newSheet' });
    nameRef.current?.focus();
    if (hasContent) {
      saveToSaved(previous).then(() => {
        props.onChanged?.();
        toast({ text: 'O cartaz anterior ficou guardado em Salvos', kind: 'ok' });
      });
    }
  };

  /** Quebra o nome onde está o cursor do campo (ou desce a última palavra). */
  const breakName = () => {
    const p = sheet.slots[selected];
    if (!p) return;
    const el = nameRef.current;
    const r = breakNameAt(p.name, el ? el.selectionStart : null);
    if (r.name === p.name) {
      toast({ text: 'Para descer uma parte do nome, o nome precisa ter mais de uma palavra', kind: 'info' });
      return;
    }
    dispatch({ type: 'edit', patch: { name: r.name } });
    requestAnimationFrame(() => el?.setSelectionRange(r.cursor, r.cursor));
  };

  const activePoster = sheet.slots[selected];
  const partScale = activePart ? (activePoster?.scale?.[activePart] ?? 1) : 1;
  const partTools = activePart && activePoster && (
    <>
      <span className="pt-label">{PART_LABEL[activePart]}</span>
      <button type="button" className="pt-btn" aria-label="Aumentar" title="Aumentar" data-testid="part-plus" disabled={partScale >= SCALE_MAX - 1e-6}
        onClick={() => dispatch({ type: 'scalePart', part: activePart, delta: 0.1 })}>+</button>
      <small className="pt-pct" data-testid="part-pct">{Math.round(partScale * 100)}%</small>
      <button type="button" className="pt-btn" aria-label="Diminuir" title="Diminuir" data-testid="part-minus" disabled={partScale <= SCALE_MIN + 1e-6}
        onClick={() => dispatch({ type: 'scalePart', part: activePart, delta: -0.1 })}>−</button>
      {activePart === 'name' && (
        <button type="button" className="pt-btn small" data-testid="part-break" title="Descer parte do nome para a linha de baixo (onde está o cursor)" onClick={breakName}>
          ↵<small>descer</small>
        </button>
      )}
      {activePart === 'name' && activePoster.name.includes('\n') && (
        <button type="button" className="pt-btn small" data-testid="part-join" title="Juntar o nome numa linha só"
          onClick={() => dispatch({ type: 'edit', patch: { name: joinNameLines(activePoster.name) } })}>
          ⇥<small>juntar</small>
        </button>
      )}
      <button type="button" className="pt-btn small" data-testid="part-reset" title="Voltar todos os tamanhos ao padrão" onClick={() => dispatch({ type: 'resetScale' })}>
        ↺<small>padrão</small>
      </button>
      <button type="button" className="pt-btn small close" aria-label="Fechar" title="Fechar" onClick={() => setActivePart(null)}>✕</button>
    </>
  );

  const previewEl = (
  <Preview
    engine={engine}
    sheet={sheet}
    interactive
    selected={multi ? selected : undefined}
    swapFrom={swapFrom}
    onSelect={(i) => {
      setActivePart(null);
      dispatch({ type: 'select', index: i });
    }}
    activeSlot={selected}
    activePart={free ? null : activePart}
    onPickPart={free ? undefined : (i, part) => {
      if (swapFrom != null) return;
      if (i !== selected) dispatch({ type: 'select', index: i });
      setActivePart(part);
    }}
    partTools={free ? undefined : partTools}
  />
  );

  const [customTitle, setCustomTitle] = useState(sheet.headlineCustom ?? '');
  useEffect(() => setCustomTitle(sheet.headlineCustom ?? ''), [sheet.id]); // eslint-disable-line react-hooks/exhaustive-deps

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
        {!free && (
          <div className="headline-block">
            <Segmented<Headline>
              label="Título do cartaz"
              size="lg"
              className="offer-switch"
              value={sheetHeadline(sheet)}
              onChange={(headline) => {
                setCustomTitle('');
                dispatch({ type: 'headline', headline });
              }}
              options={HEADLINE_OPTIONS}
            />
            <div className="headline-custom">
              <SmartInput
                testId="input-headline"
                className={sheetHeadline(sheet) === 'custom' ? 'on' : ''}
                value={customTitle}
                placeholder="Ou escreva outro título (ex.: SÓ HOJE)"
                maxLength={30}
                upper
                onChange={(v) => {
                  setCustomTitle(v);
                  dispatch(v.trim() ? { type: 'headline', headline: 'custom', custom: v } : { type: 'headline', headline: 'on', custom: '' });
                }}
              />
            </div>
          </div>
        )}
      </section>

      <section className="preview-area" aria-label="Pré-visualização">
        <div className="preview-toolbar">
          <button type="button" className="new-top" data-testid="btn-new-top" onClick={onNew} title="Guarda o cartaz atual em Salvos e começa um novo do zero">
            ＋ NOVO CARTAZ
          </button>
          <span className="preview-info">
            A4 {fmt.orientation === 'landscape' ? 'horizontal' : 'vertical'}{fmt.group !== 'full' && ` · ${fmt.label}`}
            {swapFrom != null && <b className="swap-tip"> · Toque no espaço de destino</b>}
          </span>
          <button type="button" className="zoom-btn" data-testid="btn-zoom" onClick={() => setZoom(true)}>
            🔍 Ampliar
          </button>
        </div>
        <div className="preview-stage">
          {previewEl}
        </div>
        {!free && <p className="preview-tip">👆 Toque no <b>título</b>, no <b>nome</b> ou no <b>preço</b> do cartaz para aumentar ou diminuir.</p>}
      </section>

      <section className="panel controls-layout" aria-label="Quantidade e formato">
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

        <h2>Como fica na folha</h2>
        <FormatPicker count={sheet.slots.length} value={sheet.format} onChange={(format) => dispatch({ type: 'format', format })} />
        {fmt.group === 'half' && !multi && (
          <p className="hint">
            Este formato usa só metade da folha, com 1 produto. Para 2 produtos diferentes, escolha
            <b> Em cima e embaixo</b> ou <b>Lado a lado</b>.
          </p>
        )}

        <div className="cut-control">
          <h2>Linhas de corte</h2>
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
      </section>

      <section className="panel controls" aria-label="Produto">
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
                onClick={() => { setActivePart(null); dispatch({ type: 'select', index: i }); }}
              >
                <b>{free ? 'CARTAZ' : 'PRODUTO'} {i + 1}</b>
                <span>{isPosterEmpty(p) ? 'vazio' : posterLabel(p!) || 'sem nome'}</span>
              </button>
            ))}
          </div>
        ) : (
          <h2 className="col-title">{free ? 'Cartaz livre' : 'Produto'}</h2>
        )}
        {free ? (
          <FreePosterForm poster={sheet.slots[selected]} onChange={(patch) => dispatch({ type: 'edit', patch })} />
        ) : (
          <PosterForm
            poster={sheet.slots[selected]}
            headlineDefault={sheetHeadline(sheet)}
            nameRef={nameRef}
            onBreakName={breakName}
            onResetSizes={() => dispatch({ type: 'resetScale' })}
            onChange={(patch) => dispatch({ type: 'edit', patch })}
          />
        )}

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

      {zoom && (
        <div className="zoom-overlay" role="dialog" aria-label="Cartaz ampliado" data-testid="zoom">
          <div className="zoom-bar">
            <span>Confira o cartaz. Você pode tocar no título, nome ou preço para aumentar ou diminuir.</span>
            <button type="button" className="btn outline" data-testid="zoom-close" onClick={() => setZoom(false)}>✕ FECHAR</button>
            <button type="button" className="btn primary" onClick={() => { setZoom(false); onPrint(); }} disabled={busy}>IMPRIMIR</button>
          </div>
          <div className="zoom-stage preview-stage">{previewEl}</div>
        </div>
      )}

      <footer className="action-bar">
        <button type="button" className="btn new" onClick={onNew} data-testid="btn-new">NOVO</button>
        <button type="button" className="btn ghost" onClick={onClear} data-testid="btn-clear">LIMPAR</button>
        <button type="button" className="btn outline" onClick={onSave} data-testid="btn-save">SALVAR</button>
        <button type="button" className="btn outline" onClick={onPdf} data-testid="btn-pdf">BAIXAR PDF</button>
        <button type="button" className="btn primary" onClick={onPrint} disabled={busy} data-testid="btn-print">IMPRIMIR</button>
      </footer>
    </div>
  );
}
