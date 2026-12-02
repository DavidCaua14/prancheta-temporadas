/**
 * CT e melhorias: centro de treinamento, departamento médico e estádio, do nível 1 ao 5.
 *  - o nível de partida vem do clube (reputação e capacidade, com uma variação pela semente);
 *  - obra: paga à vista do caixa no dia em que começa, fica pronta depois de alguns dias e sobe um nível;
 *  - cada nível construído aumenta a manutenção mensal (lançada junto com "CT e funcionários").
 * Efeitos:
 *  - CT: recuperação física diária (nível 3 = a de sempre) e, pelos níveis construídos, evolução dos jovens;
 *  - médico: lesões mais curtas (nível 3 = as de sempre);
 *  - estádio: pelos níveis construídos, mais lugares e público um pouco maior na bilheteria.
 * O que é recalculado do passado (evolução, bilheteria) só usa níveis construídos: saves antigos não mudam.
 */
import type { Clube } from "@/lib/tp/data/pacote";
import { hash32, rng } from "@/lib/tp/rng";
import { recuperar, type Fisico } from "@/lib/tp/fisico";
import { cargoAtual, type Dia, type Save } from "@/lib/tp/save/formato";

export type Obra = { clube: number; setor: number; nivel: number; inicio: Dia; fim: Dia; custo: number };

export const NIVEL_MAX = 5;

export const SETORES = [
  { nome: "Centro de treinamento", curto: "CT", icone: "icon-treino", texto: "Recuperação física entre os jogos e evolução dos jovens.", fator: 0.6, dias: 75, manut: 0.02 },
  { nome: "Departamento médico", curto: "Médico", icone: "", texto: "Lesionados voltam mais cedo.", fator: 0.35, dias: 45, manut: 0.015 },
  { nome: "Estádio", curto: "Estádio", icone: "icon-clube", texto: "Mais lugares e mais público na bilheteria.", fator: 1.2, dias: 150, manut: 0.02 },
] as const;

export const CT = 0;
export const MEDICO = 1;
export const ESTADIO = 2;

const arred = (v: number, passo = 10_000) => Math.round(v / passo) * passo;
/** Mesmo tamanho financeiro de financas.ts (potencial), repetido para não criar ciclo de importação. */
const potencial = (rep: number) => 480_000 * Math.pow(1.0437, rep - 20);

/** Nível com que o clube começa (sem obras): reputação (CT, médico) ou capacidade (estádio), ±1 pela semente. */
export function nivelInicial(c: Pick<Clube, "id" | "reputacao" | "capacidade">, setor: number, semente: number): number {
  const porRep = c.reputacao < 25 ? 1 : c.reputacao < 35 ? 2 : c.reputacao < 50 ? 3 : c.reputacao < 70 ? 4 : 5;
  if (setor === ESTADIO) {
    const cap = c.capacidade;
    return cap < 10_000 ? 1 : cap < 20_000 ? 2 : cap < 35_000 ? 3 : cap < 50_000 ? 4 : 5;
  }
  const x = rng(hash32(`${semente}:estrutura:${c.id}:${setor}`))();
  return Math.max(1, Math.min(NIVEL_MAX, porRep + (x < 0.2 ? -1 : x > 0.8 ? 1 : 0)));
}

const obrasDo = (s: Save, clube: number, setor: number) => (s.obras ?? []).filter((o) => o.clube === clube && o.setor === setor);

/** Níveis construídos (obras prontas) até `dia`. */
export const ganho = (s: Save, clube: number, setor: number, dia: Dia) => obrasDo(s, clube, setor).filter((o) => o.fim <= dia).length;

/** Nível do setor no dia. */
export function nivel(s: Save, c: Pick<Clube, "id" | "reputacao" | "capacidade">, setor: number, dia: Dia): number {
  return Math.min(NIVEL_MAX, nivelInicial(c, setor, s.semente) + ganho(s, c.id, setor, dia));
}

/** Obra em andamento no setor (null = nenhuma). */
export const obraEmAndamento = (s: Save, clube: number, setor: number, dia: Dia) => obrasDo(s, clube, setor).find((o) => o.inicio <= dia && o.fim > dia) ?? null;

/** Quanto custa levar o setor ao nível `destino`. */
export const custoObra = (c: Pick<Clube, "reputacao">, setor: number, destino: number) => arred(potencial(c.reputacao) * SETORES[setor].fator * destino);

