import type { FormatId } from '@dodo/types';
import { FORMAT_GROUPS, FORMATS, sheetSize } from '@dodo/cartazes-core';

/** Miniatura da folha com os espaços do formato. */
export function FormatIcon({ id, active }: { id: FormatId; active?: boolean }) {
  const f = FORMATS[id];
  const { w, h } = sheetSize(f.orientation);
  const scale = 40 / 297;
  const W = w * scale;
  const H = h * scale;
  const pad = 2;
  return (
    <svg width={W + 4} height={H + 4} viewBox={`-2 -2 ${W + 4} ${H + 4}`} aria-hidden="true">
      <rect x={0} y={0} width={W} height={H} rx={1.5} fill="#fff" stroke={active ? '#0b3570' : '#9aa6b6'} strokeWidth={1.2} />
      {f.slots.map((s, i) => (
        <rect
          key={i}
          x={s.x * scale + pad}
          y={s.y * scale + pad}
          width={s.w * scale - pad * 2}
          height={s.h * scale - pad * 2}
          rx={1}
          fill={active ? '#ffd400' : '#ffe680'}
          stroke={active ? '#c79a00' : '#e0c040'}
          strokeWidth={0.6}
        />
      ))}
      {f.divisions.map((d, i) => (
        <line key={i} x1={d.x1 * scale} y1={d.y1 * scale} x2={d.x2 * scale} y2={d.y2 * scale} stroke="#8a96a8" strokeWidth={0.6} strokeDasharray="1.5 1" />
      ))}
    </svg>
  );
}

export function FormatPicker({ value, onChange, count }: { value: FormatId; onChange: (f: FormatId) => void; count?: number }) {
  // Com a quantidade escolhida, mostra só os formatos que servem para ela.
  const groups = FORMAT_GROUPS.map((g) => ({ ...g, formats: g.formats.filter((id) => count == null || FORMATS[id].slots.length === count) }))
    .filter((g) => g.formats.length > 0);
  return (
    <div className={`formats ${groups.length === 1 ? 'single' : ''}`}>
      {groups.map((g) => (
        <div key={g.group} className="format-group">
          <div className="format-group-label">{g.label}</div>
          <div className="format-grid">
            {g.formats.map((id) => (
              <button
                key={id}
                type="button"
                className={`format-btn ${value === id ? 'on' : ''}`}
                aria-pressed={value === id}
                onClick={() => onChange(id)}
                title={FORMATS[id].label}
              >
                <FormatIcon id={id} active={value === id} />
                <span>{FORMATS[id].label}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
