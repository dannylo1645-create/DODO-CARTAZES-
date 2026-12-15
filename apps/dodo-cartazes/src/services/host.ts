/**
 * Detecta onde o app está rodando e adapta salvar/imprimir:
 * - navegador/PWA normal: download e impressão diretos;
 * - dentro de uma página de artefato do Claude (moldura protegida): a impressão
 *   direta é bloqueada, então o PDF é salvo pela capacidade "downloads".
 */
type DownloadsNs = { save(r: { filename: string; data: Blob }): Promise<unknown> };
type ClaudeHost = { use(name: string): Promise<unknown> };

const claudeHost = (): ClaudeHost | null => {
  const c = (window as unknown as { claude?: ClaudeHost }).claude;
  return c && typeof c.use === 'function' ? c : null;
};

export const inClaudeArtifact = () => claudeHost() !== null;

let downloadsPromise: Promise<DownloadsNs | null> | null = null;
export function claudeDownloads(): Promise<DownloadsNs | null> {
  const c = claudeHost();
  if (!c) return Promise.resolve(null);
  downloadsPromise ??= c.use('downloads').then((d) => (d as DownloadsNs) ?? null).catch(() => null);
  return downloadsPromise;
}
