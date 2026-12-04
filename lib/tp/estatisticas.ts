/**
 * Estatísticas: jogos, gols, assistências e nota dos jogadores do seu clube; artilharia de cada campeonato;
 * recordes do clube sob o seu comando.
 *  - Partida ao vivo: o motor diz quem fez os gols, quem deu o passe e a nota de cada um. Isso vai para o save
 *    (`estat`: jogos ao vivo, gols por competição dos dois times, linha de cada jogador seu).
 *  - Jogos simulados (os outros e os seus que não foram ao vivo): só há o placar. Os autores dos gols são
 *    sorteados pela semente entre os jogadores do time (atacantes mais, zagueiros menos), sempre os mesmos.
 *  - Na virada, a linha de cada jogador seu e a maior goleada da temporada vão para `estatAnos`.
 */
import { hash32, rng } from "@/lib/tp/rng";
import { cargoAtual, type Save } from "@/lib/tp/save/formato";
import type { MatchResult } from "@/lib/tp/sim/engine";
import { melhorFormacao } from "@/lib/tp/tatica";
import type { EstadoCompeticao } from "@/lib/tp/temporada/motor";
import type { Liga } from "@/lib/tp/temporada/mundo";

/** c: clube em que jogou · j: jogos · g: gols · a: assistências · n: soma das notas × 10 */
export type LinhaEstat = { c: number; j: number; g: number; a: number; n: number };
export type Goleada = { gp: number; gc: number; adv: number; comp: string };
export type EstatSave = {
  ano: number;
  /** jogos ao vivo do seu clube, por competição (índice do jogo) */
  vivos: Record<string, number[]>;
  /** gols e assistências nas partidas ao vivo (dos dois times), por competição e jogador */
  gols: Record<string, Record<number, [number, number]>>;
  /** linha de cada jogador do seu clube na temporada */
  meus: Record<number, LinhaEstat>;
};
export type AnoEstat = { ano: number; meus: Record<number, LinhaEstat>; goleada?: Goleada };

export const estatDe = (s: Save): EstatSave => (s.estat && s.estat.ano === s.temporada ? s.estat : { ano: s.temporada, vivos: {}, gols: {}, meus: {} });

/** Soma uma partida ao vivo nas estatísticas. `ids[t][card]` = id do jogador da carta do time t (0 casa, 1 fora). */
export function somarPartida(s: Save, comp: string, jogo: number, r: MatchResult, meu: 0 | 1, ids: [number[], number[]], clube: number): EstatSave {
  const e = estatDe(s);
  const vivos = { ...e.vivos, [comp]: [...(e.vivos[comp] ?? []).filter((i) => i !== jogo), jogo] };
  const gols = { ...e.gols, [comp]: { ...(e.gols[comp] ?? {}) } };
  const meus = { ...e.meus };
  const linha = (id: number) => (meus[id] = { ...(meus[id] ?? { c: clube, j: 0, g: 0, a: 0, n: 0 }), c: clube });
  for (const ev of r.events) {
    if ((ev.type !== "goal" && ev.type !== "penalty_goal") || ev.team === undefined || ev.player === undefined) continue;
    const autor = ids[ev.team][ev.player];
    const g = gols[comp];
    if (autor !== undefined) {
      g[autor] = [(g[autor]?.[0] ?? 0) + 1, g[autor]?.[1] ?? 0];
      if (ev.team === meu) linha(autor).g++;
    }
    const passe = ev.type === "goal" && ev.other !== undefined ? ids[ev.team][ev.other] : undefined;
    if (passe !== undefined) {
      g[passe] = [g[passe]?.[0] ?? 0, (g[passe]?.[1] ?? 0) + 1];
      if (ev.team === meu) linha(passe).a++;
    }
  }
  for (const [card, nota] of Object.entries(r.ratings[meu])) {
    const id = ids[meu][+card];
    if (id === undefined) continue;
    const l = linha(id);
    l.j++;
    l.n += Math.round(nota * 10);
  }
  return { ano: s.temporada, vivos, gols, meus };
}

export const notaMedia = (l: Pick<LinhaEstat, "j" | "n">) => (l.j ? l.n / l.j / 10 : 0);

// ─── artilharia ───────────────────────────────────────────────────────────

/** Peso de cada posição para fazer gol num jogo simulado. */
const PESO_GOL: Record<string, number> = { ATA: 5, PD: 3, PE: 3, MEI: 2.5, MC: 1.2, VOL: 0.6, LD: 0.5, LE: 0.5, ZAG: 0.5, GOL: 0 };

type Pool = { ids: number[]; pesos: number[]; total: number };
const cachePools = new WeakMap<Liga, Map<number, Pool>>();

