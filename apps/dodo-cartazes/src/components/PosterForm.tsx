import { useRef } from 'react';
import type { Headline, OfferMode, Poster, PriceBurst, UnitCode } from '@dodo/types';
import { UNIT_CODES, UNIT_LABELS } from '@dodo/types';
import { centsFromDigits, formatCents } from '@dodo/shared';
import { emptyPoster } from '@dodo/cartazes-core';
import { Segmented } from './Segmented';
import { SmartInput } from './SmartInput';

const HEADLINE_SHORT: Record<Headline, string> = { on: 'oferta', promo: 'promoção', new: 'novidade', off: 'sem título', custom: 'escrito' };

export function PosterForm(props: {
  poster: Poster | null;
  headlineDefault: Headline;
  onChange: (patch: Partial<Poster>) => void;
  nameRef?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  onBreakName?: () => void;
  onResetSizes?: () => void;
}) {
  const p = props.poster ?? emptyPoster();
  const localRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const resized = !!p.scale && Object.values(p.scale).some((v) => v !== 1);
  const nameRef = props.nameRef ?? localRef;

  return (
    <div className="poster-form">
      <div className="field f-name">
        <span className="label-row">
          Nome do produto
          {props.onBreakName && (
            <button type="button" className="mini-btn" data-testid="btn-break-name" onMouseDown={(e) => e.preventDefault()} onClick={props.onBreakName}
              title="Desce a palavra onde está o cursor para a linha de baixo (ou aperte Enter no campo)">
              ↵ Descer linha
            </button>
          )}
        </span>
        <SmartInput
          multiline
          maxLines={3}
          inputRef={nameRef}
          testId="input-name"
          className="input-name"
          value={p.name}
          placeholder="EX.: TOMATE"
          upper
          onChange={(name) => props.onChange({ name })}
        />
      </div>

      <label className="field f-price">
        <span>Preço</span>
        <div className="price-input">
          <em>R$</em>
          <input
            data-testid="input-price"
            inputMode="numeric"
            value={p.price == null ? '' : formatCents(p.price)}
            placeholder="0,00"
            autoComplete="off"
            onChange={(e) => props.onChange({ price: centsFromDigits(e.target.value) })}
          />
        </div>
      </label>

      <div className="field f-burst">
        <span>Explosão no preço</span>
        <Segmented<PriceBurst>
          label="Explosão no preço"
          size="sm"
          className="burst-switch"
          value={p.burst ?? 'off'}
          onChange={(burst) => props.onChange({ burst })}
          options={[
            { value: 'off', label: 'Sem' },
            { value: 'yellow', label: <><i className="burst-ico yellow" />Amarela</> },
            { value: 'red', label: <><i className="burst-ico red" />Vermelha</> },
          ]}
        />
      </div>

      <div className="size-hint" data-testid="size-hint">
        <span>
          <b>Aumentar ou diminuir:</b> toque no título, no nome, no preço ou na frase <b>dentro do cartaz</b> e use os botões
          <b> +</b> e <b>−</b>.
        </span>
        {resized && props.onResetSizes && (
          <button type="button" className="mini-btn" data-testid="btn-reset-sizes" onClick={props.onResetSizes}>Voltar ao padrão</button>
        )}
      </div>

      <div className={`field f-unit ${p.unit == null ? 'needs-choice' : ''}`}>
        <span>
          Unidade {p.unit == null && <b className="needs-tag">escolha uma</b>}
        </span>
        <div className="unit-grid" role="radiogroup" aria-label="Unidade">
          {UNIT_CODES.map((u: UnitCode) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={p.unit === u}
              className={p.unit === u ? 'on' : ''}
              onClick={() => props.onChange({ unit: u })}
            >
              {UNIT_LABELS[u]}
            </button>
          ))}
        </div>
        {p.unit === 'OUTRA' && (
          <input
            data-testid="input-custom-unit"
            className="custom-unit"
            value={p.customUnit ?? ''}
            placeholder="Digite a unidade (ex.: DÚZIA)"
            autoCapitalize="characters"
            maxLength={16}
            onChange={(e) => props.onChange({ customUnit: e.target.value.toLocaleUpperCase('pt-BR') })}
          />
        )}
      </div>

      <div className="field f-comp">
        <span>
          Informação complementar <small>(opcional)</small>
        </span>
        <SmartInput
          testId="input-complement"
          value={p.complement ?? ''}
          placeholder="EX.: LEVE 3 PAGUE 2"
          maxLength={60}
          upper
          onChange={(complement) => props.onChange({ complement })}
        />
      </div>

      <div className="field f-title">
        <span>Título deste produto</span>
        <Segmented<OfferMode>
          label="Título deste produto"
          size="sm"
          className="headline-grid"
          value={p.offer}
          onChange={(offer) => props.onChange({ offer })}
          options={[
            { value: 'inherit', label: `Igual à folha (${HEADLINE_SHORT[props.headlineDefault]})` },
            { value: 'on', label: 'Oferta' },
            { value: 'promo', label: 'Promoção' },
            { value: 'new', label: 'Novidade' },
            { value: 'off', label: 'Sem título' },
            { value: 'custom', label: 'Escrever…' },
          ]}
        />
        {p.offer === 'custom' && (
          <SmartInput
            className="custom-unit"
            testId="input-poster-headline"
            value={p.headlineCustom ?? ''}
            placeholder="Escreva o título deste produto"
            maxLength={30}
            upper
            onChange={(headlineCustom) => props.onChange({ headlineCustom })}
          />
        )}
      </div>
    </div>
  );
}
