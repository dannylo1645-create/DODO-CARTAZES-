# CLAUDE.md — Comercial Dodó

Instruções permanentes para qualquer sessão do Claude Code neste repositório.
Leia este arquivo inteiro antes de alterar código. Converse com o usuário em **português do Brasil**.

## O projeto

Ecossistema de aplicativos próprios do supermercado **Comercial Dodó — Atacado e Varejo**:

| App | Pasta | Status |
| --- | --- | --- |
| **Dodó Cartazes** — criação e impressão de cartazes de preços e ofertas | `apps/dodo-cartazes` | ✅ v0.1 funcional |
| **Dodó Express** — atalhos de hortifrúti e açougue para os caixas | `apps/dodo-express` | ✅ v1.3, em uso no PDV |
| **Dodó Gestão** — administração, operações e assistente Claude | `apps/dodo-gestao` | ⏸ reservado |

**Regra:** não desenvolva, instale dependências nem crie serviços para o Dodó Gestão
até o usuário fornecer os requisitos. A pasta dele contém apenas um README.

**Dados do mercado:** o repositório e o site são públicos. Nunca coloque produtos, códigos ou preços reais no código,
nos testes ou na documentação. A tabela do Dodó Express fica nos arquivos do projeto e só vai dentro do instalador.

## Arquitetura (monorepo pnpm)

```
comercial-dodo/
├── apps/
│   ├── dodo-cartazes/        React + Vite + PWA (interface do Dodó Cartazes)
│   ├── dodo-express/         programa de Windows em C#/.NET (não é PWA); ver o README da pasta
│   └── dodo-gestao/          reservado
├── packages/
│   ├── types/                @dodo/types — tipos compartilhados (Poster, Sheet, UnitCode…)
│   ├── shared/               @dodo/shared — dinheiro (centavos/máscara), ids, Repository (IndexedDB/memória)
│   ├── ui/                   @dodo/ui — identidade visual (tokens CSS azul/branco + destaque por app)
│   └── cartazes-core/        @dodo/cartazes-core — motor dos cartazes, SEM interface
├── services/
│   └── print-service/        contrato do futuro serviço de impressão no servidor Windows (não implementado)
├── docs/                     documentação de uso, testes e decisões
├── CLAUDE.md
└── README.md
```

- Pacotes internos são **TypeScript-fonte** (`exports` apontam para `src/index.ts`); não há etapa de build
  dos pacotes — o Vite/Vitest de cada app compila tudo. Dependência interna = `"workspace:*"`.
- Cada app é independente (build, deploy e versão próprios), mas reutiliza `packages/*`.
- Exceção: o Dodó Express é C# (WinForms, .NET Framework 4.6.2), fora do pnpm, porque precisa de atalho global e de digitar no PDV.
- Novos apps devem usar a mesma stack (Vite + React + TypeScript, PWA quando fizer sentido),
  importar `@dodo/ui/tokens.css` + `@dodo/ui/base.css` e escolher sua cor de destaque em `tokens.css`.

## Decisões técnicas

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Gerenciador | pnpm workspaces (`pnpm-workspace.yaml`) | monorepo leve, sem ferramentas extras |
| Interface | React 19 + Vite 8 + TypeScript 5.9, CSS puro | leve, rápido, sem framework de UI pesado |
| PWA | `vite-plugin-pwa` (generateSW, autoUpdate) | instalação em PC/celular/tablet e uso offline |
| Dinheiro | sempre **centavos inteiros** (`Cents`) | evita erro de ponto flutuante |
| Diagramação | `layoutSheet()` gera operações de desenho em **mm** | mesma fonte de verdade para tela, impressão e PDF |
| Medição de texto | tabelas de largura das próprias fontes via jsPDF + `glyph-metrics.json` | pré-visualização e PDF idênticos |
| PDF | jsPDF, vetorial, fontes TTF embutidas, A4 real | sem perda de qualidade, 100% local, sem API paga |
| Impressão | aba nova (só o cartaz, diálogo abre sozinho; quadro invisível se o pop-up for bloqueado) com SVG em tamanho físico e `@page { size: A4 <orientação>; margin: 0 }` | sem cabeçalhos/URLs/datas do navegador; iOS abre o PDF |
| Fontes | Anton (OFL) e Roboto Condensed Bold (Apache 2.0) em `packages/cartazes-core/fonts` | gratuitas, offline |
| Armazenamento | `Repository<T>` em `@dodo/shared`; hoje `IndexedDbRepository` | troca futura por banco compartilhado sem mexer na UI |
| Rascunho | `localStorage` (`dodo-cartazes:rascunho`) | não perde o trabalho ao recarregar |

