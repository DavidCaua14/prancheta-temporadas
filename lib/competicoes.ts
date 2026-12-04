/**
 * Campeonatos do Prancheta Temporadas com o logo (public/competicoes/<id>.webp, gerado por
 * scripts/build-competicoes.mjs a partir de data-src/competicoes). Os logos pertencem às entidades
 * organizadoras (CBF, Conmebol e federações estaduais). Mato-Grossense e Rondoniense usam um emblema
 * desenhado para o jogo (não há logo oficial público).
 */

export type GrupoCompeticao = "nacional" | "copa" | "estadual";
export type CompeticaoVitrine = { id: string; nome: string; curto: string; grupo: GrupoCompeticao; uf?: string; escuro?: boolean };

export const logoCompeticao = (id: string) => `/competicoes/${id}.webp`;

const e = (uf: string, curto: string, nome = curto): CompeticaoVitrine => ({ id: `est-${uf.toLowerCase()}`, nome, curto, grupo: "estadual", uf });

export const COMPETICOES: CompeticaoVitrine[] = [
  { id: "br-a", nome: "Brasileirão Série A", curto: "Série A", grupo: "nacional" },
  { id: "br-b", nome: "Brasileirão Série B", curto: "Série B", grupo: "nacional", escuro: true },
  { id: "br-c", nome: "Brasileirão Série C", curto: "Série C", grupo: "nacional" },
  { id: "br-d", nome: "Brasileirão Série D", curto: "Série D", grupo: "nacional" },
  { id: "cdb", nome: "Copa do Brasil", curto: "Copa do Brasil", grupo: "copa" },
  { id: "lib", nome: "Copa Libertadores", curto: "Libertadores", grupo: "copa" },
  { id: "sula", nome: "Copa Sul-Americana", curto: "Sul-Americana", grupo: "copa" },
  e("AC", "Acreano"),
  e("AL", "Alagoano"),
  e("AP", "Amapaense"),
  { ...e("AM", "Barezão", "Amazonense (Barezão)"), escuro: true },
  e("BA", "Baianão"),
  e("CE", "Cearense"),
  e("DF", "Candangão", "Brasiliense (Candangão)"),
  e("ES", "Capixaba"),
  e("GO", "Goianão"),
  e("MA", "Maranhense"),
  e("MT", "Mato-Grossense"),
  e("MS", "Sul-Mato-Grossense"),
  e("MG", "Mineiro"),
  e("PA", "Parazão"),
  e("PB", "Paraibano"),
  e("PR", "Paranaense"),
  e("PE", "Pernambucano"),
  e("PI", "Piauiense"),
  e("RJ", "Carioca"),
  e("RN", "Potiguar"),
  e("RS", "Gauchão"),
  e("RO", "Rondoniense"),
  e("RR", "Roraimense"),
  e("SC", "Catarinense"),
  e("SP", "Paulistão"),
  e("SE", "Sergipano"),
  e("TO", "Tocantinense"),
];

/** Séries e copas são femininas ("na Série D", "da Libertadores"); estaduais, masculinos ("no Paulistão"). */
export const feminina = (id: string) => /^(br-|cdb$|lib$|sula$)/.test(id);
export const na = (id: string) => (feminina(id) ? "na" : "no");
export const da = (id: string) => (feminina(id) ? "da" : "do");
/** "na 2ª fase", "nas quartas de final", "no mata-mata". */
export const naFase = (f: string) => `${/^(quartas|oitavas)/i.test(f) ? "nas" : /^mata/i.test(f) ? "no" : "na"} ${f.toLowerCase()}`;
