/**
 * Corretor de acentos para cartazes de supermercado.
 * Quem digita rápido costuma escrever sem acento (MACA, FEIJAO, ACUCAR).
 * Esta lista restaura a acentuação de palavras comuns. Para incluir palavras,
 * basta acrescentar na lista abaixo (em minúsculas, com acento).
 * Palavras ambíguas (e/é, esta/está, pera/pêra) ficam de fora de propósito.
 */
const WORDS = `
maçã maçãs mamão mamões melão melões limão limões feijão arroz açúcar café pão pães pãozinho
tomate cebola alho batata cenoura chuchu abóbora abobrinha pimentão pimentões repolho brócolis couve-flor
alface rúcula agrião espinafre salsão coentro cebolinha hortelã manjericão orégano gengibre mandioca
aipim inhame jiló quiabo maxixe vagem beterraba pepino berinjela milho ervilha lentilha grão-de-bico
banana laranja tangerina mexerica uva manga abacaxi mamão maracujá melancia morango pêssego ameixa
pera kiwi caqui goiaba acerola caju açaí coco graviola pitaya romã figo jabuticaba
carne bovina suína suíno frango peito coxa sobrecoxa asa filé filés alcatra picanha maminha fraldinha
patinho acém músculo costela cupim contrafilé lagarto coxão cochão linguiça calabresa toscana bisteca
lombo pernil paleta toucinho bacon salsicha presunto apresuntado mortadela salame peru chester
tilápia sardinha atum salmão camarão bacalhau merluza pescada peixe peixes
queijo muçarela mussarela prato requeijão manteiga margarina iogurte coalhada nata creme leite
ovo ovos dúzia bandeja pacote caixa garrafa lata fardo unidade unidades quilo gramas litro litros
óleo azeite vinagre sal macarrão farinha fubá polvilho tapioca biscoito bolacha chocolate achocolatado
refrigerante suco água cerveja vinho energético guaraná isotônico chá
sabão detergente amaciante desinfetante água sanitária álcool esponja papel higiênico guardanapo
shampoo condicionador sabonete desodorante creme dental escova absorvente fralda fraldas
promoção promoções oferta ofertas novidade novidades preço preços liquidação queima especial
não até só já também você vocês estão são será válido válida válidos válidas
último última últimos últimas grátis brinde leve pague compre ganhe cada mês hoje amanhã
sábado domingo segunda terça quarta quinta sexta feira semana
fresquinho fresquinha fresquinhos fresquinhas fresco fresca saboroso saborosa
nacional importado orgânico orgânica orgânicos integral light diet zero tradicional
temperado temperada congelado congelada resfriado resfriada defumado defumada
família econômica econômico pequeno pequena médio média grande gigante
açougue hortifrúti hortifruti padaria frios mercearia limpeza higiene bebidas
atenção aproveite aproveitem imperdível exclusivo exclusiva disponível estoque
`;

const norm = (w: string) => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const MAP: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const w of WORDS.split(/\s+/).filter(Boolean)) {
    const key = norm(w);
    // só registra quando a forma com acento é diferente (há o que corrigir)
    if (key !== w && !m.has(key)) m.set(key, w);
  }
  return m;
})();

function matchCase(original: string, fixed: string): string {
  if (original === original.toUpperCase()) return fixed.toLocaleUpperCase('pt-BR');
  if (original[0] === original[0].toUpperCase()) return fixed[0].toLocaleUpperCase('pt-BR') + fixed.slice(1);
  return fixed;
}

export interface AccentSuggestion {
  from: string;
  to: string;
}

/** Palavras do texto que têm versão acentuada conhecida. */
export function accentSuggestions(text: string): AccentSuggestion[] {
  const out: AccentSuggestion[] = [];
  const seen = new Set<string>();
  for (const word of text.match(/[\p{L}-]+/gu) ?? []) {
    const fixed = MAP.get(norm(word));
    if (!fixed) continue;
    const to = matchCase(word, fixed);
    if (to === word || seen.has(word)) continue;
    seen.add(word);
    out.push({ from: word, to });
  }
  return out;
}

/** Aplica uma (ou todas) as sugestões ao texto, palavra inteira. */
export function applyAccentFix(text: string, fix?: AccentSuggestion): string {
  const fixes = fix ? [fix] : accentSuggestions(text);
  let s = text;
  for (const f of fixes) {
    s = s.replace(new RegExp(`(?<![\\p{L}-])${f.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}-])`, 'gu'), f.to);
  }
  return s;
}
