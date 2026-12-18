import type { PaperColor, Poster, PosterPart, Sheet } from '@dodo/types';
import { splitCents } from '@dodo/shared';
import type { FontRole } from './fonts';
import type { Line, Orientation, Rect } from './formats';
import { getFormat, sheetSize } from './formats';
import type { TextMeasurer } from './measure';
import { isPosterEmpty, resolveHeadlineText, unitText } from './sheet';
import type { PosterTemplate } from './template';
import { PROVISIONAL_TEMPLATE } from './template';

/** Operações de desenho em milímetros — independentes de SVG, PDF ou tela. */
export type DrawOp =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string }
  | { kind: 'text'; x: number; y: number; text: string; font: FontRole; size: number; fill: string; width: number; part?: PosterPart }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string; width: number; dash: number[] }
  | { kind: 'poly'; points: [number, number][]; fill: string; stroke: string; width: number; part?: PosterPart };

export interface SlotLayout {
  index: number;
  /** Célula do formato (sem margens). */
  cell: Rect;
  /** Área impressa do cartaz (com margens descontadas). */
  area: Rect;
  empty: boolean;
  /** Caixas de cada parte do cartaz (para clicar e ajustar o tamanho na prévia). */
  parts: { part: PosterPart; x: number; y: number; w: number; h: number }[];
}

export interface SheetLayout {
  width: number;
  height: number;
  orientation: Orientation;
  paper: PaperColor;
  /** Somente o que vai para a impressora (nunca inclui a cor do papel). */
  ops: DrawOp[];
  slots: SlotLayout[];
  template: PosterTemplate;
}

const EPS = 0.01;

/** Área impressa de uma célula: margem da impressora nas bordas e afastamento nas divisões. */
export function posterArea(cell: Rect, sheetW: number, sheetH: number, t: PosterTemplate): Rect {
  const m = t.printerMarginMm;
  const g = t.gutterMm;
  const l = cell.x < EPS ? m : g;
  const tp = cell.y < EPS ? m : g;
  const r = cell.x + cell.w > sheetW - EPS ? m : g;
  const b = cell.y + cell.h > sheetH - EPS ? m : g;
  return { x: cell.x + l, y: cell.y + tp, w: cell.w - l - r, h: cell.h - tp - b };
}

export function layoutSheet(sheet: Sheet, measurer: TextMeasurer, template: PosterTemplate = PROVISIONAL_TEMPLATE): SheetLayout {
  const fmt = getFormat(sheet.format);
  const { w, h } = sheetSize(fmt.orientation);
  const ops: DrawOp[] = [];
  const slots: SlotLayout[] = fmt.slots.map((cell, index) => {
    const area = posterArea(cell, w, h, template);
    const poster = sheet.slots[index];
    const empty = isPosterEmpty(poster);
    const parts: SlotLayout['parts'] = [];
    if (!empty) {
      const bg = template.printBackground[sheet.paper];
      const mine = poster!.kind === 'free'
        ? layoutFreePoster(poster!, area, measurer, template, bg)
        : layoutPoster(poster!, resolveHeadlineText(sheet, index), area, measurer, template, bg);
      ops.push(...mine);
      if (sheet.cutLines && (sheet.cutMode ?? 'all') === 'all') ops.push(...outline(area, template));
      // caixa de cada parte = união dos textos daquela parte
      const boxes = new Map<PosterPart, { x1: number; y1: number; x2: number; y2: number }>();
      for (const op of mine) {
        if (op.kind !== 'text' || !op.part) continue;
        const e = measurer.extent(op.text, op.font);
        const b = { x1: op.x, x2: op.x + op.width, y1: op.y - e.top * op.size, y2: op.y - e.bottom * op.size };
        const cur = boxes.get(op.part);
        boxes.set(op.part, cur ? { x1: Math.min(cur.x1, b.x1), y1: Math.min(cur.y1, b.y1), x2: Math.max(cur.x2, b.x2), y2: Math.max(cur.y2, b.y2) } : b);
      }
      for (const [part, b] of boxes) parts.push({ part, x: b.x1, y: b.y1, w: b.x2 - b.x1, h: b.y2 - b.y1 });
    }
    return { index, cell, area, empty, parts };
  });

  if (sheet.cutLines) {
    for (const d of fmt.divisions) ops.push(cutLine(d, w, h, template));
  }
  return { width: w, height: h, orientation: fmt.orientation, paper: sheet.paper, ops, slots, template };
}

