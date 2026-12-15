import { useMemo } from 'react';
import type { PosterEngine } from '@dodo/cartazes-core';
import type { Sheet } from '@dodo/types';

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
    </div>
  );
}
