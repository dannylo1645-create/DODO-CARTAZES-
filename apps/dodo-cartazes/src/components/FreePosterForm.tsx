import type { FreeLine, Poster, PosterFont } from '@dodo/types';
import { DEFAULT_FREE_LINES, emptyFreePoster } from '@dodo/cartazes-core';
import { SmartInput } from './SmartInput';

export const FREE_FONTS: { value: PosterFont; label: string; family: string }[] = [
  { value: 'display', label: 'Grossa', family: 'DodoDisplay' },
  { value: 'body', label: 'Simples', family: 'DodoBody' },
  { value: 'marker', label: 'Pincel', family: 'DodoMarker' },
];

export const FREE_COLORS: { value: string; label: string }[] = [
  { value: '#111111', label: 'Preto' },
  { value: '#D7101B', label: 'Vermelho' },
  { value: '#0B3570', label: 'Azul' },
  { value: '#12805C', label: 'Verde' },
  { value: '#E8590C', label: 'Laranja' },
  { value: '#7B2CBF', label: 'Roxo' },
];

const SIZES: { value: FreeLine['size']; label: string }[] = [
  { value: 1, label: 'P' },
  { value: 2, label: 'M' },
  { value: 3, label: 'G' },
];

const MAX_LINES = 6;

/** Cartaz livre: cada linha com seu texto, fonte, cor e tamanho. */
export function FreePosterForm(props: { poster: Poster | null; onChange: (patch: Partial<Poster>) => void }) {
  const p = props.poster ?? emptyFreePoster();
  const lines = p.lines?.length ? p.lines : DEFAULT_FREE_LINES;
  const set = (i: number, patch: Partial<FreeLine>) =>
    props.onChange({ kind: 'free', lines: lines.map((l, k) => (k === i ? { ...l, ...patch } : l)) });

  return (
    <div className="free-form">
      {lines.map((l, i) => (
        <div key={i} className="free-line" data-testid={`free-line-${i}`}>
          <div className="free-line-head">
            <b>Linha {i + 1}</b>
            {lines.length > 1 && (
              <button
                type="button"
                className="link-btn"
                onClick={() => props.onChange({ kind: 'free', lines: lines.filter((_, k) => k !== i) })}
              >
                remover
              </button>
            )}
          </div>
          <SmartInput
            className="free-text"
            testId={`free-text-${i}`}
            value={l.text}
            placeholder="Digite o texto"
            style={{ fontFamily: FREE_FONTS.find((f) => f.value === l.font)?.family, color: l.color }}
            onChange={(text) => set(i, { text })}
          />
          <div className="free-opts">
            <div className="mini-group" role="radiogroup" aria-label="Fonte">
              {FREE_FONTS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  role="radio"
                  aria-checked={l.font === f.value}
                  className={l.font === f.value ? 'on' : ''}
                  style={{ fontFamily: f.family }}
                  onClick={() => set(i, { font: f.value })}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="mini-group" role="radiogroup" aria-label="Tamanho">
              {SIZES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={l.size === s.value}
                  className={l.size === s.value ? 'on' : ''}
                  onClick={() => set(i, { size: s.value })}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="colors" role="radiogroup" aria-label="Cor">
              {FREE_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={l.color === c.value}
                  aria-label={c.label}
                  title={c.label}
                  className={`color-dot ${l.color === c.value ? 'on' : ''}`}
                  style={{ background: c.value }}
                  onClick={() => set(i, { color: c.value })}
                />
              ))}
            </div>
          </div>
        </div>
      ))}
      {lines.length < MAX_LINES && (
        <button
          type="button"
          className="add-line"
          onClick={() => props.onChange({ kind: 'free', lines: [...lines, { text: '', font: 'body', color: '#111111', size: 1 }] })}
        >
          + Adicionar linha
        </button>
      )}
    </div>
  );
}
