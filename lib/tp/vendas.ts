/**
 * Venda dos seus jogadores (spec, seção 10.5): clubes do computador fazem propostas durante a janela.
 * As propostas são recalculadas a partir da semente, do dia e das suas decisões (o save guarda só as decisões).
 *
 * - Uma "rodada" de propostas por semana de janela aberta.
 * - Compradores: clubes do seu tamanho ou maiores para quem o jogador seria reforço e que podem pagar.
 * - Jogador "à venda" recebe propostas bem mais rápido (e um pouco mais baixas).
 * - Proposta vale 2 semanas. Você aceita, recusa ou pede 20% a mais (o clube paga se puder, senão desiste).
 * - Julho: clubes do exterior (exterior.ts) cobiçam os melhores e os jovens promissores, pagando bem acima do valor.
 *   Recusar chateia o elenco (moral −6). Vendido para fora, o jogador sai do jogo.
 * - Venda forçada: se o caixa termina julho no vermelho, a diretoria vende quem vale mais até cobrir o buraco.
 */
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { valorDeMercado } from "@/lib/tp/mercado";
import { idadeEm } from "@/lib/tp/data/rate";
import { interessadosDeFora, type ClubeExterior } from "@/lib/tp/exterior";
import { hash32, rng } from "@/lib/tp/rng";
import { cargoAtual, deDia, paraDia, type Dia, type Save } from "@/lib/tp/save/formato";
import { ACAO, type JogadorNoAno } from "@/lib/tp/temporada/elencos";
import type { Liga } from "@/lib/tp/temporada/mundo";

export type PropostaRecebida = {
  chave: string; // jogador:comprador:semana
  jogador: Jogador;
  comprador: Clube;
  valor: number;
  maximo: number; // quanto o comprador aceitaria pagar se você pedir mais
  semana: number;
  expira: Dia;
  exterior?: ClubeExterior; // proposta de fora do país
};

export const MORAL_RECUSA_EXTERIOR = 6;

const SEMANAS_VALIDADE = 2;

/** Início da janela atual (ou null se fechada): 10/jan ou 1º/jul. */
export function inicioDaJanela(dia: Dia): Dia | null {
  const d = deDia(dia);
  const ano = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  if (m <= 3) return paraDia(ano, 1, 10);
  if (m === 7) return paraDia(ano, 7, 1);
  return null;
}

/** Fim da janela que começa em `inicio`. */
function fimDaJanela(inicio: Dia): Dia {
  const d = deDia(inicio);
  return d.getUTCMonth() === 0 ? paraDia(d.getUTCFullYear(), 3, 31) : paraDia(d.getUTCFullYear(), 7, 31);
}

const arred = (v: number) => Math.max(10_000, Math.round(v / 10_000) * 10_000);

/** Média dos 11 melhores de um elenco (o "nível" do time). */
function nivel(elenco: Jogador[]): number {
  const top = [...elenco].sort((a, b) => b.geral - a.geral).slice(0, 11);
  return top.reduce((t, j) => t + j.geral, 0) / Math.max(1, top.length);
}

