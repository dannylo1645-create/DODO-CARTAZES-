/**
 * Teste ponta a ponta do Dodó Cartazes (Playwright + Chromium).
 * Uso:  pnpm --filter @dodo/cartazes build && pnpm --filter @dodo/cartazes preview
 *       (em outro terminal)  pnpm --filter @dodo/cartazes test:e2e
 * Variáveis: BASE_URL (padrão http://localhost:4173/), SHOTS=pasta para salvar capturas.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`);
  if (!cond) failures++;
};
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(BASE);
await page.waitForSelector('[data-testid=sheet-preview] svg');

const printTexts = async () => page.$$eval('[data-testid=sheet-preview] svg text', (ts) => ts.map((t) => t.textContent));
const yellowRects = async () =>
  page.$$eval('[data-testid=sheet-preview] svg rect', (rs) => rs.filter((r) => r.getAttribute('fill') === '#FFE100').length);

// 1) Cartaz simples, máscara de preço e maiúsculas
await page.fill('[data-testid=input-name]', 'tomate');
await page.fill('[data-testid=input-price]', '499');
ok((await page.inputValue('[data-testid=input-price]')) === '4,99', 'máscara: 499 → 4,99');
await page.fill('[data-testid=input-price]', '1299');
ok((await page.inputValue('[data-testid=input-price]')) === '12,99', 'máscara: 1299 → 12,99');
await page.fill('[data-testid=input-price]', '2590');
ok((await page.inputValue('[data-testid=input-price]')) === '25,90', 'máscara: 2590 → 25,90');
await page.fill('[data-testid=input-price]', '499');
ok((await page.inputValue('[data-testid=input-name]')) === 'TOMATE', 'nome convertido para maiúsculas');
await page.fill('[data-testid=input-name]', 'feijao carioca');
await page.click('[data-testid=input-name-suggest] button:text-is("FEIJÃO")');
ok((await page.inputValue('[data-testid=input-name]')) === 'FEIJÃO CARIOCA', 'sugestão de acento (FEIJAO → FEIJÃO)');
await page.fill('[data-testid=input-name]', 'MA');
await page.focus('[data-testid=input-name]');
await page.click('.keys button:text-is("Ç")');
await page.click('.keys button:text-is("Ã")');
ok((await page.inputValue('[data-testid=input-name]')) === 'MAÇÃ', 'teclas rápidas de acento');
await page.fill('[data-testid=input-name]', 'tomate');
let texts = await printTexts();
ok(texts.includes('OFERTA') && texts.includes('TOMATE') && texts.includes('4') && texts.includes(',99'), 'pré-visualização em tempo real');

// 2) Títulos: PROMOÇÃO, NOVIDADE, sem título
const headline = (name) => page.click(`.offer-switch [role=radio]:text-is("${name}")`);
await headline('PROMOÇÃO');
ok((await printTexts()).includes('PROMOÇÃO'), 'título PROMOÇÃO');
await headline('NOVIDADE');
ok((await printTexts()).includes('NOVIDADE'), 'título NOVIDADE');
await headline('SEM TÍTULO');
ok(!(await printTexts()).some((t) => ['OFERTA', 'PROMOÇÃO', 'NOVIDADE'].includes(t)), 'SEM TÍTULO remove o cabeçalho');
await headline('OFERTA');
ok((await page.textContent('.unit-grid')).includes('UND'), 'unidade UND');
const sizeOf = async () => page.$$eval('[data-testid=sheet-preview] svg text', (ts) => Number(ts.find((t) => t.textContent === '4').getAttribute('font-size')));
const big = await sizeOf();
// + e − clicando na parte dentro do cartaz
await page.click('[data-testid=part-0-price]');
await page.waitForSelector('[data-testid=part-tools]');
await shot(page, '06-mais-menos');
await page.click('[data-testid=part-plus]');
await page.click('[data-testid=part-plus]');
const bigger = await sizeOf();
ok(bigger > big && (await page.textContent('[data-testid=part-pct]')) === '120%', `+ aumenta o preço (${big.toFixed(0)} → ${bigger.toFixed(0)})`);
await page.click('[data-testid=part-reset]');
ok(Math.abs((await sizeOf()) - big) < 0.01, 'voltar ao padrão');
await page.click('[data-testid=part-tools] [aria-label=Fechar]');
// ampliar a prévia para conferir
await page.click('[data-testid=btn-zoom]');
await page.waitForSelector('[data-testid=zoom] [data-testid=sheet-preview] svg');
const zw = await page.$eval('[data-testid=zoom] [data-testid=sheet-preview]', (el) => el.getBoundingClientRect().width);
ok(zw > 800, `prévia ampliada (${Math.round(zw)}px)`);
await page.click('[data-testid=zoom] [data-testid=part-0-price]');
await page.click('[data-testid=zoom] [data-testid=part-plus]');
ok((await page.textContent('[data-testid=zoom] [data-testid=part-pct]')) === '110%', '+ e − funcionam na prévia ampliada');
await shot(page, '08-ampliar');
await page.click('[data-testid=zoom] [data-testid=part-reset]');
await page.keyboard.press('Escape');
ok(!(await page.$('[data-testid=zoom]')), 'fechar a prévia ampliada (Esc)');
const nameSize = async () => page.$$eval('[data-testid=sheet-preview] svg text', (ts) => Number(ts.find((t) => t.textContent === 'TOMATE').getAttribute('font-size')));
const n0 = await nameSize();
await page.click('[data-testid=part-0-name]');
await page.click('[data-testid=part-minus]');
ok((await nameSize()) < n0, '− diminui o nome');
await page.click('[data-testid=part-reset]');
// quebra de linha no nome
await page.fill('[data-testid=input-name]', 'biscoito amanteigado coração');
await page.focus('[data-testid=input-name]');
await page.$eval('[data-testid=input-name]', (el) => el.setSelectionRange(20, 20));
await page.click('[data-testid=btn-break-name]');
ok((await page.inputValue('[data-testid=input-name]')) === 'BISCOITO AMANTEIGADO\nCORAÇÃO', 'botão descer linha quebra no cursor');
let tx = await printTexts();
ok(tx.includes('BISCOITO AMANTEIGADO') && tx.includes('CORAÇÃO'), 'nome em duas linhas no cartaz');
await page.click('[data-testid=part-0-name]');
await shot(page, '07-quebra-linha');
await page.click('[data-testid=part-join]');
await page.fill('[data-testid=input-name]', 'biscoito');
await page.press('[data-testid=input-name]', 'End');
await page.press('[data-testid=input-name]', 'Enter');
await page.type('[data-testid=input-name]', 'maria');
ok((await page.inputValue('[data-testid=input-name]')) === 'BISCOITO\nMARIA', 'Enter no campo quebra a linha');
await page.click('[data-testid=part-tools] [aria-label=Fechar]');
await page.fill('[data-testid=input-name]', 'tomate');
ok((await page.$$('.unit-grid [aria-checked=true]')).length === 0 && !(await printTexts()).includes('KG'), 'unidade não vem escolhida automaticamente');
await page.fill('[data-testid=input-headline]', 'só hoje');
ok((await printTexts()).includes('SÓ HOJE'), 'título escrito à mão no topo');
await page.fill('[data-testid=input-headline]', '');
ok((await printTexts()).includes('OFERTA'), 'apagar o título escrito volta para OFERTA');

// Explosão no preço
await page.click('.burst-switch [role=radio]:has-text("Amarela")');
ok(await page.$eval('[data-testid=sheet-preview] svg', (s) => s.querySelector('polygon')?.getAttribute('fill') === '#FFE100'), 'explosão amarela no preço');
await page.click('.burst-switch [role=radio]:has-text("Vermelha")');
ok(await page.$eval('[data-testid=sheet-preview] svg', (s) => s.querySelector('polygon')?.getAttribute('fill') === '#D7101B'), 'explosão vermelha no preço');
await page.click('.burst-switch [role=radio]:has-text("Sem")');
ok(await page.$eval('[data-testid=sheet-preview] svg', (s) => !s.querySelector('polygon')), 'sem explosão');

// 3) Papel amarelo muda só a pré-visualização
await page.click('text=PAPEL AMARELO');
const paperFill = await page.$eval('[data-testid=sheet-preview] svg rect', (r) => r.getAttribute('fill'));
ok(paperFill === '#FBE870', 'papel amarelo representado na pré-visualização');
ok((await yellowRects()) === 1, 'papel amarelo: fundo amarelo impresso');
await page.click('text=PAPEL BRANCO');
ok((await yellowRects()) === 0, 'papel branco: cartaz sem fundo amarelo');
await page.click('text=PAPEL AMARELO');
await shot(page, '01-folha-inteira');

// 4) Unidade OUTRA
await page.click('.unit-grid >> text=OUTRA');
await page.fill('[data-testid=input-custom-unit]', 'dúzia');
ok((await printTexts()).includes('DÚZIA'), 'unidade personalizada');
await page.click('.unit-grid >> text=KG');

// 5) Todos os formatos
const formats = ['A4 vertical', 'Metade superior', 'Metade inferior', 'Em cima e embaixo', 'Metade esquerda', 'Metade direita', 'Lado a lado', '4 partes horizontal', '4 partes vertical', 'A4 horizontal'];
const countOf = { 'Em cima e embaixo': '2', 'Lado a lado': '2', '4 partes horizontal': '4', '4 partes vertical': '4' };
for (const f of formats) {
  await page.click(`.count-switch [role=radio]:text-is("${countOf[f] ?? '1'} produto${(countOf[f] ?? '1') === '1' ? '' : 's'}")`);
  await page.click(`.format-btn[title="${f}"]`);
  const slots = await page.$$('[data-testid^=slot-]');
  const ratio = await page.$eval('[data-testid=sheet-preview]', (el) => el.getBoundingClientRect().width / el.getBoundingClientRect().height);
  const expected = ['A4 vertical', 'Metade superior', 'Metade inferior', 'Em cima e embaixo', '4 partes vertical'].includes(f) ? 210 / 297 : 297 / 210;
  ok(Math.abs(ratio - expected) < 0.01 && slots.length > 0, `formato ${f}: proporção A4 e ${slots.length} espaço(s)`);
  if (SHOTS) await shot(page, `fmt-${f.replace(/\s/g, '-')}`);
}

// 6) Quatro partes com produtos diferentes, seleção pela pré-visualização
await page.click('.count-switch [role=radio]:text-is("4 produtos")');
ok((await page.$$('.format-btn')).length === 2, '4 produtos: mostra só os 2 formatos de 4 partes');
await page.click('.format-btn[title="4 partes horizontal"]');
ok((await page.$$('[data-testid^=tab-]')).length === 4, 'abas PRODUTO 1 a 4');
await page.click('.count-switch [role=radio]:text-is("2 produtos")');
ok((await page.$$('[data-testid^=tab-]')).length === 2 && (await page.textContent('.preview-info')).includes('Lado a lado'), '2 produtos: lado a lado com duas abas');
await page.click('.count-switch [role=radio]:text-is("4 produtos")');
const items = [['tomate', '499'], ['cebola', '599'], ['batata', '649'], ['cenoura', '399']];
for (let i = 0; i < 4; i++) {
  if (i % 2) await page.click(`[data-testid=slot-${i}]`, { position: { x: 6, y: 6 } });
  else await page.click(`[data-testid=tab-${i}]`);
  await page.fill('[data-testid=input-name]', items[i][0]);
  await page.fill('[data-testid=input-price]', items[i][1]);
}
texts = await printTexts();
ok(['TOMATE', 'CEBOLA', 'BATATA', 'CENOURA'].every((n) => texts.includes(n)), 'quatro produtos diferentes na mesma folha');
ok((await yellowRects()) === 4, 'quatro quadrantes impressos');
await shot(page, '02-quatro-partes');

// limpar um quadrante → sem tinta
await page.click('[data-testid=slot-3]', { position: { x: 6, y: 6 } });
await page.click('[data-testid=act-clear-slot]');
ok((await yellowRects()) === 3 && !(await printTexts()).includes('CENOURA'), 'limpar quadrante: área vazia sem tinta');

// duplicar o espaço 1 → vai para o espaço vazio (4)
await page.click('[data-testid=slot-0]', { position: { x: 6, y: 6 } });
await page.click('[data-testid=act-duplicate]');
texts = await printTexts();
ok(texts.filter((t) => t === 'TOMATE').length === 2, 'duplicar cartaz');

// trocar posição 2 ↔ 3 clicando na pré-visualização
await page.click('[data-testid=slot-1]', { position: { x: 6, y: 6 } });
await page.click('[data-testid=act-swap]');
await page.click('[data-testid=slot-2]', { position: { x: 6, y: 6 } });
await page.click('[data-testid=slot-2]', { position: { x: 6, y: 6 } });
ok((await page.inputValue('[data-testid=input-name]')) === 'CEBOLA', 'trocar posição pela pré-visualização');

// oferta individual
await page.click('.poster-form [role=radio]:text-is("Sem título")');
ok((await printTexts()).filter((t) => t === 'OFERTA').length === 3, 'oferta definida individualmente');

// linhas de corte
const lines = async () => page.$$eval('[data-testid=sheet-preview] svg line', (l) => l.length);
const cut = (name) => page.click(`.cut-switch [role=radio]:text-is("${name}")`);
ok((await lines()) === 2 + 4 * 4, 'linhas de corte em toda a volta (divisões e laterais)');
await cut('Só do meio');
ok((await lines()) === 2, 'linhas de corte só do meio');
await cut('Sem');
ok((await lines()) === 0, 'linhas de corte desativadas');
await cut('Em toda a volta');
// título do topo vale para todos, mesmo com escolha individual
await headline('NOVIDADE');
ok((await printTexts()).filter((t) => t === 'NOVIDADE').length === 4, 'título do topo aplica em todos os produtos');
await headline('OFERTA');

// 7) PDF
const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid=btn-pdf]')]);
const pdf = readFileSync(await download.path()).toString('latin1');
const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
const mm = (v) => (Number(v) * 25.4) / 72;
ok(pdf.startsWith('%PDF') && Math.round(mm(box[1])) === 297 && Math.round(mm(box[2])) === 210, `PDF A4 horizontal (${download.suggestedFilename()})`);
ok((pdf.match(/\/Type \/Page\b/g) || []).length === 1, 'PDF com uma única página');

// 8) Impressão: abre aba nova só com o cartaz, sem salvar arquivo
const [tab] = await Promise.all([ctx.waitForEvent('page'), page.click('[data-testid=btn-print]')]);
await tab.waitForSelector('svg text');
const printed = await tab.content();
ok(/@page\s*\{\s*size:\s*A4 landscape;\s*margin:\s*0/.test(printed), 'impressão: aba nova com @page A4 horizontal sem margens');
ok(!printed.includes('#FBE870') && !printed.includes('BAIXAR PDF') && printed.includes('BATATA'), 'impressão: só a camada impressa (sem cor do papel e sem interface)');
if (SHOTS) await tab.screenshot({ path: `${SHOTS}/05-aba-impressao.png` });
await tab.close();

// 9) Salvar e histórico
await page.click('[data-testid=btn-save]');
await page.waitForSelector('text=Guardado em Salvos');
await page.click('.count-switch [role=radio]:text-is("1 produto")');
await page.click('text=A4 vertical');
await page.click('[data-testid=btn-new]');
ok(!(await printTexts()).includes('BATATA'), 'NOVO começa um cartaz em branco');
await page.fill('[data-testid=input-name]', 'feijão');
await page.click('.count-switch [role=radio]:text-is("4 produtos")');
await page.click('text=PAPEL AMARELO');
await page.click('[data-testid=btn-new-top]');
ok((await page.$$('[data-testid^=slot-]')).length === 1 && (await page.inputValue('[data-testid=input-name]')) === ''
  && (await page.getAttribute('.paper-switch [aria-checked=true]', 'aria-label') ?? (await page.textContent('.paper-switch [aria-checked=true]'))).includes('BRANCO'),
  'NOVO CARTAZ (no topo) começa do zero: 1 produto, papel branco, em branco');
await page.fill('[data-testid=input-name]', 'maçã gala');
await page.fill('[data-testid=input-price]', '899');
await page.click('[data-testid=btn-save]');
await page.click('[data-testid=nav-historico]');
await page.waitForSelector('[data-testid=history-card]');
ok((await page.$$('[data-testid=history-card]')).length === 2, 'histórico automático: PDF e impressão registrados');
await page.click('[data-testid=nav-salvos]');
await page.waitForSelector('[data-testid=history-card]');
ok((await page.$$('[data-testid=history-card]')).length === 3, 'salvos com 3 folhas (NOVO guarda o anterior)');
await page.fill('[data-testid=history-search]', 'maca');
ok((await page.$$('[data-testid=history-card]')).length === 1, 'pesquisa sem acento ("maca" encontra MAÇÃ)');
await page.click('[data-testid=history-edit-price]');
await page.fill('[data-testid=history-price]', '799');
await page.click('[data-testid=history-save-price]');
await page.waitForSelector('text=Preço atualizado');
ok((await page.textContent('[data-testid=history-card]')).includes('MAÇÃ'), 'editar preço no histórico');
const hTexts = await page.$$eval('[data-testid=history-card] svg text', (ts) => ts.map((t) => t.textContent));
ok(hTexts.includes('7') && hTexts.includes(',99'), 'preço atualizado no cartaz salvo');
await page.click('[data-testid=history-duplicate]');
await page.waitForSelector('text=Cópia criada');
ok((await page.$$('[data-testid=history-card]')).length === 2, 'duplicar no histórico');
const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid=history-pdf] >> nth=0')]);
ok(dl2.suggestedFilename().includes('maca'), 'baixar PDF novamente pelo histórico');
await page.click('[data-testid=history-delete] >> nth=0');
await page.click('[data-testid=history-confirm-delete]');
await page.waitForTimeout(200);
ok((await page.$$('[data-testid=history-card]')).length === 1, 'excluir do histórico');
await page.fill('[data-testid=history-search]', '');
await shot(page, '03-historico');
await page.click('[data-testid=history-open] >> nth=0');
await page.waitForSelector('.editor');
ok((await page.inputValue('[data-testid=input-name]')).length > 0, 'abrir do histórico para alterar o modelo');

// 9b) Histórico automático: abrir para editar
await page.click('[data-testid=nav-historico]');
await page.waitForSelector('[data-testid=history-card]');
await page.click('[data-testid=history-open] >> nth=0');
await page.waitForSelector('.editor');
ok((await printTexts()).includes('MAÇÃ GALA'), 'histórico: abrir o último impresso para editar (PDF baixado pelos Salvos)');

// 9c) Cartaz livre
await page.click('[data-testid=nav-livre]');
await page.waitForSelector('[data-testid=free-text-0]');
await page.fill('[data-testid=free-text-0]', 'Hoje tem');
await page.fill('[data-testid=free-text-1]', 'FEIRA DA FRUTA');
await page.fill('[data-testid=free-text-2]', 'tudo fresquinho');
await page.click('[data-testid=free-line-0] [role=radio]:text-is("Pincel")');
await page.click('[data-testid=free-line-0] [aria-label=Azul]');
await page.click('[data-testid=free-line-2] [role=radio]:text-is("G")');
const freeSvg = await page.$eval('[data-testid=sheet-preview] svg', (s) => s.outerHTML);
ok(freeSvg.includes('Hoje tem') && freeSvg.includes('DodoMarker') && freeSvg.includes('#0B3570'), 'cartaz livre: texto, fonte e cor escolhidos');
await shot(page, '06-cartaz-livre');
const [ftab] = await Promise.all([ctx.waitForEvent('page'), page.click('[data-testid=btn-print]')]);
await ftab.waitForSelector('svg text');
ok((await ftab.content()).includes('FEIRA DA FRUTA'), 'cartaz livre: impressão');
await ftab.close();
await page.click('[data-testid=nav-preco]');
await page.waitForSelector('[data-testid=input-name]');
ok((await page.inputValue('[data-testid=input-name]')).length > 0, 'trocar de aba não perde o cartaz de preço');

// 10) Persistência após recarregar (rascunho)
await page.reload();
await page.waitForSelector('[data-testid=sheet-preview] svg');
ok((await page.inputValue('[data-testid=input-name]')).length > 0, 'rascunho mantido após recarregar');

// 11) Telas de celular e tablet
for (const [name, vp] of [['celular', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }]]) {
  const m = await browser.newPage({ viewport: vp, isMobile: name === 'celular', hasTouch: true });
  await m.goto(BASE);
  await m.waitForSelector('[data-testid=sheet-preview] svg');
  await m.fill('[data-testid=input-name]', 'cebola roxa');
  await m.fill('[data-testid=input-price]', '599');
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok(!overflow, `${name}: sem rolagem horizontal`);
  const pv = await m.$eval('[data-testid=sheet-preview]', (el) => el.getBoundingClientRect().width);
  ok(pv > 150, `${name}: pré-visualização visível (${Math.round(pv)}px)`);
  if (SHOTS) await m.screenshot({ path: `${SHOTS}/04-${name}.png` });
  await m.close();
}

ok(errors.length === 0, `sem erros de JavaScript ${errors.join(' | ')}`);
await browser.close();
console.log(failures ? `\n${failures} falha(s)` : '\nTodos os testes passaram');
process.exit(failures ? 1 : 0);
