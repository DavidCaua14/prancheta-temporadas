/**
 * Evolução dos jogadores entre temporadas (spec, seção 10.7). Aposentadoria: ver base.ts e elencos.ts.
 *
 * Ainda não há minutos jogados nem treino, então a evolução é uma função pura de: pacote + semente da
 * carreira + ano + histórico do técnico. Nada vai para o save. Quando existirem minutos e treino,
 * as diferenças passam a ser guardadas (spec, seção 7.2).
 */
import type { Jogador } from "@/lib/tp/data/pacote";
import { hash32, rng } from "@/lib/tp/rng";

export const NOTA_MIN = 25;
export const NOTA_MAX = 95;

const lim = (v: number) => Math.max(NOTA_MIN, Math.min(NOTA_MAX, Math.round(v)));

/** Ano de nascimento (para quem não tem data, estimado a partir do ano do pacote). */
export function anoNascimento(j: Pick<Jogador, "id" | "nascimento" | "geral" | "potencial">, anoPacote: number): number {
  const a = Number(j.nascimento.slice(0, 4));
  return a > 1900 ? a : anoPacote - idadeEstimada(j);
}

/**
 * Idade de quem não tem data de nascimento no pacote (no ano do pacote): quem ainda tem muito a crescer é jovem,
 * quem já chegou no teto é mais rodado. Sorteio fixo pelo id (o mesmo em todas as carreiras).
 */
export function idadeEstimada(j: Pick<Jogador, "id" | "geral" | "potencial">): number {
  const folga = j.potencial - j.geral;
  const r = hash32(`idade:${j.id}`) / 2 ** 32;
  if (folga >= 10) return 18 + Math.floor(r * 4); // 18–21
  if (folga >= 5) return 21 + Math.floor(r * 5); // 21–25
  if (folga >= 2) return 24 + Math.floor(r * 6); // 24–29
  return 27 + Math.floor(r * 7); // 27–33
}

/**
 * Uma temporada de evolução. `bonusJovem` vem do técnico do clube naquele ano (atributo "Jovens").
 * Mesma entrada → mesmo resultado.
 */
export function evoluirUmAno(geral: number, potencial: number, idade: number, r: () => number, bonusJovem = 0, extra = 0): { geral: number; potencial: number } {
  let pot = potencial;
  // revelação tardia: alguns jovens ganham potencial
  if (idade <= 21 && r() < 0.08) pot = Math.min(NOTA_MAX, pot + 3 + Math.floor(r() * 4));
  const falta = Math.max(0, pot - geral);
  let ganho: number;
  if (idade <= 23) ganho = falta * (0.22 + r() * 0.2) + bonusJovem;
  else if (idade <= 28) ganho = falta * 0.15 + (r() - 0.4) * 2;
  else if (idade <= 31) ganho = (r() - 0.5) * 2;
  else ganho = -(0.8 + (idade - 31) * 0.35) * (0.6 + r() * 0.8); // queda com a idade (aposentadoria: base.ts)
  // extra: jogos e treino no seu clube (base.ts); para cima, nunca passa do potencial
  let novo = lim(geral + ganho + extra);
  if (extra > 0) novo = Math.min(novo, Math.max(pot, lim(geral + ganho)));
  if (idade > 28) pot = Math.max(novo, pot - 1);
  return { geral: novo, potencial: Math.max(novo, Math.min(NOTA_MAX, pot)) };
}

/**
 * Notas de um jogador no início da temporada `ano`, partindo do pacote (temporada `anoPacote`).
 * `bonus(ano)` devolve o empurrão do técnico para os jovens deste clube naquele ano (0 se não for o seu).
 */
export function notasNoAno(j: Jogador, anoPacote: number, ano: number, semente: number, bonus: (ano: number) => number = () => 0): { geral: number; potencial: number } {
  let geral = j.geral;
  let potencial = j.potencial;
  const nasc = anoNascimento(j, anoPacote);
  for (let a = anoPacote; a < ano; a++) {
    const r = rng(hash32(`${semente}:evolucao:${j.id}:${a}`));
    ({ geral, potencial } = evoluirUmAno(geral, potencial, a - nasc, r, a - nasc <= 23 ? bonus(a) : 0));
  }
  return { geral, potencial };
}
