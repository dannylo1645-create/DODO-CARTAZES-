import type { Cents } from '@dodo/types';

/** Máximo aceito pela máscara: 99.999,99 */
export const MAX_CENTS = 9_999_999;

/**
 * Máscara monetária brasileira estilo "caixa registradora":
 * os dígitos digitados preenchem da direita para a esquerda.
 * "499" -> 499 centavos (4,99); "1299" -> 12,99; "2590" -> 25,90.
 * Retorna null quando não há dígitos.
 */
export function centsFromDigits(input: string): Cents | null {
  const digits = input.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return null;
  const value = Number(digits.slice(-7));
  return Math.min(value, MAX_CENTS);
}

/** Formata centavos como "4,99" / "1.299,90" (sem o símbolo R$). */
export function formatCents(cents: Cents): string {
  const reais = Math.floor(cents / 100);
  const cent = String(cents % 100).padStart(2, '0');
  return `${reais.toLocaleString('pt-BR')},${cent}`;
}

/** Separa centavos em partes para o cartaz: { reais: "12", cents: "99" }. */
export function splitCents(cents: Cents): { reais: string; cents: string } {
  return {
    reais: Math.floor(cents / 100).toLocaleString('pt-BR'),
    cents: String(cents % 100).padStart(2, '0'),
  };
}

/**
 * Converte texto livre para centavos ("R$ 4,99", "4.99", "4,9", "12") — útil para
 * comandos vindos de outros sistemas (ex.: assistente do Dodó Gestão).
 */
export function parsePrice(input: string | number): Cents | null {
  if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input * 100) : null;
  const clean = input.replace(/[^\d.,]/g, '');
  if (!clean) return null;
  const lastSep = Math.max(clean.lastIndexOf(','), clean.lastIndexOf('.'));
  if (lastSep === -1) return Number(clean) * 100;
  const decimals = clean.slice(lastSep + 1);
  if (decimals.length === 3 && clean.indexOf(',') === -1) {
    // "1.299" = mil duzentos e noventa e nove reais
    return Number(clean.replace(/\./g, '')) * 100;
  }
  const int = clean.slice(0, lastSep).replace(/[.,]/g, '') || '0';
  const dec = (decimals + '00').slice(0, 2);
  return Number(int) * 100 + Number(dec);
}
