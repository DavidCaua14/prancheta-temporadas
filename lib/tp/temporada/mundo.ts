import { carregarClubes, carregarIndice, carregarJogadores, ehBrasileiro, ehNacional, type Clube, type Competicao, type IndicePacote, type Jogador } from "@/lib/tp/data/pacote";
import type { Save } from "@/lib/tp/save/formato";
import { financas, salario, type Financas } from "@/lib/tp/mercado";
import { cargoAtual } from "@/lib/tp/save/formato";
import { verbaDaTemporada } from "@/lib/tp/financas";
import { FORMACOES, efeitoTatico, escalacaoValida, forcaDaEscalacao, type Escalacao } from "@/lib/tp/tatica";
import { ACAO, LIVRE, ehVenda, jogadoresNoAno, type Aposentadoria, type JogadorNoAno, type Transferencia } from "./elencos";
import { forcaDoTime, type Contexto, type Mundo } from "./motor";

/** Tudo que a tela precisa para mostrar e avançar a temporada de uma carreira. */
export type Liga = {
  mundo: Mundo;
  clubes: Map<number, Clube>;
  comps: Map<string, Competicao>;
  elencos: Map<number, Jogador[]>;
  /** Série de cada clube nesta temporada (muda com acessos e quedas). */
  divisaoDe: Map<number, string>;
  /** Clubes de cada série nesta temporada. */
  divisoes: Record<string, number[]>;
  /** Jovens na base de cada clube (só o seu clube usa a base; os outros promovem direto). */
  base: Map<number, JogadorNoAno[]>;
  /** Jogadores sem clube (dispensados; continuam no mundo até se aposentarem). */
  livres: JogadorNoAno[];
  /** Todos os jogadores do mundo (para o mercado). */
  todos: JogadorNoAno[];
  /** Salário mensal de um jogador (contratado: o acertado; os outros: o de mercado). */
  salarioDe: (j: Jogador) => number;
  /** Dinheiro do seu clube nesta temporada. */
  financas: Financas;
  /** Transferências entre clubes da IA nesta temporada (para as notícias). */
  transferencias: Transferencia[];
  /** Quem se aposentou no começo desta temporada. */
  aposentadorias: Aposentadoria[];
  /** Escalação em uso (a salva, completada se alguém saiu; ou a automática). */
  escalacao?: Escalacao;
};

// regiões na ordem do mapa, para montar grupos regionais (como a CBF faz na Série D)
const REGIAO: Record<string, number> = {
  AC: 0, AM: 0, AP: 0, PA: 0, RO: 0, RR: 0, TO: 0,
  AL: 1, BA: 1, CE: 1, MA: 1, PB: 1, PE: 1, PI: 1, RN: 1, SE: 1,
  DF: 2, GO: 2, MT: 2, MS: 2,
  ES: 3, MG: 3, RJ: 3, SP: 3,
  PR: 4, RS: 4, SC: 4,
};

/** Grupos regionais: ordena por região e estado e corta em `n` grupos (os primeiros ficam com 1 a mais). */
export function gruposRegionais(ids: number[], clubes: Map<number, Clube>, n: number): number[][] {
  const ord = [...ids].sort((a, b) => {
    const ca = clubes.get(a)!;
    const cb = clubes.get(b)!;
    return (REGIAO[ca.uf] ?? 9) - (REGIAO[cb.uf] ?? 9) || ca.uf.localeCompare(cb.uf) || a - b;
  });
  const base = Math.floor(ord.length / n);
  const extra = ord.length % n;
  const out: number[][] = [];
  let k = 0;
  for (let g = 0; g < n; g++) {
    const tam = base + (g < extra ? 1 : 0);
    out.push(ord.slice(k, k + tam));
    k += tam;
  }
  return out;
}

/** Quantos clubes sobem de uma série, pelo regulamento. */
export function quantosSobem(c: Competicao): number {
  const x = c as Competicao & { playoff?: { promote: number }; secondStage?: { groups: number[][]; promotePerGroup: number } };
  if (x.format === "round-robin+groups" && x.secondStage) return x.secondStage.groups.length * x.secondStage.promotePerGroup;
  return (x.promote ?? 0) + (x.playoff?.promote ?? 0);
}

