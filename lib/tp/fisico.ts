/**
 * Condição física, lesões, suspensões, moral e treino do SEU clube (spec, Fase 3).
 * Os outros clubes jogam sempre inteiros (simulação rápida).
 *
 * - Condição (0–100): cai com os minutos jogados e sobe um pouco a cada dia (o treino muda o ritmo).
 *   Entra no motor como a energia com que o jogador começa a partida.
 * - Lesão: vem do motor da partida; o jogador fica de fora alguns dias (determinístico pela semente).
 * - Cartões: 3 amarelos na mesma competição ou um vermelho = suspenso no próximo jogo dela.
 * - Moral do time: sobe com vitórias, cai com derrotas. Moral e treino mexem na força do time.
 */
import { hash32, rng } from "@/lib/tp/rng";
import type { Dia } from "@/lib/tp/save/formato";
import type { MatchResult } from "@/lib/tp/sim/engine";

/** prom: promessa de titular [partidas do time quando prometeu, jogos como titular até ali, dia em que foi quebrada (0 = em dia)]. */
/** tit/ent: jogos na temporada como titular / saindo do banco (evolução pelos jogos, base.ts). */
export type EstadoJogador = { cond: number; lesaoAte?: Dia; susp?: Record<string, number>; amarelos?: Record<string, number>; tit?: number; ent?: number; prom?: [number, number, number] };
/**
 * partidas: jogos ao vivo do seu time na temporada.
 * tdias/tsoma: dias contados na temporada e soma de (treino × dias), para a média do treino que pesa na evolução
 * (sem isso daria para treinar leve o ano todo e trocar para forte só na véspera da virada).
 */
export type Fisico = { dia: Dia; moral: number; treino: number; jogadores: Record<number, EstadoJogador>; partidas?: number; tdias?: number; tsoma?: number };

/** Treino médio da temporada em décimos (0 leve … 20 forte); sem dias contados, o treino atual. */
export const treinoMedio = (f: Fisico | undefined): number => (f?.tdias ? Math.round((f.tsoma ?? 0) * 10 / f.tdias) : (f?.treino ?? 1) * 10);

export const TREINOS = [
  { nome: "Leve", texto: "Recupera mais rápido entre os jogos, mas o time rende um pouco menos.", recupera: 8, forma: -0.015 },
  { nome: "Normal", texto: "Equilíbrio entre preparo e descanso.", recupera: 6, forma: 0 },
  { nome: "Forte", texto: "O time rende mais, mas o elenco descansa menos entre os jogos.", recupera: 4, forma: 0.02 },
] as const;

export const MORAL_INICIAL = 60;
const CANSACO_POR_MINUTO = 0.33; // 90 minutos ≈ −30

export const fisicoInicial = (dia: Dia, treino = 1): Fisico => ({ dia, moral: MORAL_INICIAL, treino, jogadores: {} });

/** Recuperação diária até `dia` (lesões e suspensões não mudam com o tempo; lesão acaba na data). `extra`: pontos a mais por dia (CT). */
export function recuperar(f: Fisico | undefined, dia: Dia, extra = 0): Fisico {
  const base = f ?? fisicoInicial(dia);
  const dias = Math.max(0, dia - base.dia);
  if (!dias) return base;
  const taxa = Math.max(1, (TREINOS[base.treino]?.recupera ?? 6) + extra);
  const jogadores: Record<number, EstadoJogador> = {};
  for (const [id, e] of Object.entries(base.jogadores)) {
    const cond = Math.min(100, Math.round(e.cond + dias * taxa));
    const lesaoAte = e.lesaoAte && e.lesaoAte > dia ? e.lesaoAte : undefined;
    const limpo = { cond, ...(lesaoAte ? { lesaoAte } : {}), ...(e.susp ? { susp: e.susp } : {}), ...(e.amarelos ? { amarelos: e.amarelos } : {}), ...(e.tit ? { tit: e.tit } : {}), ...(e.ent ? { ent: e.ent } : {}), ...(e.prom ? { prom: e.prom } : {}) };
    if (cond < 100 || lesaoAte || e.susp || e.amarelos || e.tit || e.ent || e.prom) jogadores[+id] = limpo;
  }
  return { ...base, dia, jogadores, tdias: (base.tdias ?? 0) + dias, tsoma: (base.tsoma ?? 0) + dias * base.treino };
}

