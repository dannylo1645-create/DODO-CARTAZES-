import type { Sheet } from '@dodo/types';
import type { FontData } from './fonts';
import type { SheetLayout } from './layout';
import { layoutSheet } from './layout';
import type { TextMeasurer } from './measure';
import { createMeasurer } from './measure';
import { createPdf } from './pdf';
import { sheetProductNames } from './sheet';
import type { SvgOptions } from './svg';
import { renderSheetSvg } from './svg';
import type { PosterTemplate } from './template';
import { PROVISIONAL_TEMPLATE } from './template';

/** Ponto de entrada do motor: tudo o que é necessário para gerar cartazes. */
export interface PosterEngine {
  template: PosterTemplate;
  layout(sheet: Sheet): SheetLayout;
  svg(sheet: Sheet, opts?: SvgOptions): string;
  pdfBlob(sheet: Sheet): Blob;
  pdfBytes(sheet: Sheet): ArrayBuffer;
  fileName(sheet: Sheet): string;
}

export function createPosterEngine(fonts: FontData, template: PosterTemplate = PROVISIONAL_TEMPLATE): PosterEngine {
  const measurer: TextMeasurer = createMeasurer(fonts);
  const layout = (sheet: Sheet) => layoutSheet(sheet, measurer, template);
  const title = (sheet: Sheet) => 'Cartaz ' + (sheetProductNames(sheet).join(', ') || 'Dodó');
  return {
    template,
    layout,
    svg: (sheet, opts) => renderSheetSvg(layout(sheet), opts),
    pdfBlob: (sheet) => createPdf(layout(sheet), fonts, title(sheet)).output('blob'),
    pdfBytes: (sheet) => createPdf(layout(sheet), fonts, title(sheet)).output('arraybuffer'),
    fileName(sheet) {
      const slug = sheetProductNames(sheet)
        .join('-')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^A-Za-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase()
        .slice(0, 60);
      return `cartaz-${slug || 'dodo'}.pdf`;
    },
  };
}
