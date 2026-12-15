import type { PrintJob, PrintProvider, PrintResult } from '@dodo/cartazes-core';

/**
 * FUTURO: impressão direta na impressora A4 conectada ao servidor local Windows.
 *
 * Estrutura preparada, sem integração implementada. Quando os requisitos
 * chegarem, este provedor deverá enviar o PDF (engine.pdfBytes) ou a folha (JSON)
 * para o serviço em services/print-service (contrato em services/print-service/README.md).
 * Enquanto não houver endereço configurado, ele se declara indisponível e o
 * app usa a impressão pelo navegador.
 */
export class LocalServerPrintProvider implements PrintProvider {
  readonly target = 'local-server' as const;
  constructor(private readonly baseUrl: string | null = null) {}

  async isAvailable() {
    return false; // ativar quando a integração for implementada
  }

  async print(_job: PrintJob): Promise<PrintResult> {
    return {
      ok: false,
      target: 'local-server',
      message: this.baseUrl ? 'Integração com o servidor local ainda não implementada' : 'Servidor local não configurado',
    };
  }
}
