/**
 * Competições descritas por fases (estaduais, Copa do Brasil, Libertadores, Sul-Americana).
 * Cada fase é de pontos (grupos, cruzado entre grupos ou potes) ou mata-mata (jogo único ou ida e volta).
 * Quem joga cada fase sai de "fichas" ligadas às fases anteriores:
 *   N            os que entram nesta fase (lista do pacote)
 *   V* / V3      vencedores do mata-mata anterior (todos, ou o do confronto 3); P* / P3: perdedores
 *   G3 / G1-8    posição na classificação geral da última fase de pontos (ou faixa)
 *   A2           2º do grupo A da última fase de pontos
 *   2*           todos os 2ºs colocados dos grupos, do melhor para o pior
 *   X:comp:fase:<ficha>  resultado de uma fase de outra competição (ex.: eliminados da Libertadores)
 * Tudo determinístico: mesma semente e mesmos placares → mesmas tabelas, sorteios e datas.
 */
import { hash32, rng } from "@/lib/tp/rng";
import { paraDia, type Dia } from "@/lib/tp/save/formato";
import type { Confronto, Jogo, Linha, Placar } from "./motor";

export type FaseDef = {
  nome: string;
  tipo: "pontos" | "mata";
  /** Janela da fase ("MM-DD"). */
  datas: [string, string];
  entram?: string[];
  // pontos
  grupos?: number;
  /** Grupos montados por fichas (ex.: os 3 primeiros do grupo A formam o grupo C). */
  gruposFichas?: string[][];
  /** Dias da semana desta fase (ex.: final num sábado). */
  dias?: string[];
  /** Grupos do regulamento (ids dos clubes). */
  gruposFixos?: number[][];
  /** todos: todos contra todos no grupo; cruzado: só contra os de outros grupos; potes: pote inteiro + alguns de outros potes. */
  modo?: "todos" | "cruzado" | "potes";
  turnos?: 1 | 2;
  /** potes: quantos jogos contra clubes de outros potes. */
  cruzados?: number;
  // mata
  pares?: [string, string][];
  sorteio?: boolean;
  /** Jogo único na casa do mais fraco (fases iniciais da Copa do Brasil). */
  mandoFraco?: boolean;
  jogos?: 1 | 2;
  /** Empate no agregado: passa quem fez melhor campanha (o primeiro do par). */
  vantagem?: boolean;
};

export type ResultadoFase =
  | { tipo: "pontos"; grupos: { nome: string; linhas: Linha[] }[]; geral: Linha[]; mostrarGeral: boolean }
  | { tipo: "mata"; vencedores: number[]; perdedores: number[] };

/** O que o motor empresta para montar as fases. */
export type Api = {
  semente: number;
  temporada: number;
  compId: string;
  dias?: number[];
  pausa?: [string, string];
  forca: (id: number) => number;
  participantes: number[];
  entradas?: Record<number, number[]>;
  externo?: (comp: string, fase: string) => ResultadoFase | undefined;
  placares: (Placar | undefined)[];
  jogos: Jogo[];
  confrontos: Confronto[];
  tabela: (clubes: number[], jogos: Jogo[], placares: (Placar | undefined)[]) => Linha[];
  penaltis: (a: number, b: number, chave: string) => number;
};

export type SaidaFases = {
  tabelas: { nome: string; linhas: Linha[] }[];
  classificam: Record<string, number>;
  resultados: (ResultadoFase | undefined)[];
  campeao?: number;
  fim: boolean;
};

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIA_MS = 86400000;
const SEMANA: Record<string, number> = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 };
const diasDe = (F: FaseDef, api: Api) => (F.dias ? F.dias.map((d) => SEMANA[d]) : api.dias);
const BASE = Date.UTC(2000, 0, 1);
const semana = (d: Dia) => new Date(BASE + d * DIA_MS).getUTCDay();

