/**
 * Partida ao vivo do seu clube (spec, seção 9.1: nível "ao vivo"), com o motor do Prancheta Online.
 * Monta os dois times (cartas + escalação + tática) para o próximo jogo do seu clube.
 * Mesmo jogo + mesmas mudanças do técnico → mesmo resultado (semente do jogo).
 */
import type { Clube, Competicao, Jogador } from "@/lib/tp/data/pacote";
import { hash32 } from "@/lib/tp/rng";
import { PENALIDADE_CURSO, emCurso } from "@/lib/tp/emprego";
import { condicao, desfalque, formaDoTime } from "@/lib/tp/fisico";
import { fisicoEm } from "@/lib/tp/estrutura";
import { cargoAtual, type Dia, type Save } from "@/lib/tp/save/formato";
import { FORMACOES, escalacaoValida, melhorFormacao, type Escalacao } from "@/lib/tp/tatica";
import { estados, proximoJogo, type Jogo } from "@/lib/tp/temporada/motor";
import type { Liga } from "@/lib/tp/temporada/mundo";
import { cartaDe, type BaseCard } from "./carta";
import { simulate, type Change, type MatchResult } from "./engine";
import { pickLeaders, pickSetPieces, type Lineup } from "./lineup";

export type Lado = { clube: Clube; squad: BaseCard[]; lineup: Lineup; ai: boolean; forma?: number };

export type Partida = {
  comp: Competicao;
  jogo: Jogo;
  casa: Lado;
  fora: Lado;
  meu: 0 | 1; // 0 = você joga em casa
  semente: number;
};

/** Escalação no formato do motor (índices no elenco de cartas). Capitão e batedores: o escolhido se está no XI; senão o automático. */
function lineupDe(squad: BaseCard[], e: Escalacao): Lineup {
  const idx = new Map(squad.map((c, i) => [c.id, i]));
  const xi = e.xi.map((id) => idx.get(id) ?? -1);
  // vaga sem jogador (não deve acontecer): completa com quem sobrou
  const sobra = squad.map((_, i) => i).filter((i) => !xi.includes(i));
  for (let k = 0; k < xi.length; k++) if (xi[k] < 0) xi[k] = sobra.shift() ?? 0;
  const auto = { ...pickLeaders(xi, squad), ...pickSetPieces(xi, squad) };
  const escolhido = (id: number | undefined, padrao: number) => {
    const i = id ? idx.get(id) : undefined;
    return i !== undefined && xi.includes(i) ? i : padrao;
  };
  return {
    formation: e.formacao,
    xi,
    posture: e.postura,
    marking: e.marcacao,
    passing: e.passe ?? 1,
    captain: escolhido(e.capitao, auto.captain),
    penalty: escolhido(e.penalti, auto.penalty),
    freeKick: escolhido(e.falta, auto.freeKick),
    corners: escolhido(e.escanteio, auto.corners),
    line: e.linha ?? 1,
    width: e.amplitude ?? 1,
    tempo: e.ritmo,
  };
}

function lado(clube: Clube, elenco: Jogador[], temporada: number, meu: boolean, save: Save, data: Dia, comp: string, clubes: Liga["clubes"]): Lado {
  if (meu) {
    // seu clube: lesionados e suspensos ficam de fora; cada um entra com a condição que tem; moral e treino na forma
    const f = fisicoEm(save, clubes, data);
    const aptos = elenco.filter((j) => !desfalque(f, j.id, data, comp));
    const squad = aptos.map((j) => ({ ...cartaDe(j, temporada), condicao: condicao(f, j.id) }));
    const e = escalacaoValida(save.escalacao, aptos);
    return { clube, squad, lineup: lineupDe(squad, e), ai: false, forma: formaDoTime(f) * (emCurso(save.carreira, data) ? 1 - PENALIDADE_CURSO : 1) };
  }
  const squad = elenco.map((j) => cartaDe(j, temporada));
  const m = melhorFormacao(elenco);
  return { clube, squad, lineup: lineupDe(squad, { ...m, postura: 2, marcacao: 1, ritmo: 1 }), ai: true };
}

/** O próximo jogo do seu clube, pronto para o motor (null se não há mais jogos). */
export function proximaPartida(save: Save, liga: Liga): Partida | null {
  const meuId = cargoAtual(save)?.clube;
  if (!meuId) return null;
  const es = estados({ ...liga.mundo, resultados: save.resultados });
  const p = proximoJogo(es, meuId);
  if (!p) return null;
  const meu: 0 | 1 = p.jogo.casa === meuId ? 0 : 1;
  const casa = lado(liga.clubes.get(p.jogo.casa)!, liga.elencos.get(p.jogo.casa) ?? [], save.temporada, meu === 0, save, p.jogo.data, p.comp.id, liga.clubes);
  const fora = lado(liga.clubes.get(p.jogo.fora)!, liga.elencos.get(p.jogo.fora) ?? [], save.temporada, meu === 1, save, p.jogo.data, p.comp.id, liga.clubes);
  return { comp: p.comp, jogo: p.jogo, casa, fora, meu, semente: hash32(`${save.semente}:${save.temporada}:aovivo:${p.comp.id}:${p.jogo.i}`) };
}

/** Roda o motor para a partida com as mudanças feitas pelo técnico até agora. */
export function jogar(p: Partida, changes: Change[] = []): MatchResult {
  return simulate({
    seed: p.semente,
    home: { name: p.casa.clube.nome, short: p.casa.clube.sigla, squad: p.casa.squad, lineup: p.casa.lineup, ai: p.casa.ai, forma: p.casa.forma },
    away: { name: p.fora.clube.nome, short: p.fora.clube.sigla, squad: p.fora.squad, lineup: p.fora.lineup, ai: p.fora.ai, forma: p.fora.forma },
    changes,
  });
}

export { FORMACOES };
