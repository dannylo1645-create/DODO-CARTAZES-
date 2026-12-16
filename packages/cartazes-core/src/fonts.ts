/** Fontes usadas pelo cartaz (embutidas no PDF e carregadas na pré-visualização). */
export type FontRole = 'display' | 'body' | 'marker';
export const FONT_ROLES: FontRole[] = ['display', 'body', 'marker'];

export const FONT_FAMILIES: Record<FontRole, string> = {
  display: 'DodoDisplay',
  body: 'DodoBody',
  marker: 'DodoMarker',
};

export const FONT_FILES: Record<FontRole, string> = {
  display: 'Anton-Regular.ttf',
  body: 'RobotoCondensed-Bold.ttf',
  marker: 'PermanentMarker-Regular.ttf',
};

/** Conteúdo binário das fontes (TTF). */
export type FontData = Record<FontRole, ArrayBuffer | Uint8Array>;

export function toBase64(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}