/** Datas das rodadas: espalhadas na janela, cada uma no próximo dia da semana permitido, sem repetir e fora da pausa. */
export function datasDaJanela(ano: number, janela: [string, string], n: number, dias?: number[], pausa?: [string, string], depoisDe = -Infinity): Dia[] {
  const d = (s: string) => paraDia(ano, +s.slice(0, 2), +s.slice(3, 5));
  const ini = d(janela[0]);
  const fim = d(janela[1]);
  const p = pausa ? [d(pausa[0]), d(pausa[1])] : null;
  const pode = (x: Dia) => !(p && x >= p[0] && x <= p[1]) && (!dias || dias.includes(semana(x)));
  // dias permitidos dentro da janela: as rodadas ficam espalhadas por igual entre eles
  const vagas: Dia[] = [];
  for (let x = Math.max(ini, depoisDe + 1); x <= fim; x++) if (pode(x)) vagas.push(x);
  if (vagas.length >= n) return Array.from({ length: n }, (_, r) => vagas[n === 1 ? 0 : Math.round((r * (vagas.length - 1)) / (n - 1))]);
  // não cabe: usa todos e continua depois do fim da janela
  const out = [...vagas];
  let x = (out[out.length - 1] ?? Math.max(ini, depoisDe + 1) - 1) + 1;
  while (out.length < n) {
    if (pode(x)) out.push(x);
    x++;
  }
  return out;
}

