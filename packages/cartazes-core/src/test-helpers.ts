import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { FontData } from './fonts';

/** Carrega as fontes do disco (somente testes em Node). */
export function loadFontsFromDisk(): FontData {
  const dir = fileURLToPath(new URL('../fonts/', import.meta.url));
  return {
    display: new Uint8Array(readFileSync(dir + 'Anton-Regular.ttf')),
    body: new Uint8Array(readFileSync(dir + 'RobotoCondensed-Bold.ttf')),
    marker: new Uint8Array(readFileSync(dir + 'PermanentMarker-Regular.ttf')),
  };
}
