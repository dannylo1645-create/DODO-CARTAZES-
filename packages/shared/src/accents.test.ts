import { describe, expect, it } from 'vitest';
import { accentSuggestions, applyAccentFix } from './accents';

describe('corretor de acentos', () => {
  it('sugere acentos em maiúsculas', () => {
    expect(accentSuggestions('MACA GALA')).toEqual([{ from: 'MACA', to: 'MAÇÃ' }]);
    expect(applyAccentFix('FEIJAO E ACUCAR NAO PERCA')).toBe('FEIJÃO E AÇÚCAR NÃO PERCA');
  });
  it('mantém maiúsculas/minúsculas', () => {
    expect(applyAccentFix('Promocao so hoje')).toBe('Promoção só hoje');
  });
  it('não mexe no que já está certo nem em partes de palavras', () => {
    expect(accentSuggestions('MAÇÃ TOMATE')).toEqual([]);
    expect(applyAccentFix('MACARRAO')).toBe('MACARRÃO');
    expect(applyAccentFix('MACA MACARRAO')).toBe('MAÇÃ MACARRÃO');
  });
});
