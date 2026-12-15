import type { FontData } from '@dodo/cartazes-core';
import { FONT_FAMILIES } from '@dodo/cartazes-core';
import antonUrl from '@dodo/cartazes-core/fonts/Anton-Regular.ttf?url';
import robotoUrl from '@dodo/cartazes-core/fonts/RobotoCondensed-Bold.ttf?url';

export const FONT_URLS = { display: antonUrl, body: robotoUrl } as const;

/** CSS @font-face com URLs absolutas (usado também no documento de impressão). */
export function fontFaceCss(): string {
  const abs = (u: string) => new URL(u, document.baseURI).href;
  return (
    `@font-face{font-family:${FONT_FAMILIES.display};src:url("${abs(antonUrl)}") format("truetype");font-display:block}` +
    `@font-face{font-family:${FONT_FAMILIES.body};src:url("${abs(robotoUrl)}") format("truetype");font-display:block}`
  );
}

/** Baixa as fontes (ficam em cache pelo PWA) e registra para a pré-visualização. */
export async function loadFonts(): Promise<FontData> {
  const [display, body] = await Promise.all(
    [antonUrl, robotoUrl].map(async (u) => {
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
    }),
  );
  const faces = [new FontFace(FONT_FAMILIES.display, display.slice(0)), new FontFace(FONT_FAMILIES.body, body.slice(0))];
  for (const f of faces) {
    await f.load();
    document.fonts.add(f);
  }
  return { display, body };
}
