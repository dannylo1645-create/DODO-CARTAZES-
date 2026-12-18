import { describe, expect, it } from 'vitest';
import type { FormatId, Poster, UnitCode } from '@dodo/types';
import { FORMATS, normalizeName, breakNameAt, joinNameLines, applyHeadlineToAll, resetScale, scalePart, buildSheet, emptyFreePoster, clearSlot, createMeasurer, createPosterEngine, createSheet, duplicateSlot, layoutSheet, matchesSearch, repeatInAll, setFormat, swapSlots, toSavedSheet, updatePoster } from './index';
import type { DrawOp } from './layout';
import { loadFontsFromDisk } from './test-helpers';

const fonts = loadFontsFromDisk();
const measurer = createMeasurer(fonts);
const engine = createPosterEngine(fonts);

const NAMES = [
  'OVO', 'TOMATE', 'CEBOLA', 'BATATA INGLESA', 'CENOURA',
  'PEITO DE FRANGO CONGELADO', 'AÇÚCAR CRISTAL', 'FILÉ DE TILÁPIA', 'QUEIJO MUÇARELA FATIADO',
  'REFRIGERANTE GUARANÁ ANTARCTICA 2 LITROS', 'PALETA SUÍNA', 'MAÇÃ GALA', 'LINGUIÇA TOSCANA',
  'DESINFETANTEPERFUMADOLAVANDAEXTRAGRANDE',
];
const PRICES = [5, 99, 499, 1299, 2590, 12990, 999999];
const UNITS: UnitCode[] = ['KG', 'UN', 'BANDEJA', 'SEM_UNIDADE', 'OUTRA'];

type TextOp = Extract<DrawOp, { kind: 'text' }>;
function bbox(op: TextOp) {
  const e = measurer.extent(op.text, op.font);
  return { x1: op.x, x2: op.x + op.width, y1: op.y - e.top * op.size, y2: op.y - e.bottom * op.size };
}

describe('formatos', () => {
  it('folhas com dimensões reais de A4', () => {
    for (const f of Object.values(FORMATS)) {
      const sheet = createSheet({ format: f.id });
      const l = layoutSheet(sheet, measurer);
      expect([l.width, l.height].sort()).toEqual([210, 297]);
      expect(l.orientation === 'landscape' ? l.width : l.height).toBe(297);
    }
  });
  it('quatro partes = 148,5 × 105 mm em paisagem', () => {
    for (const s of FORMATS.quarters.slots) {
      expect(s.w).toBeCloseTo(148.5);
      expect(s.h).toBeCloseTo(105);
    }
    expect(FORMATS.quarters.orientation).toBe('landscape');
  });
});

