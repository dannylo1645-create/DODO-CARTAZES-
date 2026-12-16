import { useRef } from 'react';
import type { Headline, OfferMode, Poster, PriceSize, UnitCode } from '@dodo/types';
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
  nameRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const p = props.poster ?? emptyPoster();
  const localRef = useRef<HTMLInputElement>(null);
  const nameRef = props.nameRef ?? localRef;

  return (
    <div className="poster-form">
      <div className="field">
        <span>Nome do produto</span>
        <SmartInput
          inputRef={nameRef}
          testId="input-name"
          className="input-name"
          value={p.name}
          placeholder="EX.: TOMATE"
          upper
          onChange={(name) => props.onChange({ name })}
        />
      </div>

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

      <div className="field">
        <span>Tamanho do preço</span>
        <Segmented<PriceSize>
          label="Tamanho do preço"
          size="sm"
          className="price-size"
          value={p.priceSize ?? 'large'}
          onChange={(priceSize) => props.onChange({ priceSize })}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'large', label: 'Grande' },
            { value: 'huge', label: 'Gigante' },
          ]}
        />
      </div>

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

      <div className="field">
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
