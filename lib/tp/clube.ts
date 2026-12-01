import type { Clube } from "@/lib/tp/data/pacote";
import { hash32, rng } from "@/lib/tp/rng";

/**
 * Números derivados do clube (até existirem elencos no pacote, saem da reputação e do estádio).
 * Ficam aqui para a tela e o jogo usarem a mesma conta.
 */

/** Força do elenco em estrelas (1–5), relativa à divisão. */
export function estrelas(c: Clube): number {
  if (c.reputacao >= 29) return 5;
  if (c.reputacao >= 25) return 4;
  if (c.reputacao >= 22) return 3;
  if (c.reputacao >= 20) return 2;
  return 1;
}

/** Folha salarial mensal que a diretoria libera (R$). */
export function orcamentoMensal(c: Clube): number {
  const v = 60_000 + Math.max(0, c.reputacao - 15) * 25_000 + c.capacidade * 1.5;
  return Math.round(v / 5_000) * 5_000;
}

/** Objetivo da diretoria na primeira temporada. */
export function expectativa(c: Clube): { texto: string; nivel: 0 | 1 | 2 } {
  if (c.reputacao >= 27) return { texto: "Subir para a Série C", nivel: 2 };
  if (c.reputacao >= 22) return { texto: "Passar da fase de grupos", nivel: 1 };
  return { texto: "Fazer boa campanha nos grupos", nivel: 0 };
}

export const reais = (v: number) =>
  v >= 1_000_000 ? `R$ ${(v / 1_000_000).toFixed(1).replace(".", ",")} mi` : `R$ ${Math.round(v / 1000)} mil`;

/**
 * Propostas do primeiro emprego: poucos clubes, sorteados pela conta (mesma conta → mesmos clubes,
 * em qualquer aparelho e depois de recarregar). Assim ninguém fica sorteando até cair o clube que quer.
 */
export const QTD_PROPOSTAS = 5;

export function propostasIniciais(clubes: Clube[], usuario: string, qtd = QTD_PROPOSTAS): Clube[] {
  const r = rng(hash32(`propostas:${usuario}`));
  const pool = [...clubes].sort((a, b) => a.id - b.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, qtd).sort((a, b) => b.reputacao - a.reputacao || a.nome.localeCompare(b.nome, "pt"));
}