/** Manutenção mensal extra dos níveis construídos até `dia`. */
export function manutencao(s: Save, c: Pick<Clube, "id" | "reputacao">, dia: Dia): number {
  let t = 0;
  for (let k = 0; k < SETORES.length; k++) t += ganho(s, c.id, k, dia) * potencial(c.reputacao) * SETORES[k].manut;
  return Math.round(t / 1000) * 1000;
}

/** Pontos de condição recuperados a mais por dia pelo CT (nível 3 = 0). */
export const recuperacaoCT = (n: number) => (n - 3) * 0.5;
/** Multiplicador dos dias de lesão pelo departamento médico (nível 3 = 1). */
export const diasDeLesao = (n: number) => 1.3 - 0.1 * n;
/** Empurrão na evolução dos jovens (até 23 anos) por nível de CT construído. */
export const EVOLUCAO_POR_NIVEL = 0.3;
/** Estádio: lugares a mais e público a mais por nível construído. */
export const LUGARES_POR_NIVEL = 0.15;
export const PUBLICO_POR_NIVEL = 0.015;

/** Por que não dá para começar a obra agora (null = pode). */
export function motivoSemObra(s: Save, c: Pick<Clube, "id" | "reputacao" | "capacidade">, setor: number, saldo: number): string | null {
  if (obraEmAndamento(s, c.id, setor, s.dia)) return "Já tem uma obra em andamento aqui.";
  const n = nivel(s, c, setor, s.dia);
  if (n >= NIVEL_MAX) return "Nível máximo.";
  const custo = custoObra(c, setor, n + 1);
  if (saldo < custo) return "Falta dinheiro em caixa.";
  return null;
}

/** Começa a obra hoje: devolve o save com a obra registrada (o custo entra no livro-caixa pelo dia). */
export function comecarObra(s: Save, c: Pick<Clube, "id" | "reputacao" | "capacidade">, setor: number): Save {
  const n = nivel(s, c, setor, s.dia);
  const obra: Obra = { clube: c.id, setor, nivel: n + 1, inicio: s.dia, fim: s.dia + SETORES[setor].dias, custo: custoObra(c, setor, n + 1) };
  return { ...s, obras: [...(s.obras ?? []), obra] };
}

/** Efeito de cada nível, para a tela. */
export function efeitoTexto(setor: number, n: number, construidos: number): string {
  if (setor === CT) {
    const r = recuperacaoCT(n);
    const v = Math.abs(r).toLocaleString("pt-BR");
    return `${r === 0 ? "Recuperação normal" : r > 0 ? `Recupera ${v} a mais por dia` : `Recupera ${v} a menos por dia`}${construidos ? ` · jovens evoluem mais (+${construidos})` : ""}`;
  }
  if (setor === MEDICO) {
    const m = Math.round((diasDeLesao(n) - 1) * 100);
    return m === 0 ? "Lesões no tempo normal" : `Lesões ${m > 0 ? `${m}% mais longas` : `${-m}% mais curtas`}`;
  }
  return construidos ? `+${Math.round(construidos * LUGARES_POR_NIVEL * 100)}% de lugares e mais público` : "Capacidade original";
}

/** Físico do seu clube no dia, com a recuperação do CT. Use sempre este (e não `recuperar` direto) para o seu clube. */
export function fisicoEm(s: Save, clubes: Map<number, Pick<Clube, "id" | "reputacao" | "capacidade">>, dia: Dia): Fisico {
  return recuperar(s.fisico, dia, ctNoClube(s, clubes, dia));
}

/** Multiplicador dos dias de lesão do seu clube no dia. */
export function lesaoNoClube(s: Save, clubes: Map<number, Pick<Clube, "id" | "reputacao" | "capacidade">>, dia: Dia): number {
  const c = clubes.get(cargoAtual(s)?.clube ?? -1);
  return c ? diasDeLesao(nivel(s, c, MEDICO, dia)) : 1;
}

/** Pontos de condição a mais por dia pelo CT do seu clube no dia. */
export function ctNoClube(s: Save, clubes: Map<number, Pick<Clube, "id" | "reputacao" | "capacidade">>, dia: Dia): number {
  const c = clubes.get(cargoAtual(s)?.clube ?? -1);
  return c ? recuperacaoCT(nivel(s, c, CT, dia)) : 0;
}

/** Manutenção mensal que cada nível construído do setor acrescenta. */
export const manutencaoPorNivel = (c: Pick<Clube, "reputacao">, setor: number) => Math.round((potencial(c.reputacao) * SETORES[setor].manut) / 1000) * 1000;
