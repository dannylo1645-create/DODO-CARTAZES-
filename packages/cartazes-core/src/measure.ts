import { jsPDF } from 'jspdf';
import type { FontData, FontRole } from './fonts';
import { FONT_FAMILIES, FONT_FILES, toBase64 } from './fonts';
import metrics from './glyph-metrics.json';

/**
 * Medição de texto em "em" (1 = tamanho da fonte). Usa as tabelas de largura
 * das próprias fontes via jsPDF, garantindo que pré-visualização e PDF tenham
 * exatamente a mesma diagramação.
 */
export interface TextMeasurer {
  width(text: string, font: FontRole): number;
  /** Extensão vertical real dos glifos: top acima da linha de base, bottom abaixo (negativo). */
  extent(text: string, font: FontRole): { top: number; bottom: number };
}

type GlyphTable = Record<FontRole, { capHeight: number; glyphs: Record<string, [number, number]> }>;
const TABLE = metrics as unknown as GlyphTable;

export function registerFonts(doc: jsPDF, fonts: FontData) {
  for (const role of ['display', 'body'] as FontRole[]) {
    const file = FONT_FILES[role];
    doc.addFileToVFS(file, toBase64(fonts[role]));
    doc.addFont(file, FONT_FAMILIES[role], 'normal');
  }
}

export function createMeasurer(fonts: FontData): TextMeasurer {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  registerFonts(doc, fonts);
  const cache = new Map<string, number>();
  return {
    width(text, font) {
      const key = font + '\u0000' + text;
      let w = cache.get(key);
      if (w === undefined) {
        doc.setFont(FONT_FAMILIES[font], 'normal');
        w = doc.getStringUnitWidth(text);
        cache.set(key, w);
      }
      return w;
    },
    extent(text, font) {
      const t = TABLE[font];
      let top = 0;
      let bottom = 0;
      for (const ch of text) {
        if (ch === ' ') continue;
        const g = t.glyphs[ch] ?? [t.capHeight * 1.25, -0.25];
        if (g[0] > top) top = g[0];
        if (g[1] < bottom) bottom = g[1];
      }
      if (top === 0) top = t.capHeight;
      return { top, bottom };
    },
  };
}
