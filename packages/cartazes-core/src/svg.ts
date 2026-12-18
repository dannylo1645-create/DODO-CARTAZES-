import { FONT_FAMILIES } from './fonts';
import type { DrawOp, SheetLayout } from './layout';

export interface SvgOptions {
  /**
   * 'preview': desenha a cor física do papel e contornos dos espaços vazios.
   * 'print': somente o que será impresso (fundo transparente).
   */
  mode: 'preview' | 'print';
  /** Tamanho físico (mm) em vez de 100% — usado na impressão. */
  physicalSize?: boolean;
  /** CSS @font-face opcional para SVGs autônomos. */
  embeddedCss?: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

export function opToSvg(op: DrawOp): string {
  switch (op.kind) {
    case 'rect':
      return `<rect x="${n(op.x)}" y="${n(op.y)}" width="${n(op.w)}" height="${n(op.h)}" fill="${op.fill}"/>`;
    case 'text':
      return `<text x="${n(op.x)}" y="${n(op.y)}" font-family="${FONT_FAMILIES[op.font]}" font-size="${n(op.size)}" fill="${op.fill}">${esc(op.text)}</text>`;
    case 'line':
      return `<line x1="${n(op.x1)}" y1="${n(op.y1)}" x2="${n(op.x2)}" y2="${n(op.y2)}" stroke="${op.stroke}" stroke-width="${n(op.width)}" stroke-dasharray="${op.dash.join(' ')}"/>`;
    case 'poly':
      return `<polygon points="${op.points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}" fill="${op.fill}" stroke="${op.stroke}" stroke-width="${n(op.width)}" stroke-linejoin="round"/>`;
  }
}

export function renderSheetSvg(layout: SheetLayout, opts: SvgOptions = { mode: 'preview' }): string {
  const { width: w, height: h } = layout;
  const size = opts.physicalSize ? `width="${w}mm" height="${h}mm"` : `width="100%" height="100%"`;
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" ${size} preserveAspectRatio="xMidYMid meet" style="font-kerning:none;font-feature-settings:'kern' 0;text-rendering:geometricPrecision">`,
  );
  if (opts.embeddedCss) parts.push(`<style>${opts.embeddedCss}</style>`);
  if (opts.mode === 'preview') {
    parts.push(`<rect x="0" y="0" width="${w}" height="${h}" fill="${layout.template.paperPreview[layout.paper]}"/>`);
  }
  for (const op of layout.ops) parts.push(opToSvg(op));
  parts.push('</svg>');
  return parts.join('');
}