## Dodó Cartazes — onde mexer

- **Visual do cartaz (modelo provisório):** `packages/cartazes-core/src/template.ts`. Cores, amarelo impresso
  (fixo, `#FFE100`), margens, proporções. Quando chegarem as **imagens de referência** do supermercado,
  ajuste este arquivo (e, se preciso, `layout.ts`). Não adicione logotipo, slogan ou bordas sem pedido.
- **Formatos de folha:** `packages/cartazes-core/src/formats.ts` (A4 210 × 297 mm; meia folha; 4 partes 148,5 × 105 mm).
- **Regras de diagramação:** `packages/cartazes-core/src/layout.ts` (auto-ajuste do nome em 1–2 linhas, preço com
  R$ reduzido, centavos menores, unidade, OFERTA opcional, nada sai da área impressa).
- **Operações (duplicar, trocar, limpar, repetir…):** `packages/cartazes-core/src/sheet.ts` — funções puras.
- **Comandos para o futuro assistente Claude:** `packages/cartazes-core/src/commands.ts` (`buildSheet`, `CARTAZES_COMMANDS`).
- **Impressão:** contrato em `packages/cartazes-core/src/print.ts`; provedores em `apps/dodo-cartazes/src/services/print/`
  (`browser.ts` ativo, `local-server.ts` stub desativado). Contrato HTTP futuro em `services/print-service/README.md`.
- **Corretor de acentos:** `packages/shared/src/accents.ts` (lista de palavras; campo `SmartInput` no app).
- **Histórico:** `apps/dodo-cartazes/src/services/history.ts` (IndexedDB `dodo-cartazes` / store `historico`).
- **Interface:** `apps/dodo-cartazes/src/components/*`, estado em `src/state/editor.ts`, estilos em `src/styles.css`.

### Regras de negócio que não podem quebrar

1. Papel BRANCO = cartaz sem fundo (não imprime amarelo; pedido do usuário em 15/12/2026). Papel AMARELO = imprime o amarelo fixo
   por cima (margens continuam amarelas). A cor do papel em si só aparece na pré-visualização, nunca no PDF/impressão.
1b. Linhas de corte: Sem, Só do meio (divisões da folha) ou Em toda a volta (padrão: divisões + laterais de cada cartaz). O título escolhido no topo aplica a todos os produtos (zera escolhas individuais).
2. Amarelo impresso tem tonalidade fixa — **sem** controles de intensidade/saturação/opacidade.
3. Espaço vazio **não recebe tinta** (nem fundo amarelo).
4. Título do cartaz: OFERTA, PROMOÇÃO, NOVIDADE ou SEM TÍTULO (`Headline` em `@dodo/types`; campo `offer` do cartaz e `headline` da folha).
   Sem título, o espaço é redistribuído (nome e preço crescem). Cada produto pode ter o seu título.
