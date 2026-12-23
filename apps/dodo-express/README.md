# Dodó Express

Atalhos do hortifrúti e açougue para os computadores dos caixas: o operador busca ou toca no produto e vê o código.

- **Tabela:** nome, código e grupo. Fica só no aparelho (IndexedDB `dodo-express`), nunca no repositório, que é público.
  Entra por colagem do Excel ou por arquivo CSV; "Salvar arquivo para outro caixa" leva a mesma tabela aos demais.
- **Regras da tabela:** `src/catalog.ts` (códigos são texto, linhas com problema bloqueiam a troca).
- **Publicação:** subpasta `express/` do endereço do Dodó Cartazes. O service worker do Cartazes ignora essa subpasta
  (`navigateFallbackDenylist` em `apps/dodo-cartazes/vite.config.ts`).

```bash
pnpm dev:express                          # http://localhost:5174
pnpm build:express && pnpm preview:express # http://localhost:4174
pnpm --filter @dodo/express test:e2e      # com o preview rodando
```