export async function montarLiga(save: Save): Promise<Liga> {
  const [indice, lista, jogadores] = await Promise.all([carregarIndice(save.pacote), carregarClubes("br", save.pacote), carregarJogadores("br", save.pacote)]);
  return montarLigaDe(save, indice, lista, jogadores);
}

/** Mesma coisa, com os dados já em mãos (usado nos testes). */
export function montarLigaDe(save: Save, indice: IndicePacote, lista: Clube[], jogadores0: Jogador[]): Liga {
  const clubes = new Map(lista.map((c) => [c.id, c]));
  const transferenciasTodas: Transferencia[] = [];
  const aposentadoriasTodas: Aposentadoria[] = [];
  const todos = jogadoresNoAno(save, indice.season, jogadores0, clubes, transferenciasTodas, aposentadoriasTodas);
  const transferencias = transferenciasTodas.filter((t) => t.ano === save.temporada);
  const jogadores = todos.filter((j) => j.clube !== LIVRE && !j.base);
  const base = new Map<number, JogadorNoAno[]>();
  for (const j of todos) if (j.base) base.set(j.clube, [...(base.get(j.clube) ?? []), j]);
  const livres = todos.filter((j) => j.clube === LIVRE);
  const elencos = new Map<number, Jogador[]>();
  for (const j of jogadores) {
    const l = elencos.get(j.clube) ?? [];
    l.push(j);
    elencos.set(j.clube, l);
  }
  const forca = new Map([...elencos].map(([c, l]) => [c, forcaDoTime(l)]));
  // seu clube joga com a sua escalação (fora de posição rende menos) e a sua tática
  const meuClube = cargoAtual(save)?.clube;
  const escalacao = meuClube ? escalacaoValida(save.escalacao, elencos.get(meuClube) ?? []) : undefined;
  const mods = new Map<number, { ataque: number; exposicao: number }>();
  if (meuClube && escalacao) {
    const porId = new Map((elencos.get(meuClube) ?? []).map((j) => [j.id, j]));
    forca.set(meuClube, forcaDaEscalacao(FORMACOES[escalacao.formacao], escalacao.xi.map((id) => porId.get(id))).geral);
    mods.set(meuClube, efeitoTatico(escalacao));
  }

  const primeira = save.temporada === indice.season;
  const nacionais = indice.competitions.filter(ehNacional);
  const divisoes: Record<string, number[]> =
    save.divisoes ?? Object.fromEntries(nacionais.map((c) => [c.id, lista.filter((x) => x.competicao === c.id).map((x) => x.id)]));
  const divisaoDe = new Map<number, string>();
  for (const [comp, ids] of Object.entries(divisoes)) for (const id of ids) divisaoDe.set(id, comp);

  // a partir da 2ª temporada, cada série rebaixa o mesmo número que sobe da série de baixo (tamanhos estáveis)
  const ordem = [...nacionais].sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0));
  const sobeDe = (comp: Competicao) => {
    const abaixo = ordem[ordem.indexOf(comp) + 1];
    if (!abaixo) return undefined;
    return quantosSobem(abaixo);
  };

  const ctx = new Map<string, Contexto>();
  for (const c of indice.competitions) {
    if (c.format === "fases") {
      ctx.set(c.id, { temporada: save.temporada, semente: save.semente, clubes: c.participantes ?? [], forca, mods, entradas: entradasDaTemporada(c, primeira, divisoes, ordem[0]?.id, clubes, save.vagas) });
      continue;
    }
    const ids = divisoes[c.id] ?? [];
    const grupos = c.format === "groups+knockout" ? (primeira && c.groupsList ? c.groupsList : gruposRegionais(ids, clubes, c.groups ?? 16)) : undefined;
    const sobem = sobeDe(c);
    ctx.set(c.id, { temporada: save.temporada, semente: save.semente, clubes: ids, grupos, forca, mods, rebaixa: primeira || sobem === undefined ? undefined : sobem });
  }
  // salários: o acertado na contratação vale até o fim; os outros, pelo mercado
  const contratado = new Map<number, number>();
  for (const d of save.decisoes) if ((d.acao === ACAO.contratar || d.acao === ACAO.renovar || (d.acao === ACAO.pegarEmprestado && d.ano === save.temporada)) && d.salario) contratado.set(d.id, d.salario);
  const salarioDe = (j: Jogador) => contratado.get(j.id) ?? salario(j.geral);
  const meu = cargoAtual(save)?.clube;
  const folha = (lista: Jogador[]) => lista.reduce((t, j) => t + salarioDe(j), 0);
  const folhaAtual = meu ? folha(elencos.get(meu) ?? []) : 0;
  // decisões do emprego atual (se trocou de clube no meio da temporada, as de antes ficaram no outro clube)
  const desde = save.carreira?.desde ?? 0;
  const doAno = save.decisoes.filter((d, i) => d.ano === save.temporada && i >= desde);
  // folha do início da temporada: o elenco sem as decisões deste ano
  const folhaInicial =
    meu && doAno.length
      ? folha(jogadoresNoAno({ ...save, decisoes: save.decisoes.filter((d, i) => d.ano < save.temporada || i < desde) }, indice.season, jogadores0, clubes).filter((j) => j.clube === meu && !j.base))
      : folhaAtual;
  // gasto líquido: contratações menos vendas (venda devolve dinheiro à verba)
  const gasto = doAno.reduce((t, d) => t + (d.acao === ACAO.contratar || d.acao === ACAO.pegarEmprestado ? (d.valor ?? 0) : ehVenda(d.acao) ? -(d.valor ?? 0) : 0), 0);

  return {
    mundo: { comps: indice.competitions, ctx, resultados: save.resultados },
    clubes,
    comps: new Map(indice.competitions.map((c) => [c.id, c])),
    elencos,
    divisaoDe,
    divisoes,
    base,
    livres,
    todos,
    salarioDe,
    financas: financas(folhaInicial, folhaAtual, gasto, verbaDaTemporada(save, clubes, divisaoDe, indice.competitions)),
    transferencias,
    aposentadorias: aposentadoriasTodas.filter((a) => a.ano === save.temporada),
    escalacao,
  };
}

