/**
 * Motor da temporada (spec, seções 9 e 10.10). Tudo derivado de: pacote + semente + resultados.
 * O save guarda só os placares (1 byte por jogo, na ordem dos jogos). Calendário, tabelas e
 * chaveamentos são recalculados aqui. Regras de competição vêm do competicoes.json do pacote.
 */
import type { Competicao, Jogador } from "@/lib/tp/data/pacote";
import { hash32, rng } from "@/lib/tp/rng";
import { melhorFormacao } from "@/lib/tp/tatica";
import { paraDia, type Dia } from "@/lib/tp/save/formato";
import { datasDaJanela, montarFases, type FaseDef, type ResultadoFase } from "./fases";

// ─── tipos ───────────────────────────────────────────────────────────────

export type Jogo = {
  i: number; // posição no vetor de resultados da competição
  casa: number;
  fora: number;
  rodada: number; // índice global da rodada na competição (define a data)
  data: Dia;
  fase: string; // "Rodada 3", "Grupo A1 · Rodada 2", "Quartas de final · Ida"...
  chave?: string; // mata-mata: identifica o confronto de ida e volta
  volta?: boolean;
};

export type Placar = [number, number];

export type Linha = { clube: number; j: number; v: number; e: number; d: number; gp: number; gc: number; pts: number };

export type Confronto = { chave: string; fase: string; a: number; b: number; ida?: Placar; volta?: Placar; vencedor?: number };

export type EstadoCompeticao = {
  comp: Competicao;
  jogos: Jogo[]; // todos os jogos já conhecidos (fases seguintes aparecem quando a anterior termina)
  placares: (Placar | undefined)[];
  tabelas: { nome: string; linhas: Linha[] }[]; // tabelas da fase mais recente com tabela
  classificacao: Linha[]; // tabela da fase de pontos corridos (Série C: primeira fase; Série D: vazia, ver tabelas dos grupos)
  confrontos: Confronto[];
  fim: boolean;
  campeao?: number;
  sobem: number[];
  descem: number[];
  rebaixa: number; // quantos caem nesta temporada (muda depois de 2026)
  /** Todos os clubes inscritos (nas copas, inclusive os que só entram em fases adiante). */
  participantes: number[];
  /** Quantos passam de fase em cada tabela (formato por fases), para colorir. */
  classificam?: Record<string, number>;
  /** Resultado de cada fase concluída (formato por fases). */
  fases?: (ResultadoFase | undefined)[];
};

type Def = Competicao & {
  legs?: number;
  relegate?: number;
  start?: string;
  end?: string;
  playoff?: { pairs: [number, number][]; legs: number; promote: number };
  advance?: number;
  secondStage?: { groups: number[][]; legs: number; promotePerGroup: number; finalLegs: number };
  /** Formato por fases (estaduais e copas). */
  fases?: FaseDef[];
  /** Dias da semana dos jogos ("dom", "qua"...). */
  dias?: string[];
  /** Intervalo sem jogos (Copa do Mundo), só no ano do pacote. */
  pausa?: [string, string];
  pausaAno?: number;
};

const SEMANA: Record<string, number> = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 };
export const diasDa = (c: Competicao) => (c as Def).dias?.map((d) => SEMANA[d]).filter((x) => x !== undefined);

// ─── força e placar ──────────────────────────────────────────────────────

const SETOR: Record<string, "G" | "D" | "M" | "A"> = { GOL: "G", ZAG: "D", LD: "D", LE: "D", VOL: "M", MC: "M", MEI: "M", PD: "A", PE: "A", ATA: "A" };

/**
 * Força do time: escalação automática na melhor formação para o elenco (mesma conta da sua escalação,
 * com desconto para quem joga fora de posição).
 */
export function forcaDoTime(jogadores: Jogador[]): number {
  if (!jogadores.length) return 40;
  return melhorFormacao(jogadores).forca;
}

