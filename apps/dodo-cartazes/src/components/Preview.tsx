import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { PosterEngine } from '@dodo/cartazes-core';
import type { PosterPart, Sheet } from '@dodo/types';

export const PART_LABEL: Record<PosterPart, string> = {
  headline: 'Título',
  name: 'Nome',
  price: 'Preço',
  complement: 'Frase de baixo',
};

/**
 * Pré-visualização da folha A4 completa, em tempo real.
 * A cor do papel é só representação visual; a camada de impressão é a mesma do PDF.
 * Cada espaço é clicável para edição.
 */
export function Preview(props: {
  engine: PosterEngine;
  sheet: Sheet;
  selected?: number;
  swapFrom?: number | null;
  onSelect?: (i: number) => void;
  interactive?: boolean;
  /** Parte escolhida para aumentar/diminuir (no espaço activeSlot). */
  activeSlot?: number;
  activePart?: PosterPart | null;
  onPickPart?: (slot: number, part: PosterPart) => void;
  /** Botões + e − mostrados ao lado da parte escolhida. */
  partTools?: ReactNode;
}) {
  const { engine, sheet } = props;
  const layout = useMemo(() => engine.layout(sheet), [engine, sheet]);
  const svg = useMemo(() => engine.svg(sheet, { mode: 'preview' }), [engine, sheet]);
  const multi = layout.slots.length > 1;
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;

  return (
    <div
      className={`sheet ${layout.orientation} paper-${sheet.paper}`}
      style={{ aspectRatio: `${layout.width} / ${layout.height}` }}
      data-testid="sheet-preview"
    >
      <div className="sheet-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      {props.interactive &&
        layout.slots.map((s) => {
          const selected = props.selected === s.index;
          const swapping = props.swapFrom != null;
          return (
            <button
              key={s.index}
              type="button"
              className={`slot ${selected ? 'selected' : ''} ${s.empty ? 'empty' : ''} ${swapping ? 'swapping' : ''} ${props.swapFrom === s.index ? 'swap-source' : ''}`}
              style={{
                left: pct(s.area.x, layout.width),
                top: pct(s.area.y, layout.height),
                width: pct(s.area.w, layout.width),
                height: pct(s.area.h, layout.height),
              }}
              aria-label={`Espaço ${s.index + 1}${s.empty ? ' (vazio)' : ''}`}
              data-testid={`slot-${s.index}`}
              onClick={() => props.onSelect?.(s.index)}
            >
              {multi && <span className="slot-badge">{s.index + 1}</span>}
              {s.empty && (
                <span className="slot-empty-hint">
                  {swapping ? 'Mover para cá' : 'Espaço vazio'}
                  <small>{swapping ? '' : 'não será impresso'}</small>
                </span>
              )}
              {swapping && !s.empty && props.swapFrom !== s.index && <span className="slot-empty-hint swap">Trocar com este</span>}
            </button>
          );
        })}
      {props.interactive && props.onPickPart && props.swapFrom == null &&
        layout.slots.flatMap((s) =>
          s.parts.map((b) => {
            const active = props.activeSlot === s.index && props.activePart === b.part;
            const padX = 1.2, padY = 0.8; // mm, área de toque um pouco maior que o texto
            return (
              <button
                key={`${s.index}-${b.part}`}
                type="button"
                className={`part-hit ${active ? 'on' : ''}`}
                style={{
                  left: pct(b.x - padX, layout.width),
                  top: pct(b.y - padY, layout.height),
                  width: pct(b.w + 2 * padX, layout.width),
                  height: pct(b.h + 2 * padY, layout.height),
                }}
                aria-label={`${PART_LABEL[b.part]} do espaço ${s.index + 1}: aumentar ou diminuir`}
                title={`${PART_LABEL[b.part]}: toque para aumentar ou diminuir`}
                data-testid={`part-${s.index}-${b.part}`}
                onClick={() => props.onPickPart!(s.index, b.part)}
              />
            );
          }),
        )}
      {props.partTools && props.activePart && (() => {
        const s = layout.slots[props.activeSlot ?? 0];
        const b = s?.parts.find((x) => x.part === props.activePart);
        if (!b) return null;
        // Coluna estreita encostada na borda direita do cartaz, na altura da parte escolhida.
        const center = b.y + b.h / 2;
        const rel = (center - s.area.y) / s.area.h;
        const align = rel < 0.3 ? 'top' : rel > 0.7 ? 'bottom' : 'middle';
        const y = align === 'top' ? b.y : align === 'bottom' ? b.y + b.h : center;
        return (
          <div
            className={`part-tools align-${align}`}
            style={{
              left: pct(s.area.x + s.area.w, layout.width),
              top: pct(y, layout.height),
            }}
            data-testid="part-tools"
          >
            {props.partTools}
          </div>
        );
      })()}
    </div>
  );
}
