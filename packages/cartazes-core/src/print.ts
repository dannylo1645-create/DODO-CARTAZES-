import type { Sheet } from '@dodo/types';

/**
 * Contrato do serviço de impressão.
 *
 * Hoje: o app usa um provedor "browser" (diálogo de impressão do navegador).
 * Futuro: um provedor "local-server" enviará o trabalho para a impressora A4
 * conectada ao servidor Windows do supermercado (ver services/print-service).
 */
export type PrintTarget = 'browser' | 'local-server';

export interface PrintJob {
  sheet: Sheet;
  copies?: number;
  /** Nome da impressora no servidor local (usado só pelo provedor local-server). */
  printer?: string;
}

export interface PrintResult {
  ok: boolean;
  target: PrintTarget;
  message?: string;
  jobId?: string;
}

export interface PrintProvider {
  readonly target: PrintTarget;
  isAvailable(): Promise<boolean>;
  print(job: PrintJob): Promise<PrintResult>;
}

/** Escolhe o primeiro provedor disponível na ordem de preferência. */
export class PrintService {
  constructor(private readonly providers: PrintProvider[]) {}

  async print(job: PrintJob, prefer?: PrintTarget): Promise<PrintResult> {
    const ordered = prefer
      ? [...this.providers].sort((a, b) => Number(b.target === prefer) - Number(a.target === prefer))
      : this.providers;
    for (const p of ordered) {
      if (await p.isAvailable()) return p.print(job);
    }
    return { ok: false, target: 'browser', message: 'Nenhuma impressora disponível' };
  }
}
