/**
 * Teste ponta a ponta do Dodó Express (produtos fictícios).
 * Uso: pnpm --filter @dodo/express build && pnpm --filter @dodo/express preview
 *      (em outro terminal) pnpm --filter @dodo/express test:e2e
 * Variáveis: BASE_URL (padrão http://localhost:4174/), SHOTS=pasta para salvar capturas.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:4174/';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`);
  if (!cond) failures++;
};
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const id = (t) => page.locator(`[data-testid=${t}]`);
const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

await page.goto(BASE);
await page.click('text=Cadastrar produtos');
await id('table-text').fill('A;1\nB;1');
ok(await id('btn-replace').isDisabled(), 'tabela com código repetido não é aceita');
const rows = Array.from({ length: 40 }, (_, i) => `Produto teste ${i + 1};${String(i + 1).padStart(4, '0')};${i % 2 ? 'Frutas' : 'Verduras'}`);
await id('table-text').fill(rows.join('\n'));
await id('btn-replace').click();
await id('in-name').fill('maçã fictícia');
await id('in-code').fill('0099');
await id('btn-save').click();
await page.waitForSelector('text=41 produtos');
await shot('cadastro');
await id('btn-manage').click();
ok((await id('product').count()) === 41, 'caixa mostra os 41 produtos');
await id('search').fill('maca');
await page.keyboard.press('Enter');
ok((await id('result-code').textContent()) === '0099', 'busca sem acento + Enter mostra o código com zeros');
await shot('caixa');
await page.click('text=FRUTAS');
ok((await id('product').count()) === 20, 'filtro por grupo');

await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(async () => (await caches.keys()).length > 0);
await page.reload();
await ctx.setOffline(true);
await page.reload();
await id('product').first().waitFor();
ok((await id('product').count()) === 41, 'abre sem internet com a tabela salva');

await page.setViewportSize({ width: 390, height: 844 });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
ok(overflow <= 0, 'celular sem rolagem lateral');
await shot('celular');
ok(errors.length === 0, `sem erros na página ${errors.join(' | ')}`);
await browser.close();
process.exit(failures ? 1 : 0);
