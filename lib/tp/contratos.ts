/**
 * Contratos, renovação, olheiros e promessas (spec, Fase 4).
 */
import type { Jogador } from "@/lib/tp/data/pacote";
import { idadeEm } from "@/lib/tp/data/rate";
import { hash32, rng } from "@/lib/tp/rng";
import { salario } from "@/lib/tp/mercado";
import type { Dia, Save } from "@/lib/tp/save/formato";
import { ACAO } from "@/lib/tp/temporada/elencos";

export const DIAS_RELATORIO = 7;
export const MAX_OBSERVANDO = 3;
export const DESCONTO_PROMESSA = 0.85; // quem recebe promessa de titular aceita ganhar 15% menos

export const estrelas = (potencial: number) => (potencial >= 80 ? 5 : potencial >= 72 ? 4 : potencial >= 64 ? 3 : potencial >= 56 ? 2 : 1);

/** Jogadores que você mandou observar nesta temporada: id → dia em que o olheiro começou. */
export function observados(save: Save): Map<number, Dia> {
  const m = new Map<number, Dia>();
  for (const d of save.decisoes) if (d.acao === ACAO.observar && d.ano === save.temporada && d.dia !== undefined) m.set(d.id, d.dia);
  return m;
}

export type Olheiro = { tipo: "conhecido" } | { tipo: "observando"; dias: number } | { tipo: "livre"; pode: boolean };

/** O que você sabe do potencial do jogador: do seu clube ou com relatório pronto = conhecido. */
export function olheiroDe(save: Save, j: Pick<Jogador, "id" | "clube">, meuClube: number | undefined): Olheiro {
  if (j.clube === meuClube) return { tipo: "conhecido" };
  const obs = observados(save);
  const ini = obs.get(j.id);
  if (ini !== undefined) {
    const falta = ini + DIAS_RELATORIO - save.dia;
    return falta <= 0 ? { tipo: "conhecido" } : { tipo: "observando", dias: falta };
  }
  const pendentes = [...obs.values()].filter((d) => d + DIAS_RELATORIO > save.dia).length;
  return { tipo: "livre", pode: pendentes < MAX_OBSERVANDO };
}

/** Pedido do jogador para renovar: salário de mercado, mais para quem ainda vai crescer, menos para veterano. */
export function pedidoDeRenovacao(j: Jogador, temporada: number, semente: number): { salario: number; anosMax: number } {
  const idade = idadeEm(j.nascimento, temporada) || 26;
  const r = rng(hash32(`${semente}:renovacao:${j.id}:${temporada}`));
  const fator = (idade >= 32 ? 0.85 : idade <= 23 ? 1.1 : 1) * (1 + Math.max(0, j.potencial - j.geral) / 60) * (0.95 + r() * 0.2);
  return { salario: Math.round((salario(j.geral) * fator) / 1000) * 1000, anosMax: idade >= 33 ? 1 : idade >= 30 ? 2 : 4 };
}

/** Uma tentativa de pedir desconto na renovação: aceita se a oferta chegar a 90% do pedido (às vezes 85%). */
export function aceitaDesconto(j: Jogador, temporada: number, semente: number): boolean {
  return rng(hash32(`${semente}:desconto:${j.id}:${temporada}`))() < 0.55;
}