export const condicao = (f: Fisico, id: number) => f.jogadores[id]?.cond ?? 100;

export type Desfalque = { motivo: "lesao"; dias: number } | { motivo: "suspenso"; jogos: number };

/** Por que o jogador não pode jogar o próximo jogo (null = pode). */
export function desfalque(f: Fisico, id: number, dia: Dia, comp?: string): Desfalque | null {
  const e = f.jogadores[id];
  if (!e) return null;
  if (e.lesaoAte && e.lesaoAte > dia) return { motivo: "lesao", dias: e.lesaoAte - dia };
  const s = comp ? (e.susp?.[comp] ?? 0) : 0;
  if (s > 0) return { motivo: "suspenso", jogos: s };
  return null;
}

/** Força extra do time pela moral (−3% a +3%) e pelo treino. */
export function formaDoTime(f: Fisico): number {
  return 1 + ((f.moral - MORAL_INICIAL) / 40) * 0.03 + (TREINOS[f.treino]?.forma ?? 0);
}

export const textoMoral = (m: number) => (m >= 85 ? "Excelente" : m >= 65 ? "Boa" : m >= 50 ? "Normal" : m >= 35 ? "Baixa" : "Péssima");

export type ResumoPartida = { lesoes: { id: number; dias: number }[]; suspensos: { id: number; motivo: "vermelho" | "amarelos" }[]; promessas: number[] };

/** Promessa de titular: depois de 6 jogos, precisa ter sido titular em pelo menos metade deles. */
export const JOGOS_PROMESSA = 6;

/**
 * Atualiza o físico depois da sua partida ao vivo: minutos jogados, lesões, cartões, suspensões cumpridas e moral.
 * `ids` = id do jogador de cada carta do seu elenco na partida (mesma ordem do motor).
 */