/** Conta antiga (11 melhores num 4-3-3 sem encaixe), mantida só como referência. */
export function forcaSimples(jogadores: Jogador[]): number {
  if (!jogadores.length) return 40;
  const vagas = { G: 1, D: 4, M: 3, A: 3 };
  const ord = [...jogadores].sort((a, b) => b.geral - a.geral);
  const titulares: number[] = [];
  const sobra: Jogador[] = [];
  for (const j of ord) {
    const s = SETOR[j.posicao] ?? "M";
    if (vagas[s] > 0) {
      vagas[s]--;
      titulares.push(j.geral);
    } else sobra.push(j);
  }
  // faltou gente num setor: completa com os melhores que sobraram (jogando fora de posição rende menos)
  for (const j of sobra) {
    if (titulares.length >= 11) break;
    titulares.push(j.geral - 8);
  }
  while (titulares.length < 11) titulares.push(35);
  return titulares.reduce((a, b) => a + b, 0) / 11;
}

function poisson(lambda: number, r: () => number): number {
  const l = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > l && k < 15);
  return k - 1;
}

/** Simulação rápida (nível "Completo, sem narração" virá do motor do online na Fase 2). */
type Mod = { ataque: number; exposicao: number };
const NEUTRO: Mod = { ataque: 1, exposicao: 1 };

export function simularPlacar(forcaCasa: number, forcaFora: number, semente: number, modCasa: Mod = NEUTRO, modFora: Mod = NEUTRO): Placar {
  const r = rng(semente);
  // calibrado com o motor da partida ao vivo (mesmos confrontos dão resultados parecidos)
  const d = (forcaCasa - forcaFora + 1.5) / 22;
  const lc = 1.35 * Math.exp(d) * modCasa.ataque * modFora.exposicao;
  const lf = 1.35 * Math.exp(-d) * modFora.ataque * modCasa.exposicao;
  return [Math.min(15, poisson(lc, r)), Math.min(15, poisson(lf, r))];
}

/** Pênaltis: quem vence (determinístico). O mais forte tem um pouco mais de chance. */
function penaltis(a: number, b: number, fa: number, fb: number, semente: number): number {
  const p = 0.5 + Math.max(-0.15, Math.min(0.15, (fa - fb) / 100));
  return rng(semente)() < p ? a : b;
}

// ─── tabelas ─────────────────────────────────────────────────────────────

export function tabela(clubes: number[], jogos: Jogo[], placares: (Placar | undefined)[]): Linha[] {
  const m = new Map<number, Linha>(clubes.map((c) => [c, { clube: c, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0 }]));
  for (const g of jogos) {
    const p = placares[g.i];
    const a = m.get(g.casa);
    const b = m.get(g.fora);
    if (!p || !a || !b) continue;
    a.j++;
    b.j++;
    a.gp += p[0];
    a.gc += p[1];
    b.gp += p[1];
    b.gc += p[0];
    if (p[0] > p[1]) {
      a.v++;
      b.d++;
      a.pts += 3;
    } else if (p[0] < p[1]) {
      b.v++;
      a.d++;
      b.pts += 3;
    } else {
      a.e++;
      b.e++;
      a.pts++;
      b.pts++;
    }
  }
  // desempate do regulamento: pontos, vitórias, saldo, gols pró (depois, id para ser determinístico)
  return [...m.values()].sort((x, y) => y.pts - x.pts || y.v - x.v || y.gp - y.gc - (x.gp - x.gc) || y.gp - x.gp || x.clube - y.clube);
}

// ─── montagem das competições ────────────────────────────────────────────

/** Turno e returno pelo método do círculo. Devolve rodadas com pares [casa, fora]. */
function todosContraTodos(clubes: number[], legs: number): [number, number][][] {
  const t = clubes.length % 2 ? [...clubes, -1] : [...clubes];
  const n = t.length;
  const rodadas: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const jogos: [number, number][] = [];
    for (let k = 0; k < n / 2; k++) {
      const a = t[k];
      const b = t[n - 1 - k];
      if (a === -1 || b === -1) continue;
      jogos.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rodadas.push(jogos);
    t.splice(1, 0, t.pop()!);
  }
  if (legs === 2) return [...rodadas, ...rodadas.map((r) => r.map(([a, b]) => [b, a] as [number, number]))];
  return rodadas;
}

const NOMES_MATA = (times: number) => (times === 2 ? "Final" : times === 4 ? "Semifinal" : times === 8 ? "Quartas de final" : `Mata-mata (${times})`);

