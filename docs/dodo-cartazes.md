# Dodó Cartazes — uso, testes e atualização

## Como o funcionário usa

1. Escolha **PAPEL BRANCO** ou **PAPEL AMARELO** (a cor da folha que está na impressora).
2. Escolha **COM OFERTA** ou **SEM OFERTA**.
3. Escolha o **formato** (folha inteira, meia folha ou quatro partes).
4. Digite **nome**, **preço** (só números: `499` vira `4,99`), **unidade** e, se quiser, a informação complementar.
5. Em formatos com mais de um espaço, escolha **Mesmo produto em todos** ou **Produtos diferentes**
   e toque no espaço desejado na pré-visualização para editá-lo. Ações: Editar, Duplicar, Limpar,
   Trocar posição (toque no espaço de destino) e Repetir em todos.
6. **IMPRIMIR** (ou **BAIXAR PDF**). **SALVAR** guarda a folha no **Histórico**.

No diálogo de impressão escolha papel **A4** e escala **100% / Tamanho real**. O app já configura a página
sem margens do navegador, então não aparecem URL, data nem cabeçalho.

## Executar

```bash
pnpm install
pnpm dev:cartazes        # desenvolvimento: http://localhost:5173 (e o IP da máquina na rede)
pnpm build:cartazes      # gera apps/dodo-cartazes/dist (arquivos estáticos)
pnpm preview:cartazes    # serve o build: http://localhost:4173
```

A pasta `apps/dodo-cartazes/dist` é um site estático: pode ser publicada em qualquer servidor web
(IIS no servidor Windows do supermercado, Nginx, Netlify, Vercel, GitHub Pages…). Os caminhos são relativos,
então funciona também em subpastas.

## Instalar como aplicativo (PWA)

A instalação exige **HTTPS** (ou `localhost`).
- **Windows/macOS (Chrome ou Edge):** ícone de instalar na barra de endereço → Instalar.
- **Android (Chrome):** menu ⋮ → Instalar aplicativo / Adicionar à tela inicial.
- **iPhone/iPad (Safari):** Compartilhar → Adicionar à Tela de Início.

Depois do primeiro acesso, o app funciona **offline** (interface, fontes e geração de PDF ficam em cache).
O histórico fica salvo no próprio navegador de cada aparelho (IndexedDB).

## Testar

```bash
pnpm test                # unitários: máscara de preço, armazenamento, formatos, diagramação, PDF, editor
pnpm typecheck
pnpm build:cartazes && pnpm preview:cartazes   # em um terminal
pnpm --filter @dodo/cartazes test:e2e          # em outro: fluxo completo no Chromium
# SHOTS=./capturas pnpm --filter @dodo/cartazes test:e2e   salva capturas de tela
```

O teste de diagramação gera todas as combinações de formato × oferta × nomes curtos/longos/acentuados ×
preços × unidades e verifica que nenhum texto sai do cartaz nem se sobrepõe a outro.
O e2e cobre: máscara, maiúsculas, papel, oferta (geral e individual), todos os formatos, quatro produtos,
duplicar/limpar/trocar/repetir, linhas de corte, PDF A4 de uma página, documento de impressão,
histórico (salvar, pesquisar, editar preço, duplicar, baixar PDF, excluir, abrir no editor), rascunho
e telas de celular e tablet.

## Atualizar

- **Código:** altere, rode os testes, `pnpm build:cartazes` e publique a pasta `dist` no servidor.
- **Aparelhos:** o service worker atualiza sozinho (`autoUpdate`); a nova versão vale na próxima abertura do app.
- **Visual do cartaz:** edite `packages/cartazes-core/src/template.ts` (cores, margens, proporções).
- **Ícones:** edite `apps/dodo-cartazes/public/favicon.svg` e rode `pnpm --filter @dodo/cartazes icons`.