/**
 * Cartaz livre: cada linha com fonte, cor e peso de tamanho próprios.
 * A altura é dividida pelos pesos; cada linha cresce até caber na largura.
 * O bloco final fica centralizado no cartaz.
 */
export function layoutFreePoster(p: Poster, area: Rect, m: TextMeasurer, t: PosterTemplate, background: string | null): DrawOp[] {
  const ops: DrawOp[] = background ? [{ kind: 'rect', ...area, fill: background }] : [];
  const lines = (p.lines ?? []).map((l) => ({ ...l, text: l.text.trim() })).filter((l) => l.text);
  if (!lines.length) return ops;
  const pad = Math.min(area.w, area.h) * t.paddingRatio;
  const W = area.w - 2 * pad;
  const H = area.h - 2 * pad;
  const gap = H * 0.04;
  const totalWeight = lines.reduce((s, l) => s + l.size, 0);
  const avail = H - gap * (lines.length - 1);
  const fitted = lines.map((l) => ({ l, f: fitSingle(l.text, l.font, W * t.safety, (avail * l.size) / totalWeight * t.safety, m) }));
  const blockH = fitted.reduce((s, x) => s + blockHeight(x.f), 0) + gap * (lines.length - 1);
  let y = area.y + pad + (H - blockH) / 2;
  for (const { l, f } of fitted) {
    ops.push(...textBlock(f, l.font, area.x + pad, W, y, l.color, m));
    y += blockHeight(f) + gap;
  }
  return ops;
}

/** Limites do ajuste fino de tamanho. */
export const SCALE_MIN = 0.5;
export const SCALE_MAX = 2;
export const clampScale = (v: number | undefined) => Math.min(SCALE_MAX, Math.max(SCALE_MIN, v ?? 1));

/** Linhas de corte nas quatro laterais de um cartaz preenchido. */
function outline(a: Rect, t: PosterTemplate): DrawOp[] {
  const base = { kind: 'line' as const, stroke: t.colors.cutLine, width: 0.25, dash: [3, 2] };
  return [
    { ...base, x1: a.x, y1: a.y, x2: a.x + a.w, y2: a.y },
    { ...base, x1: a.x, y1: a.y + a.h, x2: a.x + a.w, y2: a.y + a.h },
    { ...base, x1: a.x, y1: a.y, x2: a.x, y2: a.y + a.h },
    { ...base, x1: a.x + a.w, y1: a.y, x2: a.x + a.w, y2: a.y + a.h },
  ];
}

function cutLine(d: Line, w: number, h: number, t: PosterTemplate): DrawOp {
  const m = t.printerMarginMm;
  const clampX = (x: number) => Math.min(Math.max(x, m), w - m);
  const clampY = (y: number) => Math.min(Math.max(y, m), h - m);
  return {
    kind: 'line',
    x1: clampX(d.x1), y1: clampY(d.y1), x2: clampX(d.x2), y2: clampY(d.y2),
    stroke: t.colors.cutLine, width: 0.25, dash: [3, 2],
  };
}

interface Fitted {
  size: number;
  lines: string[];
  top: number;
  bottom: number;
}

/** Maior tamanho possível de uma linha de texto dentro de uma caixa. */
function fitSingle(text: string, font: FontRole, maxW: number, maxH: number, m: TextMeasurer): Fitted {
  const { top, bottom } = m.extent(text, font);
  const uw = Math.max(m.width(text, font), 0.01);
  const size = Math.min(maxW / uw, maxH / (top - bottom));
  return { size, lines: [text], top, bottom };
}