/** Quantas rodadas (datas) a competição tem, para espalhar no calendário. */
function totalRodadas(c: Def, nTimes: number, grupos?: number[][]): number {
  if (c.format === "round-robin") return (nTimes - 1) * (c.legs ?? 2) + (c.playoff ? c.playoff.legs : 0);
  if (c.format === "round-robin+groups") return (nTimes - 1) * (c.legs ?? 1) + 3 * (c.secondStage?.legs ?? 2) + (c.secondStage?.finalLegs ?? 2);
  if (c.format === "groups+knockout") {
    const tam = grupos?.[0]?.length ?? c.teamsPerGroup ?? 6;
    let rod = (tam - 1) * (c.groupLegs ?? 2);
    for (let n = (grupos?.length ?? c.groups ?? 16) * (c.advancePerGroup ?? 4); n >= 2; n /= 2) rod += c.knockoutLegs ?? 2;
    return rod;
  }
  return 1;
}

export type Contexto = {
  temporada: number;
  semente: number;
  clubes: number[]; // clubes da competição
  grupos?: number[][]; // grupos (Série D)
  forca: Map<number, number>;
  rebaixa?: number; // troca o número de rebaixados do regulamento (mantém o tamanho das séries)
  /** Tática de um clube (só o seu, por enquanto): multiplica os gols que ele faz e os que ele deixa fazer. */
  mods?: Map<number, { ataque: number; exposicao: number }>;
  /** Copas: quem entra em cada fase (índice da fase → clubes). */
  entradas?: Record<number, number[]>;
  /** Resultado de uma fase de outra competição já montada (ex.: eliminados da Libertadores na Sul-Americana). */
  externo?: (comp: string, fase: string) => ResultadoFase | undefined;
  /** Placares já decididos fora da simulação rápida (a sua partida ao vivo): chave = índice do jogo. */
  fixos?: Map<number, Placar>;
};

