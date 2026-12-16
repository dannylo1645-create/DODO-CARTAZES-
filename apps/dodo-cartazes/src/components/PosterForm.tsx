import { useRef } from 'react';
import type { Headline, OfferMode, Poster, UnitCode } from '@dodo/types';
import { UNIT_CODES, UNIT_LABELS } from '@dodo/types';
import { centsFromDigits, formatCents } from '@dodo/shared';
import { emptyPoster } from '@dodo/cartazes-core';
import { Segmented } from './Segmented';

const HEADLINE_SHORT: Record<Headline, string> = { on: 'oferta', promo: 'promoção', new: 'novidade', off: 'sem título', custom: 'escrito' };

export function PosterForm(props: {
  poster: Poster | null;
  headlineDefault: Headline;
  onChange: (patch: Partial<Poster>) => void;
  nameRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const p = props.poster ?? emptyPoster();
  const localRef = useRef<HTMLInputElement>(null);
  const nameRef = props.nameRef ?? localRef;

  return (
    <div className="poster-form">
      <label className="field">
        <span>Nome do produto</span>
        <input
          ref={nameRef}
          data-testid="input-name"
          className="input-name"
          value={p.name}
          placeholder="EX.: TOMATE"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          onChange={(e) => props.onChange({ name: e.target.value })}
        />
      </label>

      <label className="field">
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

      <div className={`field ${p.unit == null ? 'needs-choice' : ''}`}>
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

      <label className="field">
        <span>
          Informação complementar <small>(opcional)</small>
        </span>
        <input
          data-testid="input-complement"
          value={p.complement ?? ''}
          placeholder="EX.: LEVE 3 PAGUE 2"
          maxLength={60}
          autoComplete="off"
          onChange={(e) => props.onChange({ complement: e.target.value.toLocaleUpperCase('pt-BR') })}
        />
      </label>

      <div className="field">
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
          <input
            className="custom-unit"
            data-testid="input-poster-headline"
            value={p.headlineCustom ?? ''}
            placeholder="Escreva o título deste produto"
            maxLength={30}
            onChange={(e) => props.onChange({ headlineCustom: e.target.value.toLocaleUpperCase('pt-BR') })}
          />
        )}
      </div>
    </div>
  );
}
