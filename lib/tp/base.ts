/**
 * Base e jovens (spec, seções 10.7 e 10.8):
 *  - investimento na base (baixo/médio/alto): custa por mês e define a turma que chega na temporada seguinte;
 *  - evolução pelos jogos: no seu clube, quem joga cresce mais (jovem encostado estagna) e o treino pesa;
 *  - aposentadoria a partir dos 34 anos.
 * O save guarda o investimento e, por temporada encerrada, os jogos de cada jogador do seu clube.
 */
import type { Save } from "@/lib/tp/save/formato";
import { treinoMedio } from "@/lib/tp/fisico";

/** treino: o marcado na virada; media: treino médio da temporada em décimos (0–20; ausente = save antigo, vale `treino`). */
export type AnoDeBase = { ano: number; invest: number; treino: number; media?: number; partidas: number; jogos: Record<number, number> };
export type BaseSave = { invest: number; anos: AnoDeBase[] };

export const NIVEIS_BASE = [
  { nome: "Baixo", texto: "3 jovens por ano, mais crus.", custo: 0, qtd: 3, geral: -1, potencial: -4 },
  { nome: "Médio", texto: "4 jovens por ano.", custo: 0.02, qtd: 4, geral: 0, potencial: 0 },
  { nome: "Alto", texto: "5 jovens por ano, com mais chance de craque.", custo: 0.05, qtd: 5, geral: 2, potencial: 8 },
] as const;

/** Sem bloco no save (carreira antiga): investimento médio, sem histórico de jogos. */
export const baseDe = (s: Save): BaseSave => s.base ?? { invest: 1, anos: [] };

/** Investimento que formou a turma que chega no começo de `ano` (o da temporada anterior). */
export function investQueFormou(s: Save, ano: number): number {
  const b = baseDe(s);
  if (ano > s.temporada) return b.invest;
  return b.anos.find((a) => a.ano === ano - 1)?.invest ?? 1;
}

/**
 * Empurrão na evolução de um jogador do seu clube pela temporada que passou: fatia dos jogos que ele disputou
 * e o treino. null = sem registro (carreira antiga): evolução normal.
 */
export function empurraoPorJogos(h: AnoDeBase | undefined, id: number, idade: number): number | null {
  if (!h || !h.partidas) return null;
  const fatia = Math.min(1, (h.jogos[id] ?? 0) / h.partidas);
  const treino = (h.media ?? h.treino * 10) / 10 - 1; // média do ano: −1 leve … +1 forte
  if (idade <= 23) return (fatia - 0.3) * 2.5 + treino * 0.6;
  if (idade <= 29) return (fatia - 0.3) * 1 + treino * 0.3;
  return treino * -0.3 + (fatia > 0.5 ? 0.2 : 0); // veterano: treino forte desgasta, jogar mantém o ritmo
}

/** Chance de pendurar as chuteiras no fim da temporada (idade já completada no ano que começa). */
export function chanceAposentar(idade: number, geral: number): number {
  if (idade < 34) return 0;
  if (idade >= 41) return 1;
  const base = [0.12, 0.25, 0.42, 0.6, 0.75, 0.88, 0.95][idade - 34];
  return Math.min(1, base + (geral < 50 ? 0.15 : 0) - (geral >= 75 ? 0.1 : 0));
}

/** Jogos de cada jogador do seu clube na temporada (titular ou saindo do banco), a partir do físico. */
export function jogosDaTemporada(s: Save): Record<number, number> {
  const out: Record<number, number> = {};
  for (const [id, e] of Object.entries(s.fisico?.jogadores ?? {})) {
    const n = (e.tit ?? 0) + (e.ent ?? 0);
    if (n) out[+id] = n;
  }
  return out;
}

/** Fecha a temporada da base (na virada): guarda investimento, treino e jogos. */
export function fecharAnoDaBase(s: Save): BaseSave {
  const b = baseDe(s);
  const ano: AnoDeBase = { ano: s.temporada, invest: b.invest, treino: s.fisico?.treino ?? 1, media: treinoMedio(s.fisico), partidas: s.fisico?.partidas ?? 0, jogos: jogosDaTemporada(s) };
  return { invest: b.invest, anos: [...b.anos.filter((a) => a.ano !== s.temporada), ano] };
}