/** Monta a competição até onde os resultados permitem. */
export function montar(def: Competicao, ctx: Contexto, resultados: Uint8Array): EstadoCompeticao {
  const c = def as Def;
  const placares: (Placar | undefined)[] = Array.from(resultados, (b) => [b >> 4, b & 15] as Placar);
  const jogos: Jogo[] = [];
  const confrontos: Confronto[] = [];
  let tabelas: EstadoCompeticao["tabelas"] = [];
  const st: EstadoCompeticao = { comp: def, jogos, placares, tabelas, classificacao: [], confrontos, fim: false, sobem: [], descem: [], rebaixa: 0, participantes: [...new Set([...ctx.clubes, ...Object.values(ctx.entradas ?? {}).flat()])] };
  const rebaixa = ctx.rebaixa ?? c.relegate ?? 0;
  st.rebaixa = rebaixa;

  const R = totalRodadas(c, ctx.clubes.length, ctx.grupos);
  const ini = c.start ? paraDia(ctx.temporada, +c.start.slice(0, 2), +c.start.slice(3, 5)) : paraDia(ctx.temporada, 4, 1);
  const fimD = c.end ? paraDia(ctx.temporada, +c.end.slice(0, 2), +c.end.slice(3, 5)) : paraDia(ctx.temporada, 11, 30);
  const dias = diasDa(def);
  const pausa = c.pausa && (c.pausaAno ?? ctx.temporada) === ctx.temporada ? c.pausa : undefined;
  // com dias da semana definidos: cada rodada vai para o próximo dia permitido (e pula a pausa)
  const calendario = dias?.length || pausa ? datasDaJanela(ctx.temporada, [c.start ?? "04-01", c.end ?? "11-30"], Math.max(1, R), dias, pausa) : null;
  const dataDa = (rodada: number) => calendario?.[Math.min(rodada, calendario.length - 1)] ?? ini + Math.round((rodada * (fimD - ini)) / Math.max(1, R - 1));
  let rodada = 0;

  const add = (casa: number, fora: number, fase: string, extra: Partial<Jogo> = {}) => {
    jogos.push({ i: jogos.length, casa, fora, rodada, data: dataDa(rodada), fase, ...extra });
  };
  const completo = (de: number) => jogos.slice(de).every((g) => placares[g.i]);
  const f = (id: number) => ctx.forca.get(id) ?? 50;

  /** Fase de pontos corridos; devolve a tabela (ou null se ainda não acabou). */
  const fasePontos = (clubes: number[], legs: number, nome: (r: number) => string): Linha[] | null => {
    const de = jogos.length;
    const rods = todosContraTodos(clubes, legs);
    rods.forEach((r, k) => {
      for (const [a, b] of r) add(a, b, nome(k));
      rodada++;
    });
    return completo(de) ? tabela(clubes, jogos.slice(de), placares) : null;
  };

  /** Mata-mata de ida e volta (ou jogo único); o primeiro do par decide em casa. Devolve vencedores (ou null). */
  const faseMata = (pares: [number, number][], legs: number, fase: string): { vencedores: number[]; perdedores: number[] } | null => {
    const de = jogos.length;
    for (let perna = 0; perna < legs; perna++) {
      pares.forEach(([a, b], k) => {
        const chave = `${fase}#${k}`;
        if (legs === 2) add(perna === 0 ? b : a, perna === 0 ? a : b, `${fase} · ${perna === 0 ? "Ida" : "Volta"}`, { chave, volta: perna === 1 });
        else add(a, b, fase, { chave });
      });
      rodada++;
    }
    const vencedores: number[] = [];
    const perdedores: number[] = [];
    pares.forEach(([a, b], k) => {
      const chave = `${fase}#${k}`;
      const js = jogos.slice(de).filter((g) => g.chave === chave);
      const cf: Confronto = { chave, fase, a, b };
      let ga = 0;
      let gb = 0;
      let todos = true;
      for (const g of js) {
        const p = placares[g.i];
        if (!p) {
          todos = false;
          continue;
        }
        if (g.volta) cf.volta = g.casa === a ? p : [p[1], p[0]];
        else cf.ida = g.casa === a ? p : [p[1], p[0]];
        ga += g.casa === a ? p[0] : p[1];
        gb += g.casa === a ? p[1] : p[0];
      }
      if (todos) {
        cf.vencedor = ga > gb ? a : gb > ga ? b : penaltis(a, b, f(a), f(b), hash32(`${ctx.semente}:${ctx.temporada}:pen:${def.id}:${chave}`));
        vencedores.push(cf.vencedor);
        perdedores.push(cf.vencedor === a ? b : a);
      }
      confrontos.push(cf);
    });
    return completo(de) ? { vencedores, perdedores } : null;
  };

  const fechar = () => {
    st.fim = true;
  };

  if (c.format === "fases" && c.fases) {
    const out = montarFases(c.fases, {
      semente: ctx.semente,
      temporada: ctx.temporada,
      compId: def.id,
      dias,
      pausa,
      forca: f,
      participantes: ctx.clubes,
      entradas: ctx.entradas,
      externo: ctx.externo,
      placares,
      jogos,
      confrontos,
      tabela,
      penaltis: (a, b, chave) => penaltis(a, b, f(a), f(b), hash32(`${ctx.semente}:${ctx.temporada}:pen:${def.id}:${chave}`)),
    });
    tabelas = out.tabelas;
    st.classificacao = out.tabelas.find((t) => t.linhas.length === st.participantes.length)?.linhas ?? [];
    st.classificam = out.classificam;
    st.fases = out.resultados;
    st.campeao = out.campeao;
    st.fim = out.fim;
  } else if (c.format === "round-robin") {
    const t = fasePontos(ctx.clubes, c.legs ?? 2, (k) => `Rodada ${k + 1}`);
    const linhasParciais = tabela(ctx.clubes, jogos, placares);
    tabelas = [{ nome: c.name, linhas: t ?? linhasParciais }];
    st.classificacao = t ?? linhasParciais;
    if (t) {
      st.campeao = t[0].clube;
      st.descem = rebaixa ? t.slice(-rebaixa).map((l) => l.clube) : [];
      st.sobem = c.promote ? t.slice(0, c.promote).map((l) => l.clube) : [];
      if (c.playoff) {
        const pares = c.playoff.pairs.map(([x, y]) => [t[x - 1].clube, t[y - 1].clube] as [number, number]);
        const r = faseMata(pares, c.playoff.legs, "Playoff de acesso");
        if (r) {
          st.sobem.push(...r.vencedores);
          fechar();
        }
      } else fechar();
    }
  } else if (c.format === "round-robin+groups" && c.secondStage) {
    const t = fasePontos(ctx.clubes, c.legs ?? 1, (k) => `Primeira fase · Rodada ${k + 1}`);
    tabelas = [{ nome: "Primeira fase", linhas: t ?? tabela(ctx.clubes, jogos, placares) }];
    st.classificacao = tabelas[0].linhas;
    if (t) {
      st.descem = rebaixa ? t.slice(-rebaixa).map((l) => l.clube) : [];
      const de = jogos.length;
      const grupos = c.secondStage.groups.map((g) => g.map((pos) => t[pos - 1].clube));
      // os dois grupos jogam nas mesmas datas
      const rods = grupos.map((g) => todosContraTodos(g, c.secondStage!.legs));
      for (let k = 0; k < rods[0].length; k++) {
        rods.forEach((r, gi) => r[k].forEach(([a, b]) => add(a, b, `Grupo ${"BC"[gi]} · Rodada ${k + 1}`)));
        rodada++;
      }
      const tabs = grupos.map((g) => tabela(g, jogos.slice(de), placares));
      tabelas = tabs.map((l, gi) => ({ nome: `Grupo ${"BC"[gi]}`, linhas: l }));
      if (completo(de)) {
        st.sobem = tabs.flatMap((l) => l.slice(0, c.secondStage!.promotePerGroup).map((x) => x.clube));
        const r = faseMata([[tabs[0][0].clube, tabs[1][0].clube]], c.secondStage.finalLegs, "Final");
        if (r) {
          st.campeao = r.vencedores[0];
          fechar();
        }
      }
    }
  } else if (c.format === "groups+knockout") {
    const grupos = ctx.grupos ?? [];
    const de = jogos.length;
    const rods = grupos.map((g) => todosContraTodos(g, c.groupLegs ?? 2));
    const nRod = Math.max(...rods.map((r) => r.length));
    for (let k = 0; k < nRod; k++) {
      rods.forEach((r, gi) => (r[k] ?? []).forEach(([a, b]) => add(a, b, `Grupo A${gi + 1} · Rodada ${k + 1}`)));
      rodada++;
    }
    const tabs = grupos.map((g) => tabela(g, jogos.slice(de), placares));
    tabelas = tabs.map((l, gi) => ({ nome: `Grupo A${gi + 1}`, linhas: l }));
    if (completo(de)) {
      const passam = c.advancePerGroup ?? 4;
      // 2ª fase: grupos em pares (A1×A2, A3×A4...): 1º×4º e 2º×3º cruzados
      let pares: [number, number][] = [];
      for (let g = 0; g + 1 < tabs.length; g += 2) {
        const x = tabs[g].slice(0, passam).map((l) => l.clube);
        const y = tabs[g + 1].slice(0, passam).map((l) => l.clube);
        for (let k = 0; k < passam; k++) pares.push(k < passam / 2 ? [x[k], y[passam - 1 - k]] : [y[passam - 1 - k], x[k]]);
      }
      const legs = c.knockoutLegs ?? 2;
      let n = pares.length * 2;
      let fase = 2;
      for (;;) {
        const nome = n > 8 ? `${fase}ª fase` : NOMES_MATA(n);
        if (n === 4) {
          // semifinal + playoff de acesso entre eliminados nas quartas, nas mesmas datas
          const quartas = confrontos.filter((x) => x.fase === "Quartas de final");
          const elim = quartas.map((x) => (x.vencedor === x.a ? x.b : x.a));
          const rodadaSemi = rodada;
          const semi = faseMata(pares, legs, nome);
          const fimSemi = rodada;
          rodada = rodadaSemi;
          const po = faseMata(
            [
              [elim[0], elim[1]],
              [elim[2], elim[3]],
            ],
            legs,
            "Playoff de acesso",
          );
          rodada = fimSemi;
          if (!semi || !po) break;
          st.sobem = [...pares.flat(), ...po.vencedores];
          pares = [[semi.vencedores[0], semi.vencedores[1]]];
          n = 2;
          continue;
        }
        const r = faseMata(pares, legs, nome);
        if (!r) break;
        if (n === 2) {
          st.campeao = r.vencedores[0];
          fechar();
          break;
        }
        pares = [];
        for (let k = 0; k + 1 < r.vencedores.length; k += 2) pares.push([r.vencedores[k], r.vencedores[k + 1]]);
        n /= 2;
        fase++;
      }
    }
  }
  st.tabelas = tabelas;
  return st;
}

