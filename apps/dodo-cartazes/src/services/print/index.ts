import type { PosterEngine } from '@dodo/cartazes-core';
import { PrintService } from '@dodo/cartazes-core';
import { BrowserPrintProvider } from './browser';
import { LocalServerPrintProvider } from './local-server';

/** Ordem de preferência: servidor local (futuro) → navegador. */
export function createPrintService(engine: PosterEngine) {
  return new PrintService([new LocalServerPrintProvider(), new BrowserPrintProvider(engine)]);
}