/** Quem costuma fazer os gols do clube: os titulares prováveis pesam muito mais que os reservas. */
function poolDe(liga: Liga, clube: number): Pool {
  let m = cachePools.get(liga);
  if (!m) cachePools.set(liga, (m = new Map()));
  const pronto = m.get(clube);
  if (pronto) return pronto;
  const elenco = liga.elencos.get(clube) ?? [];
  const xi = new Set(elenco.length >= 11 ? melhorFormacao(elenco).xi : elenco.map((j) => j.id));
  const lista = [...elenco].sort((a, b) => a.id - b.id);
  const pesos = lista.map((j) => (PESO_GOL[j.posicao] ?? 1) * Math.pow(j.geral / 60, 3) * (xi.has(j.id) ? 1 : 0.12));
  const pool = { ids: lista.map((j) => j.id), pesos, total: pesos.reduce((a, b) => a + b, 0) };
  m.set(clube, pool);
  return pool;
}

export type Artilheiro = { id: number; clube: number; g: number };

/** Artilharia de uma competição até hoje (gols ao vivo guardados + sorteio nos jogos simulados). */
export function artilharia(s: Save, liga: Liga, e: EstadoCompeticao): Artilheiro[] {
  const est = estatDe(s);
  const vivos = new Set(est.vivos[e.comp.id] ?? []);
  const gols = new Map<number, Artilheiro>();
  const somar = (id: number, clube: number, g: number) => {
    const x = gols.get(id);
    if (x) {
      x.g += g;
      x.clube = clube;
    } else gols.set(id, { id, clube, g });
  };
  const ordem = [...e.jogos].sort((a, b) => a.data - b.data || a.i - b.i);
  for (const jg of ordem) {
    const p = e.placares[jg.i];
    if (!p || vivos.has(jg.i)) continue;
    ([jg.casa, jg.fora] as const).forEach((clube, lado) => {
      const n = p[lado];
      if (!n) return;
      const pool = poolDe(liga, clube);
      if (!pool.total) return;
      const r = rng(hash32(`${s.semente}:${s.temporada}:art:${e.comp.id}:${jg.i}:${lado}`));
      for (let k = 0; k < n; k++) {
        let x = r() * pool.total;
        let i = 0;
        while (i < pool.ids.length - 1 && (x -= pool.pesos[i]) > 0) i++;
        somar(pool.ids[i], clube, 1);
      }
    });
  }
  // gols das partidas ao vivo: clube = o do jogador hoje (ou o do jogo, para quem está no seu clube)
  const clubeDe = new Map(liga.todos.map((j) => [j.id, j.clube]));
  for (const [id, [g]] of Object.entries(est.gols[e.comp.id] ?? {})) if (g) somar(+id, est.meus[+id]?.c ?? clubeDe.get(+id) ?? 0, g);
  return [...gols.values()].sort((a, b) => b.g - a.g || a.id - b.id);
}

// ─── maior goleada e recordes ─────────────────────────────────────────────

/** Maior vitória do seu clube na temporada (diferença de gols, depois gols feitos). */
export function maiorGoleada(clube: number, es: EstadoCompeticao[]): Goleada | undefined {
  let melhor: Goleada | undefined;
  for (const e of es)
    for (const jg of e.jogos) {
      const p = e.placares[jg.i];
      if (!p || (jg.casa !== clube && jg.fora !== clube)) continue;
      const [gp, gc] = jg.casa === clube ? p : [p[1], p[0]];
      if (gp <= gc) continue;
      if (!melhor || gp - gc > melhor.gp - melhor.gc || (gp - gc === melhor.gp - melhor.gc && gp > melhor.gp)) melhor = { gp, gc, adv: jg.casa === clube ? jg.fora : jg.casa, comp: e.comp.id };
    }
  return melhor;
}

/** Fecha o ano das estatísticas (na virada): só quem jogou pelo seu clube. */
export function fecharAnoEstat(s: Save, es: EstadoCompeticao[]): AnoEstat[] {
  const e = estatDe(s);
  const clube = cargoAtual(s)?.clube;
  const meus = Object.fromEntries(Object.entries(e.meus).filter(([, l]) => l.j > 0));
  const goleada = clube ? maiorGoleada(clube, es) : undefined;
  const ano: AnoEstat = { ano: s.temporada, meus, ...(goleada ? { goleada } : {}) };
  return [...(s.estatAnos ?? []).filter((a) => a.ano !== s.temporada), ano];
}

export type Recorde = { titulo: string; valor: string; quem: string; detalhe: string; jogador?: number };

