/**
 * Mercado de transferências (spec, seção 10.5), na versão mais simples que ainda é realista:
 *  - preço e salário saem da nota, idade e potencial;
 *  - o clube dono responde à oferta (aceita, contraproposta ou recusa);
 *  - o jogador pede um salário e pode recusar clube muito menor;
 *  - dinheiro: verba de transferências e teto da folha, ambos pelo tamanho do elenco do seu clube.
 * Tudo determinístico (mesma carreira → mesmas respostas).
 */
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { idadeEm } from "@/lib/tp/data/rate";
import { hash32, rng } from "@/lib/tp/rng";
import { deDia, type Dia } from "@/lib/tp/save/formato";

const arred = (v: number, passo: number) => Math.max(passo, Math.round(v / passo) * passo);

/** Salário mensal (R$) de um jogador com esta nota. */
export function salario(geral: number): number {
  return arred(4000 * Math.pow(1.13, geral - 40), 1000);
}

/** Valor de mercado (R$): salário × 30, ajustado pela idade, pelo que ainda pode crescer e por ser craque. */
export function valorDeMercado(j: Pick<Jogador, "geral" | "potencial" | "nascimento">, temporada: number): number {
  const idade = idadeEm(j.nascimento, temporada) || 26;
  const sobra = Math.max(0, j.potencial - j.geral);
  const fator = idade <= 21 ? 1 + sobra / 20 : idade <= 27 ? 1 + sobra / 40 : idade <= 30 ? 0.85 : idade <= 33 ? 0.55 : 0.3;
  const craque = 1 + Math.max(0, j.geral - 65) / 10; // acima de 65 o preço dispara (como no mercado de verdade)
  return arred(salario(j.geral) * 30 * fator * craque, 10_000);
}

export const reais = (v: number) =>
  v < 1000 ? `R$ ${Math.max(0, Math.round(v))}` : v >= 1_000_000 ? `R$ ${(v / 1_000_000).toFixed(v >= 10_000_000 ? 0 : 1).replace(".", ",")} mi` : `R$ ${Math.round(v / 1000)} mil`;

// ─── janela ──────────────────────────────────────────────────────────────

/** Janelas do Brasil (simplificadas): 10/jan a 31/mar e 1º a 31/jul. Jogador livre pode ser contratado sempre. */
export function janelaAberta(dia: Dia): boolean {
  const d = deDia(dia);
  const m = d.getUTCMonth() + 1;
  return m <= 3 || m === 7;
}

export function proximaJanela(dia: Dia): string {
  const m = deDia(dia).getUTCMonth() + 1;
  return m < 7 ? "1º de julho" : "janeiro";
}

// ─── negociação com o clube ──────────────────────────────────────────────

export type Resposta =
  | { tipo: "aceita"; valor: number }
  | { tipo: "contraproposta"; valor: number; texto: string }
  | { tipo: "recusa"; texto: string };

/** Quanto o clube pede: valor de mercado, mais caro para titular, com um pouco de variação por clube. */
export function pedidoDoClube(j: Jogador, elencoDoClube: Jogador[], temporada: number, semente: number): number {
  const titulares = [...elencoDoClube].sort((a, b) => b.geral - a.geral).slice(0, 11);
  const titular = titulares.some((t) => t.id === j.id);
  const estrela = titulares.slice(0, 3).some((t) => t.id === j.id);
  const r = rng(hash32(`${semente}:pedido:${j.id}:${temporada}`))();
  const fator = (estrela ? 1.5 : titular ? 1.25 : 0.95) * (0.92 + r * 0.16);
  return arred(valorDeMercado(j, temporada) * fator, 10_000);
}

/** Resposta do clube a uma oferta. `tentativa` começa em 1. */
export function responderOferta(oferta: number, pedido: number, tentativa: number): Resposta {
  if (oferta >= pedido) return { tipo: "aceita", valor: oferta };
  if (tentativa >= 3) return { tipo: "recusa", texto: "O clube cansou de negociar e encerrou a conversa." };
  if (oferta >= pedido * 0.8) {
    const meio = arred((oferta + pedido) / 2 + pedido * 0.03, 10_000);
    return { tipo: "contraproposta", valor: Math.min(pedido, meio), texto: "Chegou perto. O clube topa por este valor." };
  }
  if (oferta >= pedido * 0.55) return { tipo: "contraproposta", valor: pedido, texto: "Oferta baixa. Por menos que isto, não vendemos." };
  return { tipo: "recusa", texto: "Proposta muito abaixo do valor do jogador. Recusada." };
}

// ─── acerto com o jogador ────────────────────────────────────────────────

export type RespostaJogador = { aceita: true; salario: number; texto: string } | { aceita: false; texto: string };

/** O jogador topa vir? Quanto pede de salário? (clube menor que o dele: pede mais, ou recusa se for muito menor) */
export function respostaDoJogador(j: Jogador, clubeAtual: Clube | undefined, meuClube: Clube): RespostaJogador {
  const base = salario(j.geral);
  if (!clubeAtual) return { aceita: true, salario: arred(base * 0.9, 1000), texto: "Está sem clube e topa vir." };
  const diff = clubeAtual.reputacao - meuClube.reputacao;
  if (diff > 25) return { aceita: false, texto: `Não quer trocar o ${clubeAtual.nome} por um clube tão menor.` };
  const fator = diff > 10 ? 1.35 : diff > 0 ? 1.15 : 1.05;
  return { aceita: true, salario: arred(base * fator, 1000), texto: diff > 0 ? "Topa, mas quer ganhar bem para descer de nível." : "Topa vir." };
}

// ─── dinheiro do seu clube ───────────────────────────────────────────────

export type Financas = {
  folhaInicial: number; // folha do elenco no início da temporada
  tetoFolha: number; // quanto a diretoria aceita pagar por mês
  folhaAtual: number;
  verba: number; // verba de transferências da temporada
  gasto: number; // já gasto nesta temporada
};

/** `verba`: definida pela diretoria a partir do caixa (financas.ts); sem ela, 3 folhas (testes antigos). */
export function financas(folhaInicial: number, folhaAtual: number, gasto: number, verba?: number): Financas {
  return { folhaInicial, tetoFolha: arred(folhaInicial * 1.15, 1000), folhaAtual, verba: verba ?? arred(folhaInicial * 3, 10_000), gasto };
}
