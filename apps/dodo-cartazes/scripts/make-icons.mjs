// Gera os ícones PNG do PWA a partir de public/favicon.svg (usa o Chromium do Playwright).
// Uso: pnpm --filter @dodo/cartazes icons
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const pub = new URL('../public/', import.meta.url);
const svg = readFileSync(new URL('favicon.svg', pub), 'utf8');
const targets = [
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'apple-touch-icon.png', size: 180, maskable: true },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  // ícone "maskable": fundo azul de ponta a ponta e desenho dentro da zona segura (80%)
  const inner = t.maskable ? Math.round(t.size * 0.8) : t.size;
  const art = t.maskable ? svg.replace(/<rect width="512" height="512" rx="112"/, '<rect width="512" height="512" rx="0"') : svg;
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<html><body style="margin:0;width:${t.size}px;height:${t.size}px;display:grid;place-items:center;background:${t.maskable ? '#0b3570' : 'transparent'}">` +
      `<div style="width:${inner}px;height:${inner}px">${art.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body></html>`,
  );
  writeFileSync(new URL(t.file, pub), await page.screenshot({ omitBackground: !t.maskable }));
  console.log('ok', t.file);
}
await browser.close();
