# Dodó Cartazes

Criação e impressão de cartazes de preços do Comercial Dodó. Funciona no navegador e como PWA (offline).

- Uso, execução, testes e atualização: [../../docs/dodo-cartazes.md](../../docs/dodo-cartazes.md)
- Arquitetura e regras: [../../CLAUDE.md](../../CLAUDE.md)

Estrutura:

```
src/
├── App.tsx                 abas Criar cartaz / Histórico, carregamento das fontes
├── components/             Editor, Preview, FormatPicker, PosterForm, HistoryView…
├── state/editor.ts         estado da tela (reducer) usando as operações do @dodo/cartazes-core
└── services/               fontes, histórico (IndexedDB), rascunho, download, impressão
e2e/run.mjs                 teste ponta a ponta com Playwright
scripts/make-icons.mjs      gera os ícones PNG do PWA
```
