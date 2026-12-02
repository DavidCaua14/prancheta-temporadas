/**
 * Ponte entre os jogadores do Temporadas e as "cartas" que o motor de partida do Prancheta Online usa
 * (lib/tp/sim/engine.ts, copiado do online). Mesma receita do online para os 6 atributos: perfil da
 * posição em volta da nota, ajustado para a média ponderada bater com a nota do jogador.
 */
import type { Jogador } from "@/lib/tp/data/pacote";
import { idadeEm, type Posicao } from "@/lib/tp/data/rate";
import { hash32, rng } from "@/lib/tp/rng";

export type Position = Posicao;
export { hash32, rng };

export type BaseCard = {
  key: string;
  seed: number;
  name: string;
  position: Position;
  overall: number;
  level: number;
  age: number;
  foot: "D" | "E";
  stats: { label: string; value: number }[];
  /** false = posição aproximada (só o setor): joga em qualquer vaga do setor sem perder rendimento */
  exata?: boolean;
  /** id do jogador no Temporadas */
  id: number;
  /** condição física (0–100) com que começa a partida; sem isso, 100 */
  condicao?: number;
};

export const FIELD_LABELS = ["VEL", "FIN", "PAS", "DRI", "DEF", "FÍS"];
export const GK_LABELS = ["REF", "POS", "SAÍ", "MÃO", "PÉS", "FÍS"];

/** Offsets em relação à nota e pesos para a média (iguais aos do online). */
export const PROFILES: Record<Position, { off: number[]; w: number[] }> = {
  GOL: { off: [6, 4, 0, 3, -8, 0], w: [0.3, 0.25, 0.15, 0.2, 0.05, 0.05] },
  ZAG: { off: [-6, -18, -4, -12, 8, 6], w: [0.1, 0, 0.1, 0, 0.45, 0.35] },
  LD: { off: [6, -12, 0, -2, 2, 0], w: [0.3, 0, 0.2, 0.15, 0.25, 0.1] },
  LE: { off: [6, -12, 0, -2, 2, 0], w: [0.3, 0, 0.2, 0.15, 0.25, 0.1] },
  VOL: { off: [-4, -10, 2, -4, 6, 4], w: [0.1, 0, 0.3, 0.05, 0.35, 0.2] },
  MC: { off: [0, -4, 6, 2, -4, 0], w: [0.1, 0.1, 0.4, 0.2, 0.1, 0.1] },
  MEI: { off: [2, 2, 6, 6, -14, -6], w: [0.1, 0.2, 0.35, 0.3, 0, 0.05] },
  PD: { off: [8, 2, 0, 6, -16, -6], w: [0.35, 0.2, 0.1, 0.3, 0, 0.05] },
  PE: { off: [8, 2, 0, 6, -16, -6], w: [0.35, 0.2, 0.1, 0.3, 0, 0.05] },
  ATA: { off: [2, 8, -4, 2, -18, 4], w: [0.15, 0.5, 0.05, 0.15, 0, 0.15] },
};

export function weighted(stats: number[], w: number[]) {
  let s = 0;
  let t = 0;
  stats.forEach((v, i) => {
    s += v * w[i];
    t += w[i];
  });
  return s / t;
}

/** Carta do motor a partir de um jogador (sempre a mesma para o mesmo jogador e nota). */
export function cartaDe(j: Jogador, temporada: number): BaseCard {
  const r = rng(hash32(`carta:${j.id}`));
  const prof = PROFILES[j.posicao];
  let raw = prof.off.map((o) => j.geral + o + Math.round((r() - 0.5) * 10));
  const shift = Math.round(j.geral - weighted(raw, prof.w));
  raw = raw.map((v) => Math.min(97, Math.max(15, v + shift)));
  const labels = j.posicao === "GOL" ? GK_LABELS : FIELD_LABELS;
  return {
    key: String(j.id),
    seed: j.id,
    id: j.id,
    name: j.nome,
    position: j.posicao,
    overall: j.geral,
    level: 1,
    age: idadeEm(j.nascimento, temporada) || 26,
    foot: j.pe === "E" ? "E" : "D",
    stats: labels.map((label, i) => ({ label, value: raw[i] })),
    ...(j.exata === false ? { exata: false } : {}),
  };
}