const LINE_GAP = 0.1; // em, entre duas linhas do nome

/** Nome do produto: 1 linha ou 2 linhas (quebra mais equilibrada), o que der a maior fonte. */
function fitName(text: string, maxW: number, maxH: number, m: TextMeasurer, maxH2 = maxH): Fitted {
  // Quebra manual: o usuário escolheu onde cada linha começa.
  if (text.includes('\n')) {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 1) return fitSingle(lines[0], 'display', maxW, maxH, m);
    const { top, bottom } = m.extent(lines.join(''), 'display');
    const lineH = top - bottom;
    const widest = Math.max(...lines.map((l) => m.width(l, 'display')), 0.01);
    const n = lines.length;
    const size = Math.min(maxW / widest, maxH2 / (n * lineH + (n - 1) * LINE_GAP));
    return { size, lines, top, bottom };
  }
  let best = fitSingle(text, 'display', maxW, maxH, m);
  let bestWidest = Infinity;
  const words = text.split(' ').filter(Boolean);
  if (words.length < 2) return best;
  const { top, bottom } = m.extent(text, 'display');
  const lineH = top - bottom;
  for (let k = 1; k < words.length; k++) {
    const lines = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
    const widest = Math.max(...lines.map((l) => m.width(l, 'display')));
    const size = Math.min(maxW / widest, maxH2 / (2 * lineH + LINE_GAP));
    if (best.lines.length === 1) {
      // 2 linhas só quando ganham destaque de verdade (≥ 12% maior).
      if (size > best.size * 1.12) { best = { size, lines, top, bottom }; bestWidest = widest; }
    } else if (size > best.size + 1e-6 || (size > best.size - 1e-6 && widest < bestWidest)) {
      // mesmo tamanho: prefere a quebra mais equilibrada
      best = { size, lines, top, bottom };
      bestWidest = widest;
    }
  }
  return best;
}

function blockHeight(f: Fitted) {
  const lh = (f.top - f.bottom) * f.size;
  return f.lines.length * lh + (f.lines.length - 1) * LINE_GAP * f.size;
}

/** Gera as operações de texto centralizadas horizontalmente a partir de "y" (topo do bloco). */
function textBlock(f: Fitted, font: FontRole, x: number, w: number, y: number, fill: string, m: TextMeasurer, part?: PosterPart): DrawOp[] {
  const lh = (f.top - f.bottom) * f.size;
  return f.lines.map((line, i) => {
    const width = m.width(line, font) * f.size;
    return {
      kind: 'text' as const,
      x: x + (w - width) / 2,
      y: y + i * (lh + LINE_GAP * f.size) + f.top * f.size,
      text: line,
      font,
      size: f.size,
      fill,
      width,
      part,
    };
  });
}

