# Serviço de impressão local (futuro — não implementado)

Destino: impressora A4 conectada ao **servidor local Windows** do supermercado.

Hoje o Dodó Cartazes imprime pelo navegador. A estrutura para o servidor local já existe:

- Contrato TypeScript: `packages/cartazes-core/src/print.ts` (`PrintProvider`, `PrintJob`, `PrintService`).
- Provedor no app: `apps/dodo-cartazes/src/services/print/local-server.ts` (desativado — `isAvailable()` retorna `false`).
- `PrintService` tenta o servidor local primeiro e cai para o navegador quando ele não está disponível.

## Contrato HTTP proposto (a confirmar quando os requisitos chegarem)

| Método | Rota | Corpo | Resposta |
| --- | --- | --- | --- |
| `GET` | `/health` | — | `{ ok: true, printers: string[] }` |
| `POST` | `/print` | `application/pdf` (A4, 1 página) + cabeçalhos `X-Printer`, `X-Copies` | `{ jobId: string }` |
| `GET` | `/jobs/:id` | — | `{ status: 'queued' \| 'printing' \| 'done' \| 'error', message? }` |

O PDF enviado é o mesmo do botão BAIXAR PDF (`engine.pdfBytes(sheet)`), já em tamanho real.
Autenticação, rede e escolha da tecnologia do serviço (Node, .NET…) ficam para a etapa de integração.
Nenhuma dependência deve ser instalada aqui antes disso.