/** Propostas abertas pelos seus jogadores neste dia. */
export function propostasRecebidas(save: Save, liga: Liga): PropostaRecebida[] {
  const meu = cargoAtual(save)?.clube;
  const ini = inicioDaJanela(save.dia);
  if (!meu || ini === null) return [];
  const meuClube = liga.clubes.get(meu)!;
  // emprestados por outros clubes não são seus para vender
  const elenco = (liga.elencos.get(meu) ?? []).filter((j) => !(j as JogadorNoAno).emprestimo);
  const semanaAtual = Math.floor((save.dia - ini) / 7);
  const fim = fimDaJanela(ini);

  // suas decisões deste ano: à venda, recusadas
  const doAno = save.decisoes.filter((d) => d.ano === save.temporada);
  const aVenda = new Set<number>();
  for (const d of doAno) {
    if (d.acao === ACAO.listar) aVenda.add(d.id);
    if (d.acao === ACAO.tirarDaVenda) aVenda.delete(d.id);
  }
  const recusadas = new Set(doAno.filter((d) => d.acao === ACAO.recusarProposta).map((d) => `${d.id}:${d.clube}`));

  // compradores possíveis: clubes do seu tamanho ou maiores (exceto o seu), com o nível do time
  const compradores = [...liga.clubes.values()]
    .filter((c) => c.id !== meu && liga.divisaoDe.has(c.id) && c.reputacao >= meuClube.reputacao - 5)
    .map((c) => ({ c, nivel: nivel(liga.elencos.get(c.id) ?? []), verba: (liga.elencos.get(c.id) ?? []).reduce((t, j) => t + liga.salarioDe(j), 0) * 3 }));

  const out: PropostaRecebida[] = [];
  for (let s = Math.max(0, semanaAtual - SEMANAS_VALIDADE + 1); s <= semanaAtual; s++) {
    let nestaSemana = 0;
    for (const j of [...elenco].sort((a, b) => a.id - b.id)) {
      // sorteio próprio de cada jogador: vender um não muda as propostas pelos outros
      const r = rng(hash32(`${save.semente}:vendas:${save.temporada}:${ini}:${s}:${j.id}`));
      const listado = aVenda.has(j.id);
      const sorteio = r();
      const sorteioComprador = r();
      const sorteioValor = r();
      const sorteioMax = r();
      if (nestaSemana >= 3) continue;
      // quem quer: clubes para quem ele seria titular (nota ≥ nível do time − 3) e que podem pagar
      const valor0 = valorDeMercado(j, save.temporada);
      const interessados = compradores.filter((x) => j.geral >= x.nivel - 3 && x.verba >= valor0);
      if (!interessados.length) continue;
      const chance = (listado ? 0.35 : 0.03) + (j.potencial - j.geral > 8 ? 0.03 : 0);
      if (sorteio >= chance) continue;
      const comprador = interessados[Math.floor(sorteioComprador * interessados.length)].c;
      if (recusadas.has(`${j.id}:${comprador.id}`)) continue;
      const valor = arred(valor0 * (listado ? 0.8 + sorteioValor * 0.2 : 0.9 + sorteioValor * 0.25));
      out.push({
        chave: `${j.id}:${comprador.id}:${s}`,
        jogador: j,
        comprador,
        valor,
        maximo: arred(valor * (1.05 + sorteioMax * 0.25)),
        semana: s,
        expira: Math.min(fim, ini + (s + SEMANAS_VALIDADE) * 7 - 1),
      });
      nestaSemana++;
    }
    // julho: no máximo uma proposta do exterior por semana
    if (deDia(ini).getUTCMonth() === 6) {
      const top3 = new Set([...elenco].sort((a, b) => b.geral - a.geral).slice(0, 3).map((j) => j.id));
      const r = rng(hash32(`${save.semente}:exterior:${meu}:${save.temporada}:${s}`));
      const alvos = [...elenco]
        .filter((j) => {
          const idade = idadeEm(j.nascimento, save.temporada) || 26;
          return idade <= 29 && (top3.has(j.id) || (idade <= 22 && j.potencial - j.geral >= 10)) && interessadosDeFora(j.geral).length > 0;
        })
        .sort((a, b) => a.id - b.id);
      const sorteio = r();
      const qual = r();
      const quem = r();
      const sorteioValor = r();
      if (alvos.length) {
        const j = alvos[Math.floor(qual * alvos.length)];
        const chance = aVenda.has(j.id) ? 0.45 : 0.22;
        const clubesFora = interessadosDeFora(j.geral);
        const comprador = clubesFora[Math.floor(quem * clubesFora.length)];
        if (sorteio < chance && !recusadas.has(`${j.id}:${comprador.id}`)) {
          const valor = arred(valorDeMercado(j, save.temporada) * (1.5 + sorteioValor * 0.7));
          out.push({ chave: `${j.id}:${comprador.id}:${s}`, jogador: j, comprador, valor, maximo: arred(valor * 1.1), semana: s, expira: Math.min(fim, ini + (s + SEMANAS_VALIDADE) * 7 - 1), exterior: comprador });
        }
      }
    }
  }
  // uma proposta por jogador (a melhor)
  const melhor = new Map<number, PropostaRecebida>();
  for (const p of out) if (!melhor.has(p.jogador.id) || melhor.get(p.jogador.id)!.valor < p.valor) melhor.set(p.jogador.id, p);
  return [...melhor.values()].sort((a, b) => b.valor - a.valor);
}

/** Jogadores que você pôs à venda nesta temporada. */
export function aVendaNoAno(save: Save): Set<number> {
  const s = new Set<number>();
  for (const d of save.decisoes.filter((x) => x.ano === save.temporada)) {
    if (d.acao === ACAO.listar) s.add(d.id);
    if (d.acao === ACAO.tirarDaVenda) s.delete(d.id);
  }
  return s;
}

export type VendaForcada = { jogador: Jogador; comprador: Clube; valor: number };

/**
 * Venda forçada: o caixa está em `saldo` (negativo) no fim da janela de julho. A diretoria vende os que valem
 * mais (no máximo 2) para clubes das séries que podem usar o jogador, por 80% do valor, até cobrir o buraco.
 */
export function vendaForcada(save: Save, liga: Liga, saldo: number): VendaForcada[] {
  const meu = cargoAtual(save)?.clube;
  if (!meu || saldo >= 0) return [];
  const meuClube = liga.clubes.get(meu)!;
  const elenco = (liga.elencos.get(meu) ?? []).filter((j) => !(j as JogadorNoAno).emprestimo);
  const compradores = [...liga.clubes.values()]
    .filter((c) => c.id !== meu && liga.divisaoDe.has(c.id) && c.reputacao >= meuClube.reputacao - 10)
    .map((c) => ({ c, nivel: nivel(liga.elencos.get(c.id) ?? []) }))
    .sort((a, b) => b.c.reputacao - a.c.reputacao || a.c.id - b.c.id);
  const out: VendaForcada[] = [];
  let falta = -saldo;
  for (const j of [...elenco].sort((a, b) => valorDeMercado(b, save.temporada) - valorDeMercado(a, save.temporada) || a.id - b.id)) {
    if (falta <= 0 || out.length >= 2 || elenco.length - out.length <= 18) break;
    const quem = compradores.filter((x) => j.geral >= x.nivel - 4);
    if (!quem.length) continue;
    const comprador = quem[hash32(`${save.semente}:forcada:${j.id}:${save.temporada}`) % Math.min(5, quem.length)].c;
    const valor = arred(valorDeMercado(j, save.temporada) * 0.8);
    out.push({ jogador: j, comprador, valor });
    falta -= valor;
  }
  return out;
}