/** Diagramação de um cartaz dentro da área impressa. */
export function layoutPoster(
  p: Poster, headline: string | null, area: Rect, m: TextMeasurer, t: PosterTemplate,
  background: string | null = t.printYellow,
): DrawOp[] {
  // Preço maior = título e nome mais baixos (o restante do espaço vai para o preço).
  // Ajuste fino (+/−) por parte. Preço maior que o padrão tira espaço das outras partes.
  const userPrice = clampScale(p.scale?.price);
  const k = (p.price != null ? t.priceSizeFactor[p.priceSize ?? 'large'] : 1) / Math.max(1, userPrice);
  const priceShrink = Math.min(1, userPrice);
  const sc = (part: PosterPart) => clampScale(p.scale?.[part]);
  const offer = headline !== null;
  const ops: DrawOp[] = background ? [{ kind: 'rect', ...area, fill: background }] : [];
  const pad = Math.min(area.w, area.h) * t.paddingRatio;
  const x = area.x + pad;
  const W = area.w - 2 * pad;
  const H = area.h - 2 * pad;
  const gap = H * t.layout.gap * k;
  const S = t.safety;
  let cursor = area.y + pad;
  let bottom = area.y + area.h - pad;

  // Título (OFERTA / PROMOÇÃO / NOVIDADE). Sem título o espaço é redistribuído.
  if (headline) {
    const f = fitSingle(headline, 'display', W * S, H * t.layout.offerHeight * k * sc('headline') * S, m);
    ops.push(...textBlock(f, 'display', x, W, cursor, t.colors.offer, m, 'headline'));
    cursor += blockHeight(f) + gap;
  }

  // Informação complementar no rodapé.
  const complement = (p.complement ?? '').trim().toLocaleUpperCase('pt-BR');
  if (complement) {
    const f = fitSingle(complement, 'body', W * S, H * t.layout.complementHeight * sc('complement') * S, m);
    const bh = blockHeight(f);
    ops.push(...textBlock(f, 'body', x, W, bottom - bh, t.colors.complement, m, 'complement'));
    bottom -= bh + gap;
  }

  const hasPrice = p.price != null;
  const name = p.name.trim();

  // Nome do produto (até 2 linhas, tamanho automático).
  // Nome + preço formam um bloco centralizado verticalmente no espaço restante.
  const content: DrawOp[] = [];
  if (name) {
    const avail = bottom - cursor;
    const maxH = hasPrice ? H * k * sc('name') * (offer ? t.layout.nameMaxWithOffer : t.layout.nameMaxWithoutOffer) : avail;
    const maxH2 = hasPrice ? maxH * (1 + (t.layout.twoLineBoost - 1) * k) : avail;
    const f = fitName(name, W * S, Math.min(maxH, avail) * S, m, Math.min(maxH2, avail) * S);
    content.push(...textBlock(f, 'display', x, W, cursor, t.colors.name, m, 'name'));
    cursor += blockHeight(f) + (hasPrice ? gap : 0);
  }
  if (hasPrice) {
    const burst = p.burst && p.burst !== 'off' ? t.burst[p.burst] : null;
    if (burst) {
      // Preço menor, dentro de uma explosão que ocupa o espaço do preço.
      const boxH = bottom - cursor;
      const price = layoutPrice(p, { x: x + (W * (1 - BURST_INNER)) / 2, y: 0, w: W * BURST_INNER, h: boxH * BURST_INNER }, m, t, priceShrink, burst);
      const texts = price.ops.filter((o): o is Extract<DrawOp, { kind: 'text' }> => o.kind === 'text');
      if (texts.length) {
        const bx1 = Math.min(...texts.map((o) => o.x));
        const bx2 = Math.max(...texts.map((o) => o.x + o.width));
        const rx = Math.min(W / 2, (bx2 - bx1) / 2 / BURST_INNER);
        const ry = Math.min(boxH / 2, price.height / 2 / BURST_INNER);
        const cx = x + W / 2;
        const cy = cursor + ry;
        const dx = cx - (bx1 + bx2) / 2;
        const dyp = cy - price.height / 2;
        for (const o of texts) { o.x += dx; o.y += dyp; }
        content.push(burstShape(cx, cy, rx, ry, burst.fill, burst.stroke, Math.min(rx, ry) * 0.04), ...texts);
        cursor += 2 * ry;
      }
    } else {
      const price = layoutPrice(p, { x, y: cursor, w: W, h: bottom - cursor }, m, t, priceShrink);
      content.push(...price.ops);
      cursor += price.height;
    }
  }
  const slack = Math.max(0, bottom - cursor);
  const dy = slack / 2;
  for (const op of content) {
    if (op.kind === 'text') op.y += dy;
    else if (op.kind === 'poly') op.points = op.points.map(([px, py]) => [px, py + dy]);
  }
  ops.push(...content);
  return ops;
}

/** Fração da explosão ocupada pelo preço (o resto são as pontas). */
const BURST_INNER = 0.56;
const BURST_SPIKES = 18;

