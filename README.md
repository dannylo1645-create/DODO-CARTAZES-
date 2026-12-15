# Comercial Dodó

Aplicativos próprios do supermercado **Comercial Dodó — Atacado e Varejo**.

- **Dodó Cartazes** (`apps/dodo-cartazes`) — cria e imprime cartazes de preços e ofertas em segundos. ✅
- **Dodó Express** (`apps/dodo-express`) — reservado.
- **Dodó Gestão** (`apps/dodo-gestao`) — reservado.

## Começando

Requisitos: [Node.js 20+](https://nodejs.org) e [pnpm 10](https://pnpm.io) (`npm install -g pnpm`).

```bash
pnpm install
pnpm dev:cartazes      # abre em http://localhost:5173
```

Para colocar em uso no supermercado (build de produção, instalação como aplicativo, atualização),
veja [docs/dodo-cartazes.md](docs/dodo-cartazes.md).

Arquitetura, decisões técnicas e regras de desenvolvimento: [CLAUDE.md](CLAUDE.md).