/**
 * Quem entra em cada fase de uma copa nesta temporada.
 * 1ª temporada: a lista real do pacote. Depois:
 *  - Copa do Brasil: a Série A atual entra na fase da Série A; quem caiu herda as vagas de quem subiu.
 *  - Copas sul-americanas: estrangeiros continuam os do pacote; os brasileiros vêm das vagas da temporada anterior.
 */
export function entradasDaTemporada(c: Competicao, primeira: boolean, divisoes: Record<string, number[]>, serieA: string | undefined, clubes: Map<number, Clube>, vagas?: Record<string, number[]>): Record<number, number[]> | undefined {
  const base = c.entradas;
  if (!base) return undefined;
  const chaves = Object.keys(base).sort((a, b) => +a - +b);
  if (primeira) return Object.fromEntries(chaves.map((k) => [+k, base[k]]));
  if (c.categoria === "copa" && serieA) {
    const A = new Set(divisoes[serieA] ?? []);
    // fase em que a Série A entra: a lista com mais clubes da Série A original
    const daA = (k: string) => base[k].filter((id) => clubes.get(id)?.competicao === serieA).length / base[k].length;
    const kA = chaves.reduce((m, k) => (daA(k) > daA(m) ? k : m), chaves[0]);
    const caiu = base[kA].filter((id) => !A.has(id));
    const out: Record<number, number[]> = {};
    for (const k of chaves) {
      if (k === kA) continue;
      const l = base[k].filter((id) => !A.has(id));
      // quem caiu vai para o começo (os últimos da lista são os que podem dar lugar a mais rebaixados)
      out[+k] = [...caiu.splice(0, base[k].length - l.length), ...l];
    }
    // sobrou quem caiu (subiu clube que não estava na copa): entra no lugar dos últimos da maior fase
    if (caiu.length) {
      const k = chaves.filter((x) => x !== kA).reduce((m, x) => (base[x].length > base[m].length ? x : m));
      out[+k] = [...out[+k].slice(0, out[+k].length - caiu.length), ...caiu];
    }
    out[+kA] = [...A];
    return out;
  }
  if (c.categoria === "continental") {
    const out: Record<number, number[]> = {};
    for (const k of chaves) {
      const brasileiros = base[k].filter((id) => ehBrasileiro(clubes.get(id) ?? { uf: "" }));
      const nova = vagas?.[`${c.id}:${k}`];
      out[+k] = nova && brasileiros.length ? [...base[k].filter((id) => !brasileiros.includes(id)), ...nova] : base[k];
    }
    return out;
  }
  return Object.fromEntries(chaves.map((k) => [+k, base[k]]));
}
