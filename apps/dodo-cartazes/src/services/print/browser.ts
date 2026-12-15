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

    const layout = this.engine.layout(job.sheet);
    const svg = this.engine.svg(job.sheet, { mode: 'print', physicalSize: true });
    const orientation = layout.orientation;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>&#8203;</title><style>
${fontFaceCss()}
@page { size: A4 ${orientation}; margin: 0; }
html, body { margin: 0; padding: 0; background: transparent; }
body { width: ${layout.width}mm; height: ${layout.height}mm; overflow: hidden;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
svg { display: block; width: ${layout.width}mm; height: ${layout.height - 0.5}mm; }
</style></head><body>${svg}</body></html>`;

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