describe('diagramação', () => {
  const cases: { format: FormatId; offer: boolean; poster: Partial<Poster> }[] = [];
  for (const format of Object.keys(FORMATS) as FormatId[])
    for (const offer of [true, false])
      NAMES.forEach((name, i) =>
        cases.push({
          format, offer,
          poster: {
            name, price: PRICES[i % PRICES.length], unit: UNITS[i % UNITS.length],
            priceSize: (['normal', 'large', 'huge'] as const)[i % 3],
            customUnit: 'DÚZIA', complement: i % 3 === 0 ? 'LEVE 3 PAGUE 2 — VÁLIDO ATÉ DOMINGO' : undefined,
          },
        }),
      );

  it.each(cases)('$format oferta=$offer "$poster.name" cabe no cartaz sem sobreposição', ({ format, offer, poster }) => {
    const count = FORMATS[format].slots.length;
    const sheet = createSheet({ format, offerDefault: offer, slots: Array(count).fill(poster) });
    const l = layoutSheet(sheet, measurer);
    const texts = l.ops.filter((o): o is TextOp => o.kind === 'text');
    expect(texts.length).toBeGreaterThan(0);
    for (const slot of l.slots) {
      const c = slot.cell;
      const mine = texts.filter((t) => t.x >= c.x && t.x <= c.x + c.w && t.y >= c.y && t.y <= c.y + c.h);
      const inSlot = mine.filter((t) => {
        const b = bbox(t);
        return b.x1 >= slot.area.x - 0.01 && b.y1 >= slot.area.y - 0.01 && b.y2 <= slot.area.y + slot.area.h + 0.01 && b.x2 <= slot.area.x + slot.area.w + 0.01;
      });
      // todo texto que começa no cartaz precisa estar inteiramente dentro dele
      expect(inSlot.length).toBe(mine.length);
      // nenhum texto se sobrepõe a outro
      for (let i = 0; i < mine.length; i++)
        for (let j = i + 1; j < mine.length; j++) {
          const a = bbox(mine[i]), b = bbox(mine[j]);
          const overlap = a.x1 < b.x2 - 0.05 && b.x1 < a.x2 - 0.05 && a.y1 < b.y2 - 0.05 && b.y1 < a.y2 - 0.05;
          expect(overlap, `${mine[i].text} x ${mine[j].text}`).toBe(false);
        }
      expect(mine.some((t) => t.text === 'OFERTA')).toBe(offer);
    }
    // margens da impressora respeitadas
    for (const op of l.ops) {
      if (op.kind === 'rect') {
        expect(op.x).toBeGreaterThanOrEqual(5 - 1e-6);
        expect(op.y).toBeGreaterThanOrEqual(5 - 1e-6);
        expect(op.x + op.w).toBeLessThanOrEqual(l.width - 5 + 1e-6);
        expect(op.y + op.h).toBeLessThanOrEqual(l.height - 5 + 1e-6);
      }
    }
  });

  it('sem oferta aumenta nome e preço', () => {
    const p = { name: 'TOMATE', price: 499 };
    const biggest = (offer: boolean, txt: string) =>
      Math.max(...layoutSheet(createSheet({ format: 'quarters', offerDefault: offer, slots: [p] }), measurer).ops
        .filter((o): o is TextOp => o.kind === 'text' && o.text === txt).map((o) => o.size));
    expect(biggest(false, 'TOMATE')).toBeGreaterThan(biggest(true, 'TOMATE'));
    expect(biggest(false, '4')).toBeGreaterThan(biggest(true, '4'));
  });

  it('tamanho do preço: normal < grande < gigante', () => {
    const size = (priceSize: 'normal' | 'large' | 'huge') =>
      layoutSheet(createSheet({ format: 'quarters', slots: [{ name: 'BISCOITO AMANTEIGADO CORAÇÃO', price: 499, unit: 'PCT', priceSize }] }), measurer)
        .ops.find((o): o is TextOp => o.kind === 'text' && o.text === '4')!.size;
    expect(size('large')).toBeGreaterThan(size('normal'));
    expect(size('huge')).toBeGreaterThan(size('large'));
  });
  it('+ e − por parte (nome, título, preço) sem sair do cartaz', () => {
    const base = createSheet({ format: 'quarters', slots: [{ name: 'TOMATE', price: 499, unit: 'KG', complement: 'LEVE 3' }] });
    const size = (s: typeof base, txt: string) => layoutSheet(s, measurer).ops.find((o): o is TextOp => o.kind === 'text' && o.text === txt)!.size;
    const parts = layoutSheet(base, measurer).slots[0].parts.map((p) => p.part).sort();
    expect(parts).toEqual(['complement', 'headline', 'name', 'price']);
    let s = scalePart(scalePart(base, 0, 'name', 0.1), 0, 'name', 0.1);
    expect(s.slots[0]!.scale?.name).toBe(1.2);
    expect(size(s, 'TOMATE')).toBeGreaterThan(size(base, 'TOMATE'));
    s = scalePart(base, 0, 'headline', -0.3);
    expect(size(s, 'OFERTA')).toBeLessThan(size(base, 'OFERTA'));
    s = scalePart(base, 0, 'price', 0.5);
    expect(size(s, '4')).toBeGreaterThan(size(base, '4'));
    s = scalePart(base, 0, 'price', -0.3);
    expect(size(s, '4')).toBeLessThan(size(base, '4'));
    expect(resetScale(s, 0).slots[0]!.scale).toBeUndefined();
    // extremos continuam dentro do cartaz
    for (const part of ['headline', 'name', 'price', 'complement'] as const)
      for (const d of [1, -1]) {
        const l = layoutSheet(scalePart(base, 0, part, d), measurer);
        const a = l.slots[0].area;
        for (const b of l.slots[0].parts) {
          expect(b.x).toBeGreaterThanOrEqual(a.x - 0.01);
          expect(b.y).toBeGreaterThanOrEqual(a.y - 0.01);
          expect(b.x + b.w).toBeLessThanOrEqual(a.x + a.w + 0.01);
          expect(b.y + b.h).toBeLessThanOrEqual(a.y + a.h + 0.01);
        }
      }
  });
  it('quebra de linha manual no nome', () => {
    const s = createSheet({ format: 'quarters', slots: [{ name: 'biscoito  amanteigado\ncoração', price: 499, unit: 'PCT' }] });
    expect(s.slots[0]!.name).toBe('BISCOITO AMANTEIGADO\nCORAÇÃO');
    const texts = layoutSheet(s, measurer).ops.filter((o): o is TextOp => o.kind === 'text' && o.part === 'name').map((o) => o.text);
    expect(texts).toEqual(['BISCOITO AMANTEIGADO', 'CORAÇÃO']);
    expect(toSavedSheet(s).searchText).toBe('BISCOITO AMANTEIGADO CORAÇÃO');
    expect(normalizeName('A\nB\nC\nD')).toBe('A\nB\nC D');
    const l = layoutSheet(createSheet({ format: 'quarters', slots: [{ name: 'A\nB\nC', price: 1 }] }), measurer);
    const a = l.slots[0].area;
    for (const b of l.slots[0].parts) expect(b.y + b.h).toBeLessThanOrEqual(a.y + a.h + 0.01);
  });
  it('botão de quebra de linha no cursor', () => {
    const n = 'BISCOITO AMANTEIGADO CORAÇÃO';
    expect(breakNameAt(n, 20).name).toBe('BISCOITO AMANTEIGADO\nCORAÇÃO'); // cursor logo após AMANTEIGADO
    expect(breakNameAt(n, 21).name).toBe('BISCOITO AMANTEIGADO\nCORAÇÃO');
    expect(breakNameAt(n, 14).name).toBe('BISCOITO AMANTEIGADO\nCORAÇÃO'); // meio da palavra
    expect(breakNameAt(n, null).name).toBe('BISCOITO AMANTEIGADO\nCORAÇÃO'); // sem cursor: última palavra
    expect(breakNameAt(n, 9)).toEqual({ name: 'BISCOITO\nAMANTEIGADO CORAÇÃO', cursor: 9 });
    expect(breakNameAt('TOMATE', 3).name).toBe('TOMATE');
    expect(joinNameLines('BISCOITO\nAMANTEIGADO CORAÇÃO')).toBe(n);
  });
  it('nomes longos quebram em duas linhas', () => {
    const l = layoutSheet(createSheet({ format: 'full-portrait', slots: [{ name: 'QUEIJO MUÇARELA FATIADO', price: 3990 }] }), measurer);
    const nameLines = l.ops.filter((o): o is TextOp => o.kind === 'text' && /[A-Z]{3}/.test(o.text) && o.text !== 'OFERTA');
    expect(nameLines.length).toBe(2);
  });

  it('centavos menores que inteiros e R$ reduzido', () => {
    const l = layoutSheet(createSheet({ slots: [{ name: 'CEBOLA', price: 599 }] }), measurer);
    const t = (s: string) => l.ops.find((o): o is TextOp => o.kind === 'text' && o.text === s)!;
    expect(t(',99').size).toBeLessThan(t('5').size);
    expect(t('R$').size).toBeLessThan(t(',99').size);
  });

  it('espaços vazios não recebem tinta', () => {
    const sheet = createSheet({ format: 'quarters', paper: 'yellow', cutLines: false, slots: [{ name: 'TOMATE', price: 499 }] });
    const l = layoutSheet(sheet, measurer);
    expect(l.ops.filter((o) => o.kind === 'rect').length).toBe(1);
    expect(l.slots.filter((s) => s.empty).length).toBe(3);
    expect(layoutSheet(createSheet({ format: 'half-top', cutLines: false }), measurer).ops.length).toBe(0);
  });

  it('linhas de corte podem ser desativadas', () => {
    const on = layoutSheet(createSheet({ format: 'quarters', cutLines: true }), measurer);
    const off = layoutSheet(createSheet({ format: 'quarters', cutLines: false }), measurer);
    expect(on.ops.filter((o) => o.kind === 'line').length).toBe(2);
    const filled = layoutSheet(createSheet({ format: 'quarters', cutLines: true, slots: [{ name: 'A', price: 1 }] }), measurer);
    expect(filled.ops.filter((o) => o.kind === 'line').length).toBe(2 + 4); // divisões + laterais do cartaz
    expect(off.ops.filter((o) => o.kind === 'line').length).toBe(0);
  });

  it('explosão do preço: estrela colorida atrás do preço, dentro do cartaz', () => {
    for (const format of ['full-landscape', 'full-portrait', 'half-side-by-side', 'quarters', 'quarters-portrait'] as const)
      for (const burst of ['yellow', 'red'] as const) {
        const sheet = createSheet({ format, slots: [{ name: 'BISCOITO AMANTEIGADO CORAÇÃO', price: 1299, unit: 'PCT', complement: 'LEVE 3', burst }] });
        const l = layoutSheet(sheet, measurer);
        const poly = l.ops.find((o) => o.kind === 'poly');
        expect(poly && poly.kind === 'poly').toBeTruthy();
        if (poly?.kind !== 'poly') continue;
        expect(poly.fill).toBe(burst === 'yellow' ? '#FFE100' : '#D7101B');
        const a = l.slots[0].area;
        for (const [x, y] of poly.points) {
          expect(x).toBeGreaterThanOrEqual(a.x - 0.01); expect(x).toBeLessThanOrEqual(a.x + a.w + 0.01);
          expect(y).toBeGreaterThanOrEqual(a.y - 0.01); expect(y).toBeLessThanOrEqual(a.y + a.h + 0.01);
        }
        // explosão desenhada antes (atrás) do preço, e não cobre o nome
        const idx = l.ops.indexOf(poly);
        const priceOps = l.ops.filter((o): o is TextOp => o.kind === 'text' && o.part === 'price');
        expect(priceOps.every((o) => l.ops.indexOf(o) > idx)).toBe(true);
        if (burst === 'red') expect(priceOps.find((o) => o.text === '12')!.fill).toBe('#FFFFFF');
        const name = l.slots[0].parts.find((b) => b.part === 'name')!;
        const top = Math.min(...poly.points.map(([, y]) => y));
        expect(top).toBeGreaterThanOrEqual(name.y + name.h - 0.5);
        // o preço fica dentro da elipse interna da estrela
        const cx = (Math.min(...poly.points.map(([x]) => x)) + Math.max(...poly.points.map(([x]) => x))) / 2;
        const cy = (top + Math.max(...poly.points.map(([, y]) => y))) / 2;
        const rx = (Math.max(...poly.points.map(([x]) => x)) - cx), ry = Math.max(...poly.points.map(([, y]) => y)) - cy;
        const pb = l.slots[0].parts.find((b) => b.part === 'price')!;
        for (const [px, py] of [[pb.x, pb.y], [pb.x + pb.w, pb.y], [pb.x, pb.y + pb.h], [pb.x + pb.w, pb.y + pb.h]])
          expect(((px - cx) / (rx * 0.84)) ** 2 + ((py - cy) / (ry * 0.84)) ** 2).toBeLessThanOrEqual(1.05);
      }
    const pdf = engine.pdfBytes(createSheet({ format: 'quarters', slots: [{ name: 'X', price: 100, burst: 'yellow' }] }));
    expect(pdf.byteLength).toBeGreaterThan(1000);
    expect(engine.svg(createSheet({ slots: [{ name: 'X', price: 100, burst: 'red' }] }))).toContain('<polygon');
  });

  it('meia folha superior imprime só a metade de cima', () => {
    const l = layoutSheet(createSheet({ format: 'half-top', slots: [{ name: 'OVO', price: 1599 }] }), measurer);
    for (const op of l.ops) if (op.kind !== 'line' && op.kind !== 'poly') expect(op.y).toBeLessThan(148.5);
  });

  it('papel branco imprime cartaz sem fundo; papel amarelo imprime o amarelo', () => {
    const rects = (paper: 'white' | 'yellow') =>
      layoutSheet(createSheet({ paper, slots: [{ name: 'X', price: 1 }] }), measurer).ops.filter((o) => o.kind === 'rect').length;
    expect(rects('white')).toBe(0);
    expect(rects('yellow')).toBe(1);
  });
  it('cor do papel não é desenhada na impressão', () => {
    const a = layoutSheet(createSheet({ paper: 'white', slots: [{ name: 'X', price: 1 }] }), measurer);
    const b = layoutSheet(createSheet({ paper: 'yellow', slots: [{ name: 'X', price: 1 }] }), measurer);
    expect(a.ops.filter((o) => o.kind !== 'rect')).toEqual(b.ops.filter((o) => o.kind !== 'rect'));
    expect(engine.svg(createSheet({ paper: 'yellow' }), { mode: 'print' })).not.toContain(a.template.paperPreview.yellow);
    expect(engine.svg(createSheet({ paper: 'yellow' }), { mode: 'preview' })).toContain(a.template.paperPreview.yellow);
  });
});

