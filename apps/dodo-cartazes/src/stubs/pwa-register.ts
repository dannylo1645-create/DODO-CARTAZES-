/** Substitui o registro do PWA no build de arquivo único (não há service worker). */
export function registerSW(_opts?: unknown) {
  return () => Promise.resolve();
}
