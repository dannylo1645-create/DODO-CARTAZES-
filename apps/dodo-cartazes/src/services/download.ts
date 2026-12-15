import { claudeDownloads, inClaudeArtifact } from './host';

export async function downloadBlob(blob: Blob, fileName: string): Promise<boolean> {
  if (inClaudeArtifact()) {
    const d = await claudeDownloads();
    if (!d) return false;
    try {
      await d.save({ filename: fileName, data: blob });
      return true;
    } catch {
      return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return true;
}