// ─── avançar o tempo ─────────────────────────────────────────────────────

export type Mundo = { comps: Competicao[]; ctx: Map<string, Contexto>; resultados: Record<string, Uint8Array> };

export function estados(m: Mundo): EstadoCompeticao[] {
  const prontos = new Map<string, EstadoCompeticao>();
  const externo = (comp: string, fase: string) => {
    const e = prontos.get(comp);
    const k = (e?.comp as Def | undefined)?.fases?.findIndex((x) => x.nome === fase) ?? -1;
    return k >= 0 ? e?.fases?.[k] : undefined;
  };
  return m.comps.map((c) => {
    const e = montar(c, { ...m.ctx.get(c.id)!, externo }, m.resultados[c.id] ?? new Uint8Array());
    prontos.set(c.id, e);
    return e;
  });
}

/** Próximo jogo (ainda sem placar) de um clube, em qualquer competição. */
export function proximoJogo(es: EstadoCompeticao[], clube: number): { comp: Competicao; jogo: Jogo } | null {
  let melhor: { comp: Competicao; jogo: Jogo } | null = null;
  for (const e of es)
    for (const g of e.jogos)
      if (!e.placares[g.i] && (g.casa === clube || g.fora === clube) && (!melhor || g.data < melhor.jogo.data)) melhor = { comp: e.comp, jogo: g };
  return melhor;
}