export function aposPartida(
  f0: Fisico | undefined,
  { data, comp, meu, result, ids, semente, ct = 0, medico = 1 }: { data: Dia; comp: string; meu: 0 | 1; result: MatchResult; ids: number[]; semente: number; ct?: number; medico?: number },
): { fisico: Fisico; resumo: ResumoPartida } {
  const f = recuperar(f0, data, ct);
  const jog: Record<number, EstadoJogador> = Object.fromEntries(Object.entries(f.jogadores).map(([k, v]) => [k, { ...v, susp: v.susp && { ...v.susp }, amarelos: v.amarelos && { ...v.amarelos } }]));
  const st = (id: number) => (jog[id] ??= { cond: 100 });

  // suspensões desta competição: cumpridas (quem estava suspenso ficou de fora deste jogo)
  for (const e of Object.values(jog))
    if (e.susp?.[comp]) {
      e.susp[comp]--;
      if (!e.susp[comp]) delete e.susp[comp];
      if (!Object.keys(e.susp).length) delete e.susp;
    }

  // minutos em campo: titulares desde o início; quem entra, desde a substituição; sai na troca, expulsão ou fim
  const fim = result.length;
  const entrou = new Map<number, number>();
  const saiu = new Map<number, number>();
  const xi = new Set<number>();
  const meus = result.events.filter((e) => e.team === meu);
  for (const e of meus) {
    if (e.type === "sub" && e.player !== undefined && e.other !== undefined) {
      entrou.set(e.player, e.tick);
      saiu.set(e.other, e.tick);
    }
    if (e.type === "red" && e.player !== undefined) saiu.set(e.player, e.tick);
  }
  for (const k of Object.keys(result.ratings[meu])) if (!entrou.has(+k)) xi.add(+k);
  const minutos = new Map<number, number>();
  for (const c of xi) minutos.set(c, (saiu.get(c) ?? fim) - 0);
  for (const [c, t] of entrou) minutos.set(c, (saiu.get(c) ?? fim) - t);
  for (const [c, m] of minutos) {
    const id = ids[c];
    if (id === undefined) continue;
    const e = st(id);
    e.cond = Math.max(0, Math.round(e.cond - m * CANSACO_POR_MINUTO));
  }

  // titulares contam para as promessas
  const partidas = (f.partidas ?? 0) + 1;
  for (const c of xi) {
    const id = ids[c];
    if (id !== undefined) st(id).tit = (st(id).tit ?? 0) + 1;
  }
  for (const c of entrou.keys()) {
    const id = ids[c];
    if (id !== undefined) st(id).ent = (st(id).ent ?? 0) + 1;
  }
  const resumo: ResumoPartida = { lesoes: [], suspensos: [], promessas: [] };
  let moralPromessas = 0;
  for (const [id, e] of Object.entries(jog)) {
    if (!e.prom || e.prom[2]) continue;
    const jogos = partidas - e.prom[0];
    const titular = (e.tit ?? 0) - e.prom[1];
    if (jogos >= JOGOS_PROMESSA && titular * 2 < jogos) {
      e.prom = [e.prom[0], e.prom[1], data];
      resumo.promessas.push(+id);
      moralPromessas -= 10;
    }
  }
  // lesões
  for (const e of meus.filter((x) => x.type === "injury" && x.player !== undefined)) {
    const id = ids[e.player!];
    if (id === undefined) continue;
    // departamento médico: nível 3 = 1 (lesão no tempo de sempre)
    const dias = Math.max(2, Math.round((4 + Math.floor(rng(hash32(`${semente}:lesao:${id}`))() * 28)) * medico));
    st(id).lesaoAte = data + dias;
    resumo.lesoes.push({ id, dias });
  }
  // cartões: vermelho = 1 jogo; 3º amarelo na competição = 1 jogo (o amarelo do 2º amarelo não acumula)
  const vermelhos = new Set(meus.filter((x) => x.type === "red").map((x) => x.player!));
  for (const c of vermelhos) {
    const id = ids[c];
    if (id === undefined) continue;
    const e = st(id);
    e.susp = { ...(e.susp ?? {}), [comp]: (e.susp?.[comp] ?? 0) + 1 };
    resumo.suspensos.push({ id, motivo: "vermelho" });
  }
  for (const x of meus.filter((y) => y.type === "yellow" && !vermelhos.has(y.player!))) {
    const id = ids[x.player!];
    if (id === undefined) continue;
    const e = st(id);
    const n = (e.amarelos?.[comp] ?? 0) + 1;
    if (n >= 3) {
      e.susp = { ...(e.susp ?? {}), [comp]: (e.susp?.[comp] ?? 0) + 1 };
      if (e.amarelos) delete e.amarelos[comp];
      if (e.amarelos && !Object.keys(e.amarelos).length) delete e.amarelos;
      resumo.suspensos.push({ id, motivo: "amarelos" });
    } else e.amarelos = { ...(e.amarelos ?? {}), [comp]: n };
  }

  // moral pelo resultado
  const [a, b] = result.score;
  const saldo = meu === 0 ? a - b : b - a;
  const moral = Math.max(20, Math.min(100, f.moral + (saldo > 0 ? 8 : saldo === 0 ? 1 : -8) + moralPromessas));

  // guarda só quem não está 100%
  const jogadores: Record<number, EstadoJogador> = {};
  for (const [id, e] of Object.entries(jog)) if (e.cond < 100 || e.lesaoAte || e.susp || e.amarelos || e.tit || e.ent || e.prom) jogadores[+id] = e;
  return { fisico: { ...f, dia: data, moral, jogadores, partidas }, resumo };
}