/** Explosão de oferta: estrela com pontas levemente irregulares, em volta de uma elipse. */
function burstShape(cx: number, cy: number, rx: number, ry: number, fill: string, stroke: string, width: number): DrawOp {
  const points: [number, number][] = [];
  const n = BURST_SPIKES * 2;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
    // pontas alternam comprimento (1 e 0.92); vales em 0.84 — o preço cabe na elipse interna
    const r = i % 2 === 0 ? (i % 4 === 0 ? 1 : 0.92) : 0.84;
    points.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  return { kind: 'poly', points, fill, stroke, width, part: 'price' };
}

/** Preço: R$ pequeno, inteiros grandes, centavos menores e unidade abaixo dos centavos. */
function layoutPrice(
  p: Poster, box: Rect, m: TextMeasurer, t: PosterTemplate, shrink = 1,
  colors: { price: string; unit: string } = t.colors,
): { ops: DrawOp[]; height: number } {
  if (box.h <= 0 || box.w <= 0) return { ops: [], height: 0 };
  const pr = t.price;
  const { reais, cents } = splitCents(p.price!);
  const centsTxt = ',' + cents;
  const unit = unitText(p);

  const eInt = m.extent(reais, 'display');
  const eCents = m.extent(centsTxt, 'display');
  const eCur = m.extent('R$', 'display');
  const eUnit = unit ? m.extent(unit, 'body') : { top: 0, bottom: 0 };

  const wCur = m.width('R$', 'display') * pr.currencyScale;
  const wInt = m.width(reais, 'display');
  const wCents = m.width(centsTxt, 'display') * pr.centsScale;
  const wUnit = unit ? m.width(unit, 'body') * pr.unitScale : 0;
  const wRight = Math.max(wCents, wUnit);
  const totalW = wCur + pr.gapAfterCurrency + wInt + pr.gapAfterInt + wRight; // em unidades de "s"

  // Altura: números inteiros (sem descendentes) vs coluna da direita.
  const intH = eInt.top - eInt.bottom;
  const centsTop = eCents.top * pr.centsScale;
  const centsBottom = -eCents.bottom * pr.centsScale; // vírgula desce abaixo da linha de base
  const rightH = unit
    ? centsTop + centsBottom + pr.gapCentsUnit + (eUnit.top - eUnit.bottom) * pr.unitScale
    : centsTop + centsBottom;
  const totalH = Math.max(intH, rightH);

  const s = Math.min((box.w * t.safety) / totalW, (box.h * t.safety) / totalH) * shrink;
  const groupW = totalW * s;
  const groupH = totalH * s;
  const left = box.x + (box.w - groupW) / 2;
  const top = box.y;
  const intBase = top + eInt.top * s;

  const ops: DrawOp[] = [];
  const text = (txt: string, font: FontRole, xx: number, yy: number, size: number, fill: string) =>
    ops.push({ kind: 'text', x: xx, y: yy, text: txt, font, size, fill, width: m.width(txt, font) * size, part: 'price' });

  // R$ alinhado ao topo dos números
  text('R$', 'display', left, top + eCur.top * pr.currencyScale * s, pr.currencyScale * s, colors.price);
  const xInt = left + (wCur + pr.gapAfterCurrency) * s;
  text(reais, 'display', xInt, intBase, s, colors.price);
  const xRight = xInt + (wInt + pr.gapAfterInt) * s;
  const centsBase = top + centsTop * s;
  text(centsTxt, 'display', xRight + (wRight - wCents) * s / 2, centsBase, pr.centsScale * s, colors.price);
  if (unit) {
    const unitBase = centsBase + (centsBottom + pr.gapCentsUnit + eUnit.top * pr.unitScale) * s;
    text(unit, 'body', xRight + (wRight - wUnit) * s / 2, unitBase, pr.unitScale * s, colors.unit);
  }
  return { ops, height: groupH };
}
