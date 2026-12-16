import { useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { accentSuggestions, applyAccentFix } from '@dodo/shared';

const LETTERS = ['Ç', 'Ã', 'Õ', 'Á', 'É', 'Í', 'Ó', 'Ú', 'Â', 'Ê', 'Ô', 'À'];
const MARKS = [',', '.', '!', '%', '/', '-', 'R$', '+'];

/**
 * Campo de texto com ajudas de digitação:
 * - corretor do navegador em português (sublinha erros);
 * - sugestões de acento para palavras comuns (MACA → MAÇÃ), com um toque;
 * - teclas rápidas de acentos e pontuação enquanto o campo está em uso.
 */
export function SmartInput(props: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
  maxLength?: number;
  testId?: string;
  inputRef?: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  /** Texto sempre em maiúsculas. */
  upper?: boolean;
  /** Permite várias linhas (Enter quebra a linha), até maxLines. */
  multiline?: boolean;
  maxLines?: number;
}) {
  const localRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const ref = props.inputRef ?? localRef;
  const [focused, setFocused] = useState(false);
  const fix = (v: string) => (props.upper ? v.toLocaleUpperCase('pt-BR') : v);
  const suggestions = accentSuggestions(props.value);
  const useUpper = props.upper || (props.value.length > 0 && props.value === props.value.toLocaleUpperCase('pt-BR'));

  const insert = (txt: string) => {
    const el = ref.current;
    const v = props.value;
    const start = el?.selectionStart ?? v.length;
    const end = el?.selectionEnd ?? v.length;
    const next = v.slice(0, start) + txt + v.slice(end);
    props.onChange(fix(next));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + txt.length, start + txt.length);
    });
  };
  const common = {
    'data-testid': props.testId,
    className: props.className,
    style: props.style,
    value: props.value,
    placeholder: props.placeholder,
    maxLength: props.maxLength,
    lang: 'pt-BR',
    spellCheck: true,
    autoComplete: 'off',
    autoCorrect: 'on',
    autoCapitalize: props.upper ? 'characters' : 'sentences',
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => props.onChange(fix(e.target.value)),
  };
  const keep = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault(); // não tira o foco do campo

  return (
    <div className="smart-input">
      {props.multiline ? (
        <textarea
          ref={ref as RefObject<HTMLTextAreaElement>}
          rows={Math.max(1, props.value.split('\n').length)}
          wrap="off"
          onKeyDown={(e) => {
            // Enter quebra a linha; sem passar do máximo de linhas.
            if (e.key === 'Enter' && props.value.split('\n').length >= (props.maxLines ?? 3)) e.preventDefault();
          }}
          {...common}
        />
      ) : (
        <input ref={ref as RefObject<HTMLInputElement>} {...common} />
      )}
      {suggestions.length > 0 && (
        <div className="suggest" data-testid={props.testId ? `${props.testId}-suggest` : undefined}>
          <span>Quis dizer:</span>
          {suggestions.map((s) => (
            <button key={s.from} type="button" onMouseDown={keep} onClick={() => props.onChange(fix(applyAccentFix(props.value, s)))}>
              {s.to}
            </button>
          ))}
          {suggestions.length > 1 && (
            <button type="button" className="all" onMouseDown={keep} onClick={() => props.onChange(fix(applyAccentFix(props.value)))}>
              Corrigir tudo
            </button>
          )}
        </div>
      )}
      {focused && (
        <div className="keys" aria-label="Acentos e pontuação">
          {LETTERS.map((l) => {
            const ch = useUpper ? l : l.toLocaleLowerCase('pt-BR');
            return (
              <button key={l} type="button" tabIndex={-1} onMouseDown={keep} onPointerDown={keep} onClick={() => insert(ch)}>
                {ch}
              </button>
            );
          })}
          {MARKS.map((m) => (
            <button key={m} type="button" className="mark" tabIndex={-1} onMouseDown={keep} onPointerDown={keep} onClick={() => insert(m === 'R$' ? 'R$ ' : m)}>
              {m}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
