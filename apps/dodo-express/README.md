# Dodó Express

Programa de Windows que fica em segundo plano e abre uma janela pequena sobre o PDV. O operador acha o produto do
hortifruti (Alt + F) ou do açougue (Alt + C) e o código é digitado no PDV, com o cursor antes do primeiro número.
**Nunca envia Enter.** Não é PWA: atalho global, foco e digitação em outro programa exigem recursos nativos.

## Usar

1. `Alt + F` ou `Alt + C`; digite um pedaço do nome (`FRANG NAT`) ou o código.
2. Setas e `Enter`, ou clique no card. `ESC` fecha sem inserir nada.
3. No PDV aparece `|222`. Um só: `Enter`. Dois: digite `2*` e `Enter`.

Se o foco não voltar ao mesmo campo, nada é digitado e um aviso mostra o código para digitar à mão.

**Administração:** botão direito no ícone perto do relógio > Administração. Produtos, pendentes, configurações
(atalhos, janela, colunas, cards, início com o Windows, PDV simulado) e backup.

## Instalar

Abra `Instalar Dodo Express.exe` em cada caixa (Windows 10/11; pede a confirmação de administrador só na instalação). Como o programa não é assinado, o Windows pode
mostrar "O Windows protegeu o computador": **Mais informações > Executar assim mesmo**. Instalar de novo por cima atualiza sem
apagar o cadastro; desinstalar também não apaga.

**Primeiro teste num caixa:** Administração > Configurações > Abrir o PDV simulado. Depois, no PDV real, sem confirmar a venda.

| Se no PDV real… | Configurações |
| --- | --- |
| nada é digitado e o aviso fala em administrador | o usuário do Windows não é administrador: Abrir como administrador, com a senha de um, a cada logon |
| faltam números | Pausa entre teclas: 20 |
| o cursor não volta para antes do código | Voltar o cursor: Tecla Home |
| Alt + F ou Alt + C já faz algo no PDV | troque o atalho |

## Backup e outros caixas

Administração > Backup > **Salvar catálogo** gera um `.zip` com produtos e fotos. No outro computador, **Abrir catálogo**.
Antes de trocar, o catálogo atual vai para a pasta `backups`. Cada computador tem o seu catálogo: alterações não passam sozinhas.

## Código

| Pasta | O quê |
| --- | --- |
| `src/DodoExpress.Core` | regras sem interface: catálogo (`CatalogService`), pesquisa, armazenamento, pacote `.zip` |
| `src/DodoExpress.App` | janelas, atalhos e digitação (`PdvTarget.cs`) |
| `tests/DodoExpress.Core.Tests` | testes das regras (qualquer sistema) |
| `tests/PdvSimulado` | teste ponta a ponta: PDV falso em outro processo, teclado e mouse reais (só Windows) |
| `instalador` | NSIS e montagem do catálogo inicial |

- **C# / .NET Framework 4.6.2 / Windows Forms:** já vem no Windows 10/11, então o programa tem menos de 200 KB e usa uns 50 MB.
- **Privilégio:** o PDV real roda como administrador e o Windows não deixa um programa comum digitar nele. O instalador cria duas
  tarefas agendadas (`Autostart.cs`) que abrem o Dodó Express no nível mais alto do usuário, sem confirmação a cada vez. O UAC continua
  ligado. Por isso o programa fica em Arquivos de Programas, onde só um administrador troca os arquivos.
- **Dados** em `%LOCALAPPDATA%\ComercialDodo\DodoExpress`: `catalogo.json`, `fotos/categoria/codigo-nome.jpg`, `configuracoes.json`.
  JSON em vez de SQLite porque são poucas centenas de produtos e dispensa biblioteca nativa; a gravação é atômica, com cópia `.bak`.
- **Fotos em JPG**, porque o Windows Forms não lê WebP. Na administração dá para escolher `.webp`, que é convertido.
- **Compartilhar entre caixas no futuro:** outra implementação de `ICatalogStore`. `alteradoEm` já registra cada mudança.
  O Dodó Gestão deve usar o `CatalogService`.

```bash
dotnet test tests/DodoExpress.Core.Tests          # em qualquer sistema
dotnet build src/DodoExpress.App -c Release       # também compila no Mac e no Linux
instalador/gerar.sh PASTA_DO_CATALOGO saida.exe   # precisa de NSIS e Python 3
```

O teste ponta a ponta roda no GitHub (`.github/workflows/dodo-express.yml`) a cada push nesta pasta.

**A tabela real não entra aqui:** o repositório é público. Ela fica nos arquivos do projeto, em `dodo-express/catalogo`
(`produtos.csv`, `pendentes.csv`, `fotos/`, `fotos-anteriores.txt`, `creditos.txt`), e só vai dentro do instalador.

## Pendente

- Testar no PDV real e em tela de toque (o Windows do teste automático não aceitou simular toque).
- As fotos são ilustrações de IA enviadas pelo usuário; conferir variedades e cortes com a mercadoria real.
- KG/UND em destaque no caixa: o campo existe no cadastro, mas a exibição aguarda o usuário.