/** Recordes do clube sob o seu comando (temporadas fechadas + a atual). */
export function recordes(s: Save, clube: number, es: EstadoCompeticao[], nome: (id: number) => string, nomeClube: (id: number) => string, nomeComp: (id: string) => string): Recorde[] {
  const anos: AnoEstat[] = [...(s.estatAnos ?? []).filter((a) => a.ano !== s.temporada)];
  const atual = estatDe(s);
  const goleadaAtual = maiorGoleada(clube, es);
  anos.push({ ano: s.temporada, meus: atual.meus, ...(goleadaAtual ? { goleada: goleadaAtual } : {}) });
  const doClube = anos.map((a) => ({ ano: a.ano, linhas: Object.entries(a.meus).filter(([, l]) => l.c === clube && l.j > 0).map(([id, l]) => ({ id: +id, ...l })), goleada: a.goleada }));
  const out: Recorde[] = [];
  const temporada = doClube.flatMap((a) => a.linhas.map((l) => ({ ...l, ano: a.ano })));
  const melhor = <T,>(l: T[], f: (x: T) => number) => l.reduce<T | undefined>((m, x) => (f(x) > 0 && (!m || f(x) > f(m)) ? x : m), undefined);

  const art = melhor(temporada, (x) => x.g);
  if (art) out.push({ titulo: "Artilheiro de uma temporada", valor: `${art.g} gol${art.g > 1 ? "s" : ""}`, quem: nome(art.id), detalhe: String(art.ano), jogador: art.id });
  const totais = new Map<number, { g: number; a: number; j: number }>();
  for (const l of temporada) {
    const t = totais.get(l.id) ?? { g: 0, a: 0, j: 0 };
    totais.set(l.id, { g: t.g + l.g, a: t.a + l.a, j: t.j + l.j });
  }
  const lista = [...totais].map(([id, t]) => ({ id, ...t }));
  const gols = melhor(lista, (x) => x.g);
  if (gols && doClube.length > 1) out.push({ titulo: "Maior artilheiro com você", valor: `${gols.g} gol${gols.g > 1 ? "s" : ""}`, quem: nome(gols.id), detalhe: "todas as temporadas", jogador: gols.id });
  const jogos = melhor(lista, (x) => x.j);
  if (jogos) out.push({ titulo: "Mais jogos", valor: `${jogos.j} jogo${jogos.j > 1 ? "s" : ""}`, quem: nome(jogos.id), detalhe: doClube.length > 1 ? "todas as temporadas" : String(s.temporada), jogador: jogos.id });
  const passes = melhor(lista, (x) => x.a);
  if (passes) out.push({ titulo: "Garçom", valor: `${passes.a} assistência${passes.a > 1 ? "s" : ""}`, quem: nome(passes.id), detalhe: doClube.length > 1 ? "todas as temporadas" : String(s.temporada), jogador: passes.id });
  const nota = melhor(temporada.filter((x) => x.j >= 10), (x) => notaMedia(x));
  if (nota) out.push({ titulo: "Melhor nota numa temporada", valor: notaMedia(nota).toFixed(1).replace(".", ","), quem: nome(nota.id), detalhe: `${nota.ano} · ${nota.j} jogos`, jogador: nota.id });
  const gol = melhor(
    doClube.filter((a) => a.goleada),
    (a) => (a.goleada!.gp - a.goleada!.gc) * 100 + a.goleada!.gp,
  );
  if (gol?.goleada) out.push({ titulo: "Maior goleada", valor: `${gol.goleada.gp} × ${gol.goleada.gc}`, quem: `contra o ${nomeClube(gol.goleada.adv)}`, detalhe: `${nomeComp(gol.goleada.comp)} ${gol.ano}` });
  return out;
}

/** Linhas de um jogador nas temporadas sob o seu comando (fechadas + atual). */
export function historicoDoJogador(s: Save, id: number): (LinhaEstat & { ano: number })[] {
  const out = (s.estatAnos ?? []).filter((a) => a.ano !== s.temporada && a.meus[id]).map((a) => ({ ano: a.ano, ...a.meus[id] }));
  const atual = estatDe(s).meus[id];
  if (atual && atual.j) out.push({ ano: s.temporada, ...atual });
  return out.sort((a, b) => b.ano - a.ano);
}

/** Gols ao vivo de um jogador por competição na temporada (só jogos que o seu clube jogou ao vivo). */
export function golsPorCompeticao(s: Save, id: number): { comp: string; g: number; a: number }[] {
  const e = estatDe(s);
  return Object.entries(e.gols)
    .map(([comp, m]) => ({ comp, g: m[id]?.[0] ?? 0, a: m[id]?.[1] ?? 0 }))
    .filter((x) => x.g || x.a);
}