describe('operações da folha', () => {
  const base = createSheet({ format: 'quarters', slots: [{ name: 'tomate', price: 499 }, { name: 'cebola', price: 599 }] });
  it('nome em maiúsculas', () => expect(base.slots[0]!.name).toBe('TOMATE'));
  it('duplicar vai para o próximo vazio', () => {
    const { sheet, target } = duplicateSlot(base, 0);
    expect(target).toBe(2);
    expect(sheet.slots[2]!.name).toBe('TOMATE');
  });
  it('trocar posição', () => {
    const s = swapSlots(base, 0, 3);
    expect(s.slots[3]!.name).toBe('TOMATE');
    expect(s.slots[0]).toBeNull();
  });
  it('limpar e repetir em todos', () => {
    expect(clearSlot(base, 0).slots[0]).toBeNull();
    expect(repeatInAll(base, 1).slots.map((s) => s!.name)).toEqual(['CEBOLA', 'CEBOLA', 'CEBOLA', 'CEBOLA']);
  });
  it('oferta individual sobrepõe o padrão', () => {
    const s = updatePoster(base, 1, { offer: 'off' });
    const l = layoutSheet(s, measurer);
    const offers = l.ops.filter((o) => o.kind === 'text' && o.text === 'OFERTA');
    expect(offers.length).toBe(1);
  });
  it('títulos OFERTA, PROMOÇÃO, NOVIDADE e sem título por cartaz', () => {
    let s = createSheet({ format: 'quarters', headline: 'promo', slots: Array(4).fill({ name: 'X', price: 100 }) });
    s = updatePoster(s, 1, { offer: 'new' });
    s = updatePoster(s, 2, { offer: 'off' });
    s = updatePoster(s, 3, { offer: 'on' });
    const titles = layoutSheet(s, measurer).ops
      .filter((o): o is TextOp => o.kind === 'text' && ['OFERTA', 'PROMOÇÃO', 'NOVIDADE'].includes(o.text))
      .map((o) => o.text);
    expect(titles).toEqual(['PROMOÇÃO', 'NOVIDADE', 'OFERTA']);
  });
  it('título escrito à mão (geral e por produto)', () => {
    let s = createSheet({ format: 'half-side-by-side', slots: [{ name: 'A', price: 100 }, { name: 'B', price: 200 }] });
    s = applyHeadlineToAll(s, 'custom', 'só hoje');
    s = updatePoster(s, 1, { offer: 'custom', headlineCustom: 'QUEIMA' });
    const texts = layoutSheet(s, measurer).ops.filter((o): o is TextOp => o.kind === 'text').map((o) => o.text);
    expect(texts).toContain('SÓ HOJE');
    expect(texts).toContain('QUEIMA');
  });
  it('unidade não vem escolhida automaticamente', () => {
    const p = createSheet({ slots: [{ name: 'A', price: 100 }] }).slots[0]!;
    expect(p.unit).toBeNull();
    const texts = layoutSheet(createSheet({ slots: [{ name: 'A', price: 100 }] }), measurer).ops.filter((o): o is TextOp => o.kind === 'text').map((o) => o.text);
    expect(texts).not.toContain('KG');
  });
  it.each(Object.keys(FORMATS) as FormatId[])('cartaz livre cabe em %s', (format) => {
    const free = { ...emptyFreePoster(), lines: [
      { text: 'Hoje tem', font: 'marker' as const, color: '#0B3570', size: 1 as const },
      { text: 'FEIRA DO HORTIFRÚTI', font: 'display' as const, color: '#D7101B', size: 3 as const },
      { text: 'Frutas e verduras fresquinhas', font: 'body' as const, color: '#111111', size: 2 as const },
    ] };
    const sheet = createSheet({ format, paper: 'yellow', slots: Array(FORMATS[format].slots.length).fill(free) });
    const l = layoutSheet(sheet, measurer);
    for (const slot of l.slots) {
      const c = slot.cell;
      const mine = l.ops.filter((o): o is TextOp => o.kind === 'text' && o.x >= c.x && o.x <= c.x + c.w && o.y >= c.y && o.y <= c.y + c.h);
      expect(mine.length).toBe(3);
      for (const t of mine) {
        const b = bbox(t);
        expect(b.x1).toBeGreaterThanOrEqual(slot.area.x - 0.01);
        expect(b.x2).toBeLessThanOrEqual(slot.area.x + slot.area.w + 0.01);
        expect(b.y1).toBeGreaterThanOrEqual(slot.area.y - 0.01);
        expect(b.y2).toBeLessThanOrEqual(slot.area.y + slot.area.h + 0.01);
      }
    }
    const pdf = new TextDecoder('latin1').decode(engine.pdfBytes(sheet));
    expect(pdf.startsWith('%PDF-')).toBe(true);
  });
  it('trocar de formato preserva cartazes', () => {
    const s = setFormat(base, 'half-side-by-side');
    expect(s.slots.map((p) => p?.name)).toEqual(['TOMATE', 'CEBOLA']);
    expect(setFormat(s, 'quarters').slots.length).toBe(4);
  });
  it('busca sem acentos', () => {
    const saved = toSavedSheet(createSheet({ slots: [{ name: 'Maçã gala', price: 899 }] }));
    expect(matchesSearch(saved, 'maca')).toBe(true);
    expect(matchesSearch(saved, 'banana')).toBe(false);
  });
});

