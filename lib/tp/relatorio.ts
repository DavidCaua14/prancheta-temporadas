/**
 * Relatório do adversário antes do jogo: formação provável (o rival escala como a IA da partida ao vivo:
 * melhorFormacao), força por setor contra a sua, forma recente, posição na tabela, os mais perigosos
 * e dicas de tática a partir dos atributos das cartas.
 */
import type { Clube, Competicao, Jogador } from "@/lib/tp/data/pacote";
import type { Dia, Save } from "@/lib/tp/save/formato";
import { cartaDe } from "@/lib/tp/sim/carta";
import { FORMACOES, forcaDaEscalacao, melhorFormacao, type Escalacao, type ForcaSetores, type Formacao } from "@/lib/tp/tatica";
import type { EstadoCompeticao, Jogo } from "@/lib/tp/temporada/motor";
import type { Liga } from "@/lib/tp/temporada/mundo";

export type Perigoso = { j: Jogador; papel: string; atributo: string; valor: number };

export type Relatorio = {
  clube: Clube;
  comp: Competicao;
  data: Dia;
  emCasa: boolean; // você joga em casa
  formacao: Formacao;
  forca: ForcaSetores;
  minha: ForcaSetores;
  forma: ("V" | "E" | "D")[]; // últimos 5 jogos, o mais recente no fim
  posicao: { pos: number; total: number; pts: number } | null;
  perigosos: Perigoso[];
  dicas: string[];
};

const at = (c: ReturnType<typeof cartaDe>, k: string) => c.stats.find((s) => s.label === k)?.value ?? 0;
const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

export function relatorioAdversario(save: Save, liga: Liga, es: EstadoCompeticao[], meu: number, prox: { comp: Competicao; jogo: Jogo }, minhaEsc: Escalacao): Relatorio | null {
  const rival = prox.jogo.casa === meu ? prox.jogo.fora : prox.jogo.casa;
  const clube = liga.clubes.get(rival);
  if (!clube) return null;
  const elenco = liga.elencos.get(rival) ?? [];
  const m = melhorFormacao(elenco);
  const formacao = FORMACOES[m.formacao];
  const porId = new Map(elenco.map((j) => [j.id, j]));
  const xi = m.xi.map((id) => porId.get(id)).filter((j): j is Jogador => !!j);
  const forca = forcaDaEscalacao(formacao, m.xi.map((id) => porId.get(id)));
  const meus = new Map((liga.elencos.get(meu) ?? []).map((j) => [j.id, j]));
  const minha = forcaDaEscalacao(FORMACOES[minhaEsc.formacao], minhaEsc.xi.map((id) => meus.get(id)));

  // forma recente: todos os jogos dele com placar, em qualquer competição
  const jogos: { data: Dia; r: "V" | "E" | "D" }[] = [];
  for (const e of es)
    for (const g of e.jogos) {
      const p = e.placares[g.i];
      if (!p || (g.casa !== rival && g.fora !== rival)) continue;
      const [a, b] = g.casa === rival ? p : [p[1], p[0]];
      jogos.push({ data: g.data, r: a > b ? "V" : a === b ? "E" : "D" });
    }
  const forma = jogos.sort((a, b) => a.data - b.data).slice(-5).map((x) => x.r);

  // posição: na tabela da competição do jogo (ou do grupo em que ele está)
  const e = es.find((x) => x.comp.id === prox.comp.id);
  let posicao: Relatorio["posicao"] = null;
  const tabelas = e ? (e.classificacao.length ? [e.classificacao] : e.tabelas.map((t) => t.linhas)) : [];
  for (const t of tabelas) {
    const k = t.findIndex((l) => l.clube === rival);
    if (k >= 0 && t[k].j > 0) posicao = { pos: k + 1, total: t.length, pts: t[k].pts };
  }

  // perigosos: os 3 de linha com o melhor atributo de ataque (finalização, drible, velocidade ou passe)
  const cartas = new Map(xi.map((j) => [j.id, cartaDe(j, save.temporada)]));
  const papel = (j: Jogador) => (j.posicao === "ATA" ? "centroavante" : j.posicao === "PD" || j.posicao === "PE" ? "ponta" : j.posicao === "MEI" ? "meia" : j.posicao === "MC" || j.posicao === "VOL" ? "volante/meio" : j.posicao === "ZAG" ? "zagueiro" : "lateral");
  const perigosos = xi
    .filter((j) => j.posicao !== "GOL")
    .map((j) => {
      const c = cartas.get(j.id)!;
      const [atributo, valor] = (["FIN", "DRI", "VEL", "PAS"] as const).map((k) => [k, at(c, k)] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
      return { j, papel: papel(j), atributo, valor };
    })
    .sort((a, b) => b.valor - a.valor || b.j.geral - a.j.geral)
    .slice(0, 3);

  // dicas
  const dicas: string[] = [];
  const zagas = xi.filter((j) => j.posicao === "ZAG").map((j) => at(cartas.get(j.id)!, "VEL"));
  const laterais = xi.filter((j) => j.posicao === "LD" || j.posicao === "LE").map((j) => cartas.get(j.id)!.overall);
  const ataque = xi.filter((j) => ["ATA", "PD", "PE"].includes(j.posicao)).map((j) => at(cartas.get(j.id)!, "VEL"));
  if (forca.ata >= minha.def + 4) dicas.push("O ataque deles é melhor que a sua defesa: linha recuada ou postura defensiva seguram mais.");
  if (forca.mei >= minha.mei + 4) dicas.push("O meio deles manda no jogo: contra-ataque com ligação direta pode ser o caminho.");
  else if (minha.mei >= forca.mei + 4) dicas.push("Seu meio é melhor: toque curto e posse de bola cansam o rival.");
  if (zagas.length && media(zagas) < 55) dicas.push("Zaga lenta: atacantes rápidos e ligação direta castigam.");
  if (ataque.length && media(ataque) >= 68) dicas.push("Atacantes rápidos: cuidado com linha adiantada, sobra espaço nas costas.");
  if (laterais.length && media(laterais) < forca.geral - 4) dicas.push("Laterais fracos: jogo pelas pontas deve render.");
  if (minha.geral >= forca.geral + 6) dicas.push("Você é favorito: pressão alta para resolver cedo.");
  else if (forca.geral >= minha.geral + 6) dicas.push("Eles são favoritos: segure o jogo e aposte nas bolas paradas.");
  if (!dicas.length) dicas.push("Jogo parelho: a tática padrão serve, os detalhes decidem.");

  return { clube, comp: prox.comp, data: prox.jogo.data, emCasa: prox.jogo.casa === meu, formacao, forca, minha, forma, posicao, perigosos, dicas: dicas.slice(0, 3) };
}