/**
 * Simula todos os jogos com data até `ate` (inclusive), em todas as competições, rodada a rodada
 * (as fases seguintes do mata-mata só existem quando a anterior acaba). Devolve os resultados novos.
 */
export function simularAte(m: Mundo, ate: Dia): Record<string, Uint8Array> {
  const res: Record<string, Uint8Array> = { ...m.resultados };
  const prontos = new Map<string, EstadoCompeticao>();
  const externo = (comp: string, fase: string) => {
    const e = prontos.get(comp);
    const k = (e?.comp as Def | undefined)?.fases?.findIndex((x) => x.nome === fase) ?? -1;
    return k >= 0 ? e?.fases?.[k] : undefined;
  };
  for (const c of m.comps) {
    const ctx = { ...m.ctx.get(c.id)!, externo };
    let bytes = Array.from(res[c.id] ?? []);
    for (;;) {
      const e = montar(c, ctx, Uint8Array.from(bytes));
      const pendentes = e.jogos.filter((g) => !e.placares[g.i] && g.data <= ate);
      if (!pendentes.length) break;
      // resultados entram na ordem dos jogos: preenche até o último pendente desta leva
      const ate_i = Math.max(...pendentes.map((g) => g.i));
      for (let i = bytes.length; i <= ate_i; i++) {
        const g = e.jogos[i];
        const fixo = ctx.fixos?.get(i);
        const [a, b] = fixo ?? simularPlacar(ctx.forca.get(g.casa) ?? 50, ctx.forca.get(g.fora) ?? 50, hash32(`${ctx.semente}:${ctx.temporada}:jogo:${c.id}:${i}`), ctx.mods?.get(g.casa), ctx.mods?.get(g.fora));
        bytes.push((a << 4) | b);
      }
      bytes = bytes.slice();
    }
    res[c.id] = Uint8Array.from(bytes);
    prontos.set(c.id, montar(c, ctx, res[c.id]));
  }
  return res;
}

/** Data do último jogo conhecido do calendário (para "terminar a temporada"). */
export function temporadaAcabou(es: EstadoCompeticao[]): boolean {
  return es.every((e) => e.fim);
}