function embaralhar<T>(l: T[], r: () => number): T[] {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Rodadas sem repetir clube: emparelhamentos perfeitos (quando possível) com as arestas dadas. */
const AGENDA = new Map<string, [number, number][][]>();
function agendar(arestas: [number, number][], semente: number): [number, number][][] {
  const chave = `${semente}|${arestas.map((e) => e.join("-")).join(",")}`;
  const pronto = AGENDA.get(chave);
  if (pronto) return pronto;
  const r = agendarSemCache(arestas, semente);
  if (AGENDA.size > 200) AGENDA.clear();
  AGENDA.set(chave, r);
  return r;
}

function agendarSemCache(arestas: [number, number][], semente: number): [number, number][][] {
  const total = arestas.length;
  for (let tent = 0; tent < 60; tent++) {
    const r = rng(semente + tent * 7919);
    let resto = embaralhar(arestas, r);
    const rodadas: [number, number][][] = [];
    let travou = false;
    while (resto.length) {
      const nos = new Set(resto.flat());
      // procura um emparelhamento que cubra todos os clubes que ainda têm jogos (backtracking pequeno)
      const usados = new Set<number>();
      const escolha: [number, number][] = [];
      const lista = [...nos].sort((a, b) => resto.filter((e) => e.includes(a)).length - resto.filter((e) => e.includes(b)).length);
      let passos = 0;
      const dfs = (k: number): boolean => {
        if (++passos > 20000) return false;
        while (k < lista.length && usados.has(lista[k])) k++;
        if (k >= lista.length) return true;
        const a = lista[k];
        for (const e of resto) {
          if (!e.includes(a)) continue;
          const b = e[0] === a ? e[1] : e[0];
          if (usados.has(b)) continue;
          usados.add(a);
          usados.add(b);
          escolha.push(e);
          if (dfs(k + 1)) return true;
          escolha.pop();
          usados.delete(a);
          usados.delete(b);
        }
        return false;
      };
      if (!dfs(0)) {
        travou = true;
        break;
      }
      rodadas.push([...escolha]);
      const tirar = new Set(escolha);
      resto = resto.filter((e) => !tirar.has(e));
    }
    if (!travou && rodadas.flat().length === total) return rodadas;
  }
  // não achou emparelhamento perfeito: rodadas gulosas (alguém folga)
  const rodadas: [number, number][][] = [];
  let resto = [...arestas];
  while (resto.length) {
    const usados = new Set<number>();
    const rod: [number, number][] = [];
    for (const e of resto)
      if (!usados.has(e[0]) && !usados.has(e[1])) {
        rod.push(e);
        usados.add(e[0]);
        usados.add(e[1]);
      }
    rodadas.push(rod);
    const t = new Set(rod);
    resto = resto.filter((e) => !t.has(e));
  }
  return rodadas;
}

/** Turno único equilibrado: em cada rodada, manda quem jogou menos em casa. */
function mandos(rodadas: [number, number][][]): [number, number][][] {
  const casa = new Map<number, number>();
  return rodadas.map((r) =>
    r.map(([a, b]) => {
      const ca = casa.get(a) ?? 0;
      const cb = casa.get(b) ?? 0;
      const [x, y] = ca <= cb ? [a, b] : [b, a];
      casa.set(x, (casa.get(x) ?? 0) + 1);
      return [x, y] as [number, number];
    }),
  );
}

function circulo(clubes: number[]): [number, number][][] {
  const t = clubes.length % 2 ? [...clubes, -1] : [...clubes];
  const n = t.length;
  const rodadas: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const jogos: [number, number][] = [];
    for (let k = 0; k < n / 2; k++) {
      const a = t[k];
      const b = t[n - 1 - k];
      if (a !== -1 && b !== -1) jogos.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rodadas.push(jogos);
    t.splice(1, 0, t.pop()!);
  }
  return rodadas;
}

const desempenho = (a: Linha, b: Linha) => b.pts - a.pts || b.gp - b.gc - (a.gp - a.gc) || b.gp - a.gp || b.v - a.v || a.clube - b.clube;

/** Monta as fases até onde os placares permitem. */
export function montarFases(fases: FaseDef[], api: Api): SaidaFases {
  const { jogos, placares, confrontos } = api;
  const res: (ResultadoFase | undefined)[] = [];
  const tabelas: { nome: string; linhas: Linha[] }[] = [];
  const classificam: Record<string, number> = {};
  let rodada = 0;
  let ultimaData = -Infinity;
  let campeao: number | undefined;
  const r0 = (ctx: string) => rng(hash32(`${api.semente}:${api.temporada}:${api.compId}:${ctx}`));

  const ultimaPontos = (k: number) => {
    for (let i = k - 1; i >= 0; i--) if (fases[i].tipo === "pontos") return res[i] as Extract<ResultadoFase, { tipo: "pontos" }> | undefined;
    return undefined;
  };
  const ultimaMata = (k: number) => (k > 0 && fases[k - 1].tipo === "mata" ? (res[k - 1] as Extract<ResultadoFase, { tipo: "mata" }> | undefined) : undefined);

  /** Resolve fichas; null = depende de algo que ainda não aconteceu. */
  function resolver(fichas: string[], k: number): number[] | null {
    const out: number[] = [];
    for (const f of fichas) {
      if (/^#\d+$/.test(f)) {
        out.push(+f.slice(1));
        continue;
      }
      if (f === "N") {
        out.push(...(api.entradas?.[k] ?? (k === 0 ? api.participantes : [])));
        continue;
      }
      let fonte: ResultadoFase | undefined;
      let ficha = f;
      let ext = false;
      if (f.startsWith("X:")) {
        const [, comp, fase, resto] = f.split(":");
        fonte = api.externo?.(comp, fase);
        if (!fonte) return null;
        ficha = resto;
        ext = true;
      }
      const vm = ficha.match(/^([VP])(\*|\d+)$/);
      if (vm) {
        const m = ext ? fonte : ultimaMata(k);
        if (!m || m.tipo !== "mata") return null;
        const l = vm[1] === "V" ? m.vencedores : m.perdedores;
        out.push(...(vm[2] === "*" ? l : [l[+vm[2] - 1]]).filter((x) => x !== undefined));
        continue;
      }
      const p = ext ? fonte : ultimaPontos(k);
      if (!p || p.tipo !== "pontos") return null;
      let m: RegExpMatchArray | null;
      if ((m = ficha.match(/^G(\d+)(?:-(\d+))?$/))) {
        const a = +m[1];
        const b = m[2] ? +m[2] : a;
        for (let i = a; i <= b; i++) if (p.geral[i - 1]) out.push(p.geral[i - 1].clube);
      } else if ((m = ficha.match(/^(\d+)\*(?::(\d+))?$/))) {
        // n-ésimos colocados dos grupos, do melhor para o pior (":k" = só os k melhores)
        const pos = +m[1];
        const l = p.grupos
          .map((g) => g.linhas[pos - 1])
          .filter(Boolean)
          .sort(desempenho)
          .map((x) => x.clube);
        out.push(...(m[2] ? l.slice(0, +m[2]) : l));
      } else if ((m = ficha.match(/^([A-Z])(\d+)$/))) {
        const g = p.grupos[LETRAS.indexOf(m[1])];
        const l = g?.linhas[+m[2] - 1];
        if (l) out.push(l.clube);
      }
    }
    return out;
  }

  const add = (casa: number, fora: number, fase: string, data: Dia, extra: Partial<Jogo> = {}) => {
    jogos.push({ i: jogos.length, casa, fora, rodada, data, fase, ...extra });
  };
  const completo = (de: number) => jogos.slice(de).every((g) => placares[g.i]);

  for (let k = 0; k < fases.length; k++) {
    const F = fases[k];
    const fichas = F.entram ?? (k === 0 ? ["N"] : fases[k - 1].tipo === "mata" ? ["V*"] : []);
    if (api.entradas?.[k]?.length && !fichas.includes("N")) fichas.push("N");
    const quem = resolver(fichas, k);
    if (!quem) break;
    const de = jogos.length;

    if (F.tipo === "pontos") {
      // grupos
      let grupos: number[][];
      if (F.gruposFichas) {
        const gs = F.gruposFichas.map((g) => resolver(g, k));
        if (gs.some((g) => !g)) break;
        grupos = gs as number[][];
      } else if (F.gruposFixos) grupos = F.gruposFixos.map((g) => g.filter((id) => quem.includes(id)));
      else if ((F.grupos ?? 1) > 1) {
        const n = F.grupos!;
        const r = r0(`grupos:${k}`);
        // potes pela força (como o ranking da confederação): os mais fortes ficam em grupos diferentes
        const ord = [...quem].sort((a, b) => api.forca(b) - api.forca(a) || a - b);
        grupos = Array.from({ length: n }, () => [] as number[]);
        for (let p = 0; p * n < ord.length; p++) {
          const pote = embaralhar(ord.slice(p * n, p * n + n), r);
          pote.forEach((id, g) => grupos[g].push(id));
        }
      } else grupos = [quem];
      const modo = F.modo ?? "todos";
      const turnos = F.turnos ?? 1;
      let rods: [number, number][][];
      if (modo === "todos") {
        const por = grupos.map((g) => circulo(g));
        const n = Math.max(...por.map((r) => r.length));
        rods = Array.from({ length: n }, (_, i) => por.flatMap((r) => r[i] ?? []));
      } else if (modo === "cruzado") {
        const arestas: [number, number][] = [];
        grupos.forEach((g, gi) => grupos.forEach((h, hi) => hi > gi && g.forEach((a) => h.forEach((b) => arestas.push([a, b])))));
        if (grupos.length === 2 && grupos[0].length === grupos[1].length) {
          const [A, B] = grupos;
          rods = A.map((_, r) => A.map((a, i) => [a, B[(i + r) % B.length]] as [number, number]));
        } else rods = agendar(arestas, hash32(`${api.semente}:${api.compId}:${k}`));
        rods = mandos(rods);
      } else {
        // potes: todos do pote (turno único) + `cruzados` rodadas contra outros potes
        const intra = grupos.map((g) => circulo(g));
        const n = Math.max(...intra.map((r) => r.length));
        rods = Array.from({ length: n }, (_, i) => intra.flatMap((r) => r[i] ?? []));
        const P = grupos.length;
        const combos: [number, number][][][] = [];
        if (P === 4) {
          const tipos = [
            [
              [0, 1],
              [2, 3],
            ],
            [
              [0, 2],
              [1, 3],
            ],
            [
              [0, 3],
              [1, 2],
            ],
          ];
          const tam = grupos[0].length;
          for (let s = 0; s < tam; s++)
            for (const t of tipos) combos.push(t.map(([x, y]) => grupos[x].map((a, i) => [a, grupos[y][(i + s) % tam]] as [number, number])));
        }
        const escolhidos = embaralhar(combos, r0(`potes:${k}`)).slice(0, F.cruzados ?? 0);
        rods = mandos([...rods, ...escolhidos.map((c) => c.flat())]);
      }
      if (turnos === 2) rods = [...rods, ...rods.map((r) => r.map(([a, b]) => [b, a] as [number, number]))];
      const datas = datasDaJanela(api.temporada, F.datas, rods.length, diasDe(F, api), api.pausa, ultimaData);
      const variasPontos = fases.filter((x) => x.tipo === "pontos").length > 1;
      const pre = variasPontos || fases.length > 1 ? `${F.nome} · ` : "";
      const nomeG = (gi: number) => `${variasPontos ? `${F.nome} · ` : ""}${modo === "potes" ? "Pote" : "Grupo"} ${LETRAS[gi]}`;
      rods.forEach((r, i) => {
        for (const [a, b] of r) {
          const gi = grupos.findIndex((x) => x.includes(a));
          const g = modo === "todos" && grupos.length > 1 ? `Grupo ${LETRAS[gi]} · ` : "";
          add(a, b, `${pre}${g}Rodada ${i + 1}`, datas[i]);
        }
        rodada++;
      });
      ultimaData = datas[datas.length - 1] ?? ultimaData;
      const meus = jogos.slice(de);
      const geral = api.tabela(quem, meus, placares);
      const tabGrupos = grupos.map((g, gi) => ({ nome: grupos.length > 1 ? nomeG(gi) : F.nome, linhas: api.tabela(g, modo === "todos" ? meus.filter((x) => g.includes(x.casa)) : meus, placares) }));
      // quantos passam (pelo que a fase seguinte pede): para colorir a tabela
      const prox = fases[k + 1];
      const mostrarGeral = modo !== "todos" || grupos.length === 1;
      const nomeGeral = grupos.length > 1 ? `${F.nome} · Geral` : F.nome;
      if (prox?.entram) {
        let maxG = 0;
        let maxGrupo = 0;
        for (const f of prox.entram) {
          const g = f.match(/^G(\d+)(?:-(\d+))?$/);
          if (g) maxG = Math.max(maxG, +(g[2] ?? g[1]));
          const l = f.match(/^[A-Z](\d+)$/) ?? f.match(/^(\d+)\*$/);
          if (l) maxGrupo = Math.max(maxGrupo, +l[1]);
        }
        if (maxG) classificam[mostrarGeral ? nomeGeral : tabGrupos[0].nome] = maxG;
        if (maxGrupo) for (const t of tabGrupos) classificam[t.nome] = maxGrupo;
      }
      if (grupos.length > 1) tabelas.push(...tabGrupos);
      if (mostrarGeral) tabelas.push({ nome: nomeGeral, linhas: geral });
      if (!completo(de)) break;
      res[k] = { tipo: "pontos", grupos: tabGrupos, geral, mostrarGeral };
      continue;
    }

    // mata-mata
    const legs = F.jogos ?? 1;
    let pares: [number, number][];
    if (F.pares) {
      const p: [number, number][] = [];
      for (const [x, y] of F.pares) {
        const a = resolver([x], k);
        const b = resolver([y], k);
        if (!a || !b) {
          pares = [];
          break;
        }
        if (a[0] !== undefined && b[0] !== undefined) p.push([a[0], b[0]]);
      }
      pares = p;
    } else if (F.sorteio) {
      // sorteio com potes pela força: metade de cima contra a de baixo
      const ord = [...quem].sort((a, b) => api.forca(b) - api.forca(a) || a - b);
      const meio = Math.floor(ord.length / 2);
      const baixo = embaralhar(ord.slice(meio), r0(`sorteio:${k}`));
      pares = embaralhar(
        ord.slice(0, meio).map((a, i) => [a, baixo[i]] as [number, number]),
        r0(`ordem:${k}`),
      );
    } else {
      pares = [];
      for (let i = 0; i < quem.length / 2; i++) pares.push([quem[i], quem[quem.length - 1 - i]]);
    }
    if (!pares.length) break;
    const datas = datasDaJanela(api.temporada, F.datas, legs, diasDe(F, api), api.pausa, ultimaData);
    for (let perna = 0; perna < legs; perna++) {
      pares.forEach(([a, b], i) => {
        const chave = `${F.nome}#${i}`;
        if (legs === 2) add(perna === 0 ? b : a, perna === 0 ? a : b, `${F.nome} · ${perna === 0 ? "Ida" : "Volta"}`, datas[perna], { chave, volta: perna === 1 });
        else add(F.mandoFraco ? b : a, F.mandoFraco ? a : b, F.nome, datas[0], { chave });
      });
      rodada++;
    }
    ultimaData = datas[datas.length - 1] ?? ultimaData;
    const vencedores: number[] = [];
    const perdedores: number[] = [];
    pares.forEach(([a, b], i) => {
      const chave = `${F.nome}#${i}`;
      const js = jogos.slice(de).filter((g) => g.chave === chave);
      const cf: Confronto = { chave, fase: F.nome, a, b };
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
        cf.vencedor = ga > gb ? a : gb > ga ? b : F.vantagem ? a : api.penaltis(a, b, chave);
        vencedores.push(cf.vencedor);
        perdedores.push(cf.vencedor === a ? b : a);
      }
      confrontos.push(cf);
    });
    if (!completo(de)) break;
    res[k] = { tipo: "mata", vencedores, perdedores };
    if (k === fases.length - 1 && vencedores.length === 1) campeao = vencedores[0];
  }
  const fim = res.length === fases.length && res.every(Boolean);
  return { tabelas, classificam, resultados: res, campeao, fim };
}