describe('comandos (preparação para o assistente)', () => {
  it('monta folha de quatro ofertas', () => {
    const s = buildSheet({
      products: [
        { name: 'tomate', price: '4,99' },
        { name: 'cebola', price: 'R$ 5,99' },
        { name: 'batata', price: 6.49 },
        { name: 'cenoura', price: '3,99' },
      ],
    });
    expect(s.format).toBe('quarters');
    expect(s.slots.map((p) => p!.price)).toEqual([499, 599, 649, 399]);
  });
  it('repete o produto em meia folha', () => {
    const s = buildSheet({ format: 'half-top-bottom', repeat: true, products: [{ name: 'cebola', price: '5,99' }] });
    expect(s.slots.map((p) => p!.name)).toEqual(['CEBOLA', 'CEBOLA']);
  });
});

describe('PDF', () => {
  it.each(Object.keys(FORMATS) as FormatId[])('%s gera A4 real numa única página', (format) => {
    const count = FORMATS[format].slots.length;
    const sheet = createSheet({ format, slots: Array(count).fill({ name: 'AÇÚCAR', price: 499 }) });
    const bytes = engine.pdfBytes(sheet);
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text.startsWith('%PDF-')).toBe(true);
    expect((text.match(/\/Type \/Page\b/g) || []).length).toBe(1);
    const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text)!;
    const [w, h] = [Number(box[1]), Number(box[2])];
    const mm = (pt: number) => (pt * 25.4) / 72;
    const landscape = FORMATS[format].orientation === 'landscape';
    expect(mm(w)).toBeCloseTo(landscape ? 297 : 210, 0);
    expect(mm(h)).toBeCloseTo(landscape ? 210 : 297, 0);
    expect(text).toContain('/FontFile2'); // fontes embutidas (texto vetorial)
  });
});
