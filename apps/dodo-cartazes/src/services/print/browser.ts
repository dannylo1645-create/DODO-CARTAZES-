import type { PosterEngine, PrintJob, PrintProvider, PrintResult } from '@dodo/cartazes-core';
import { fontFaceCss } from '../fonts';
import { downloadBlob } from '../download';
import { inClaudeArtifact } from '../host';

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * Impressão pelo diálogo do navegador.
 * Monta um documento isolado (iframe) contendo SOMENTE a camada de impressão
 * em tamanho A4 real, com @page sem margens — assim o navegador não acrescenta
 * cabeçalhos, URLs, datas nem elementos da interface.
 */
export class BrowserPrintProvider implements PrintProvider {
  readonly target = 'browser' as const;
  constructor(private readonly engine: PosterEngine) {}

  async isAvailable() {
    return typeof window !== 'undefined';
  }

  /**
   * Documento de impressão: somente a camada impressa em A4 real.
   * Na aba nova, mostra a folha centralizada e abre o diálogo de impressão sozinho.
   */
  printDocument(job: PrintJob, ownTab: boolean): string {
    const layout = this.engine.layout(job.sheet);
    const svg = this.engine.svg(job.sheet, { mode: 'print', physicalSize: true });
    const { width: w, height: h, orientation } = layout;
    const screenCss = ownTab
      ? `@media screen { html { background: #dfe5ee; } body { margin: 24px auto; background: #fff; box-shadow: 0 4px 24px rgba(0,0,0,.2); }
         .bar { font: 600 15px system-ui, sans-serif; text-align: center; padding: 14px; color: #0b3570; }
         .bar button { font: inherit; margin-left: 10px; padding: 8px 18px; border: 0; border-radius: 8px; background: #0b3570; color: #fff; cursor: pointer; } }
         @media print { .bar { display: none; } }`
      : '';
    const bar = ownTab ? `<div class="bar">Cartaz pronto para imprimir (A4 ${orientation === 'landscape' ? 'deitada' : 'em pé'}, tamanho real) <button onclick="print()">IMPRIMIR</button></div>` : '';
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Imprimir cartaz</title><style>
${fontFaceCss()}
@page { size: A4 ${orientation}; margin: 0; }
html, body { margin: 0; padding: 0; }
body { width: ${w}mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: ${w}mm; height: ${h - 0.5}mm; overflow: hidden; }
svg { display: block; width: ${w}mm; height: ${h - 0.5}mm; }
@media print { html, body { background: transparent; } body { height: ${h}mm; overflow: hidden; } }
${screenCss}
</style></head><body>${bar}<div class="page">${svg}</div></body></html>`;
  }

  async print(job: PrintJob): Promise<PrintResult> {
    // Dentro da página do Claude o navegador bloqueia a impressão direta: entrega o PDF.
    if (inClaudeArtifact()) {
      const saved = await downloadBlob(this.engine.pdfBlob(job.sheet), this.engine.fileName(job.sheet));
      return saved
        ? { ok: true, target: 'browser', message: 'PDF salvo: abra o arquivo e imprima em A4, tamanho real' }
        : { ok: false, target: 'browser', message: 'Não foi possível salvar o PDF aqui' };
    }
    // No iPhone/iPad a impressão de iframes é instável: abre o PDF (A4 exato) para imprimir.
    if (isIOS()) {
      const blob = this.engine.pdfBlob(job.sheet);
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank');
      if (!win) downloadBlob(blob, this.engine.fileName(job.sheet));
      return { ok: true, target: 'browser', message: 'PDF aberto para impressão' };
    }

    // Abre a aba ANTES de qualquer espera, senão o navegador bloqueia como pop-up.
    const tab = window.open('', '_blank');
    const html = this.printDocument(job, !!tab);
    if (tab) {
      tab.document.open();
      tab.document.write(html);
      tab.document.close();
      // abre o diálogo de impressão na aba nova assim que as fontes carregarem
      const tdoc = tab.document;
      Promise.resolve(tdoc.fonts.ready)
        .then(() => Promise.all([tdoc.fonts.load('10px DodoDisplay'), tdoc.fonts.load('10px DodoBody')]))
        .catch(() => undefined)
        .then(() => setTimeout(() => { tab.focus(); tab.print(); }, 200));
      return { ok: true, target: 'browser' };
    }
    // Pop-up bloqueado: imprime pela própria página com um quadro invisível.
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument!;
    doc.open();
    doc.write(html);
    doc.close();
    await doc.fonts.ready;
    // garante que as duas fontes foram carregadas antes de imprimir
    await Promise.all([doc.fonts.load('10px DodoDisplay'), doc.fonts.load('10px DodoBody')]).catch(() => undefined);
    await new Promise((r) => setTimeout(r, 50));
    const win = iframe.contentWindow!;
    const cleanup = () => setTimeout(() => iframe.remove(), 1000);
    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    setTimeout(cleanup, 60_000);
    return { ok: true, target: 'browser' };
  }
}
