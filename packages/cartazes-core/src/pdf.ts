import { jsPDF } from 'jspdf';
import type { FontData } from './fonts';
import { FONT_FAMILIES } from './fonts';
import type { SheetLayout } from './layout';
import { registerFonts } from './measure';

const MM_TO_PT = 72 / 25.4;

/**
 * Gera um PDF vetorial em A4 real (210 × 297 mm), na orientação do formato.
 * Textos são texto de verdade com as fontes embutidas (sem perda de qualidade).
 * A cor do papel NÃO é desenhada — apenas o que a impressora deve imprimir.
 */
export function createPdf(layout: SheetLayout, fonts: FontData, title = 'Cartaz Dodó'): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: layout.orientation, compress: true });
  registerFonts(doc, fonts);
  doc.setProperties({ title, creator: 'Dodó Cartazes' });
  for (const op of layout.ops) {
    if (op.kind === 'rect') {
      doc.setFillColor(op.fill);
      doc.rect(op.x, op.y, op.w, op.h, 'F');
    } else if (op.kind === 'text') {
      doc.setFont(FONT_FAMILIES[op.font], 'normal');
      doc.setFontSize(op.size * MM_TO_PT);
      doc.setTextColor(op.fill);
      doc.text(op.text, op.x, op.y, { baseline: 'alphabetic' });
    } else if (op.kind === 'poly') {
      const [x0, y0] = op.points[0];
      const deltas = op.points.slice(1).map(([x, y], i) => [x - op.points[i][0], y - op.points[i][1]]);
      doc.setFillColor(op.fill);
      doc.setDrawColor(op.stroke);
      doc.setLineWidth(op.width);
      doc.setLineJoin('round');
      doc.lines(deltas, x0, y0, [1, 1], 'FD', true);
    } else {
      doc.setDrawColor(op.stroke);
      doc.setLineWidth(op.width);
      doc.setLineDashPattern(op.dash, 0);
      doc.line(op.x1, op.y1, op.x2, op.y2);
      doc.setLineDashPattern([], 0);
    }
  }
  return doc;
}
