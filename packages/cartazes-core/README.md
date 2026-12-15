# @dodo/cartazes-core

Motor do Dodó Cartazes, sem interface gráfica (roda no navegador e no Node).

```ts
import { buildSheet, createPosterEngine } from '@dodo/cartazes-core';

const engine = createPosterEngine({ display: antonTtf, body: robotoCondensedBoldTtf });
const sheet = buildSheet({ format: 'quarters', products: [
  { name: 'tomate', price: '4,99' }, { name: 'cebola', price: '5,99' },
]});
engine.svg(sheet, { mode: 'preview' }); // pré-visualização (com cor do papel)
engine.pdfBytes(sheet);                 // PDF A4 vetorial
```

- `formats.ts` formatos A4 · `template.ts` modelo visual provisório · `layout.ts` diagramação em mm
- `sheet.ts` operações puras · `svg.ts` / `pdf.ts` saídas · `commands.ts` entrada para o futuro assistente
- `glyph-metrics.json` alturas reais dos glifos (gerado a partir das fontes; regenerar se trocar a fonte)
