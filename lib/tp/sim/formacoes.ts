/**
 * Formações e encaixe no formato do motor do online (FORMATIONS, fit, autoXI por índice de carta).
 * As formações são as mesmas de lib/tp/tatica.ts.
 */
import { FORMACOES, encaixe, type Formacao } from "@/lib/tp/tatica";
import type { BaseCard, Position } from "./carta";

export type Formation = Formacao;
export const FORMATIONS: Formation[] = FORMACOES;

const SETOR: Record<Position, string> = { GOL: "g", ZAG: "d", LD: "d", LE: "d", VOL: "m", MC: "m", MEI: "m", PD: "a", PE: "a", ATA: "a" };

export const fit = encaixe;

/** Encaixe da carta na vaga (posição aproximada não perde dentro do setor, como na escalação). */
export function fitCarta(c: BaseCard, role: Position): number {
  if (c.exata === false && c.position !== "GOL" && role !== "GOL" && SETOR[c.position] === SETOR[role]) return 1;
  return encaixe(c.position, role);
}

export function effective(c: BaseCard, role: Position): number {
  return Math.round(c.overall * fitCarta(c, role));
}

export function fitLevel(c: BaseCard, role: Position): "ok" | "adapted" | "bad" {
  const f = fitCarta(c, role);
  return f >= 1 ? "ok" : f >= 0.8 ? "adapted" : "bad";
}

/** Escalação automática por índice (vagas difíceis primeiro), como no online. */
export function autoXI(formation: Formation, cards: BaseCard[]): number[] {
  const used = new Set<number>();
  const result: number[] = Array(formation.slots.length).fill(-1);
  const order = formation.slots
    .map((s, i) => ({ i, role: s.role, natural: cards.filter((c) => c.position === s.role).length }))
    .sort((a, b) => (a.role === "GOL" ? -1 : b.role === "GOL" ? 1 : a.natural - b.natural));
  for (const { i, role } of order) {
    let best = -1;
    let bestVal = -1;
    cards.forEach((c, idx) => {
      if (used.has(idx)) return;
      const v = effective(c, role);
      if (v > bestVal) {
        bestVal = v;
        best = idx;
      }
    });
    result[i] = best;
    used.add(best);
  }
  return result;
}
