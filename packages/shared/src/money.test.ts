import { describe, expect, it } from 'vitest';
import { centsFromDigits, formatCents, parsePrice, splitCents } from './money';

describe('máscara monetária', () => {
  it('preenche da direita para a esquerda', () => {
    expect(centsFromDigits('499')).toBe(499);
    expect(formatCents(centsFromDigits('499')!)).toBe('4,99');
    expect(formatCents(centsFromDigits('1299')!)).toBe('12,99');
    expect(formatCents(centsFromDigits('2590')!)).toBe('25,90');
    expect(formatCents(centsFromDigits('5')!)).toBe('0,05');
    expect(formatCents(centsFromDigits('R$ 12,99')!)).toBe('12,99');
    expect(formatCents(centsFromDigits('129900')!)).toBe('1.299,00');
  });
  it('vazio vira null', () => {
    expect(centsFromDigits('')).toBeNull();
    expect(centsFromDigits('abc')).toBeNull();
  });
  it('separa reais e centavos', () => {
    expect(splitCents(1299)).toEqual({ reais: '12', cents: '99' });
    expect(splitCents(5)).toEqual({ reais: '0', cents: '05' });
  });
  it('interpreta preço em texto livre', () => {
    expect(parsePrice('R$ 4,99')).toBe(499);
    expect(parsePrice('4.99')).toBe(499);
    expect(parsePrice('12')).toBe(1200);
    expect(parsePrice('4,9')).toBe(490);
    expect(parsePrice('1.299,90')).toBe(129990);
    expect(parsePrice(5.99)).toBe(599);
  });
});
