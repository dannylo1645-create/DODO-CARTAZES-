import type { ReactNode } from 'react';

export interface SegOption<T extends string> {
  value: T;
  label: ReactNode;
  hint?: string;
}

/** Grupo de botões de seleção única, grandes e fáceis de tocar. */
export function Segmented<T extends string>(props: {
  value: T;
  options: SegOption<T>[];
  onChange: (v: T) => void;
  label: string;
  size?: 'lg' | 'md' | 'sm';
  className?: string;
}) {
  return (
    <div className={`segmented ${props.size ?? 'md'} ${props.className ?? ''}`} role="radiogroup" aria-label={props.label}>
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={props.value === o.value}
          className={props.value === o.value ? 'on' : ''}
          title={o.hint}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
