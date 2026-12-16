import type { FontData, FontRole } from '@dodo/cartazes-core';
import { FONT_FAMILIES, FONT_ROLES } from '@dodo/cartazes-core';
import antonUrl from '@dodo/cartazes-core/fonts/Anton-Regular.ttf?url';
import robotoUrl from '@dodo/cartazes-core/fonts/RobotoCondensed-Bold.ttf?url';
import markerUrl from '@dodo/cartazes-core/fonts/PermanentMarker-Regular.ttf?url';

export const FONT_URLS: Record<FontRole, string> = { display: antonUrl, body: robotoUrl, marker: markerUrl };

/** CSS @font-face com URLs absolutas (usado também no documento de impressão). */
export function fontFaceCss(): string {
  const abs = (u: string) => (u.startsWith('data:') ? u : new URL(u, document.baseURI).href);
  return FONT_ROLES.map(
    (r) => `@font-face{font-family:${FONT_FAMILIES[r]};src:url("${abs(FONT_URLS[r])}") format("truetype");font-display:block}`,
  ).join('');
}

async function readFont(u: string): Promise<ArrayBuffer> {
  // fontes embutidas (arquivo único): decodifica direto, sem fetch (que pode ser bloqueado)
  if (u.startsWith('data:')) {
    const bin = atob(u.slice(u.indexOf(',') + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  const r = await fetch(u);
  if (!r.ok) throw new Error('Falha ao carregar fonte ' + u);
  return r.arrayBuffer();
}

/** Carrega as fontes (ficam em cache pelo PWA) e registra para a pré-visualização. */
export async function loadFonts(): Promise<FontData> {
  const buffers = await Promise.all(FONT_ROLES.map((r) => readFont(FONT_URLS[r])));
  const data = Object.fromEntries(FONT_ROLES.map((r, i) => [r, buffers[i]])) as FontData;
  for (const r of FONT_ROLES) {
    const face = new FontFace(FONT_FAMILIES[r], data[r].slice(0));
    await face.load();
    document.fonts.add(face);
  }
  return data;
}