5. Unidade não vem pré-escolhida (`unit: null`): o funcionário escolhe em cada produto. "UN" aparece como **UND**.
5a. Tamanho por parte: o usuário toca no título, nome, preço ou frase **dentro da prévia** (`SlotLayout.parts`) e usa + / − (`Poster.scale`, passos de 10%, 50%–200%, `scalePart`/`resetScale`). Preço acima de 100% tira espaço das outras partes. `priceSize` (Normal/Grande/Gigante) ficou só como dado legado (padrão Grande), sem botão na tela.
5f. Explosão no preço por produto (`Poster.burst`: off/yellow/red): estrela (`poly` DrawOp) atrás do preço; o preço encolhe para caber na elipse interna (`BURST_INNER`); cores em `template.burst` (vermelha = preço branco).
5e. Nome do produto aceita quebra de linha manual (`\n`, até 3 linhas): Enter no campo ou botão "descer" (`breakNameAt` quebra no cursor; `joinNameLines` desfaz). Listas e busca usam `nameOneLine`.
5b. Título de cima pode ser escrito à mão (`headline: 'custom'` + `headlineCustom`), na folha ou por produto.
5c. Aba **Cartaz livre**: `Poster.kind = 'free'` com `lines` (texto, fonte display/body/marker, cor, tamanho P/M/G).
5d. **Salvos** (store `historico` do banco `dodo-cartazes`, nome antigo mantido) = SALVAR e NOVO. **Histórico** (banco `dodo-cartazes-impressos`) = cópia fiel automática
   de cada impressão/PDF, 30 últimos; abrir cria uma cópia para editar. Rascunhos por aba no localStorage. Nome sempre em MAIÚSCULAS; máscara de preço estilo caixa (499 → 4,99).
6. Nenhum texto pode sair da área do cartaz ou sobrepor outro (há teste automatizado cobrindo todos os formatos).
7. Geração 100% local: sem IA, sem API paga, funcionando offline depois do primeiro acesso.
8. Lógica de cartaz fica no `@dodo/cartazes-core` (sem React/DOM), para poder ser exposta por API no futuro.

## Comandos

```bash
pnpm install                    # instalar tudo (Node ≥ 20, pnpm 10)
pnpm dev:cartazes               # desenvolvimento em http://localhost:5173
pnpm build:cartazes             # build de produção em apps/dodo-cartazes/dist
pnpm preview:cartazes           # servir o build em http://localhost:4173
pnpm --filter @dodo/cartazes build:standalone  # UM arquivo HTML (dist-standalone) que abre com dois cliques, offline
pnpm test                       # testes unitários de todos os pacotes (Vitest)
pnpm typecheck                  # checagem de tipos
pnpm --filter @dodo/cartazes test:e2e   # teste ponta a ponta (precisa do preview rodando)
pnpm --filter @dodo/cartazes icons      # regerar ícones PWA a partir de public/favicon.svg
```

Sempre rode `pnpm test`, `pnpm typecheck` e o e2e antes de entregar mudanças no Dodó Cartazes.

## Dodó Express — regras que não podem quebrar

1. Nunca enviar Enter ao PDV, nem deixar vazar o Enter/ESC usado na janela (espera as teclas soltarem antes de devolver o foco).
2. Só digitar se a janela **e** o campo de antes voltaram ao foco; senão, avisar com o código e não digitar.
3. Cursor antes do primeiro número (`|222`), para o operador digitar `2*`.
4. Código é texto, único entre as duas categorias, inclusive inativos. Pendentes nunca aparecem no caixa.
5. Atualizar o programa não altera o cadastro; só completa fotos que faltam e renova as que vieram de instalador antigo.
6. Produto sem foto mostra a inicial, nunca a foto de outro produto. KG/UND ainda não aparece no caixa (pedido do usuário em 23/12/2026).

7. O programa roda como administrador (o PDV também roda). Nunca executar atualização sem conferir a assinatura; chave privada e `rede.json` nunca entram no repositório.

Comandos e arquitetura: `apps/dodo-express/README.md`. O teste ponta a ponta só roda no Windows (GitHub Actions).

## Próximas etapas previstas (aguardando requisitos do usuário)

- Ajustar o modelo visual com as imagens de referência dos cartazes do supermercado.
- Integração com a impressora A4 do servidor local Windows (`services/print-service`).
- Banco de dados compartilhado entre os apps (nova implementação de `Repository`).
- Autenticação/cadastro de funcionários (não existe hoje, de propósito).
- Dodó Express: tela de toque e KG/UND no caixa.
- Dodó Gestão (incluindo o assistente Claude usando `commands.ts`).
