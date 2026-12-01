// Testes do motor da temporada (spec, seção 14): calendário válido, determinismo e fim da temporada.
// Rodar: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Competicao, Jogador } from "@/lib/tp/data/pacote";
import { estados, forcaDoTime, simularAte, temporadaAcabou, type Contexto, type Mundo } from "@/lib/tp/temporada/motor";
import { paraDia } from "@/lib/tp/save/formato";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as { season: number; competitions: Competicao[] };
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8")) as { clubs: [number, string, string, string][]; players: [number, number, string, string, string, string, string, number, number, number, number?][] };

function mundo(semente: number): Mundo {
  const jog = new Map<number, Jogador[]>();
  for (const [id, clube, nome, nascimento, posicao, pe, nacionalidade, geral, potencial, numero, exata] of br.players) {
    const l = jog.get(clube) ?? [];
    l.push({ id, clube, nome, nascimento, posicao: posicao as Jogador["posicao"], pe, nacionalidade, geral, potencial, numero, ...(exata === 0 ? { exata: false } : {}) });
    jog.set(clube, l);
  }
  const forca = new Map([...jog].map(([c, l]) => [c, forcaDoTime(l)]));
  const ctx = new Map<string, Contexto>();
  for (const c of indice.competitions) {
    const clubes = br.clubs.filter((x) => x[3] === c.id).map((x) => x[0]);
    ctx.set(c.id, { temporada: indice.season, semente, clubes, grupos: c.groupsList, forca });
  }
  return { comps: indice.competitions, ctx, resultados: {} };
}

test("temporada inteira: todas as competições terminam, com campeão, acesso e rebaixamento", () => {
  const m = mundo(12345);
  m.resultados = simularAte(m, paraDia(indice.season, 12, 31));
  const es = estados(m);
  assert.ok(temporadaAcabou(es), "alguma competição não terminou");
  for (const e of es) assert.ok(e.campeao, `${e.comp.id} sem campeão`);
  const porId = Object.fromEntries(es.map((e) => [e.comp.id, e]));
  assert.equal(porId["br-a"].descem.length, 4);
  assert.equal(porId["br-b"].sobem.length, 4);
  assert.equal(porId["br-b"].descem.length, 4);
  assert.equal(porId["br-c"].sobem.length, 4);
  assert.equal(porId["br-c"].descem.length, 2);
  assert.equal(new Set(porId["br-d"].sobem).size, 6);
});

test("cada time joga o número certo de jogos na fase de pontos/grupos", () => {
  const m = mundo(7);
  m.resultados = simularAte(m, paraDia(indice.season, 12, 31));
  const es = estados(m);
  const conta = (comp: string, filtro: (fase: string) => boolean) => {
    const e = es.find((x) => x.comp.id === comp)!;
    const n = new Map<number, number>();
    for (const g of e.jogos.filter((j) => filtro(j.fase))) for (const c of [g.casa, g.fora]) n.set(c, (n.get(c) ?? 0) + 1);
    return [...n.values()];
  };
  assert.ok(conta("br-a", (f) => f.startsWith("Rodada")).every((v) => v === 38));
  assert.ok(conta("br-b", (f) => f.startsWith("Rodada")).every((v) => v === 38));
  assert.ok(conta("br-c", (f) => f.startsWith("Primeira fase")).every((v) => v === 19));
  const d = conta("br-d", (f) => f.startsWith("Grupo"));
  assert.equal(d.length, 96);
  assert.ok(d.every((v) => v === 10));
});

test("determinismo: mesma semente → mesmos placares; semente diferente → outros", () => {
  const a = mundo(99);
  const b = mundo(99);
  const c = mundo(100);
  const fim = paraDia(indice.season, 12, 31);
  const ra = simularAte(a, fim);
  const rb = simularAte(b, fim);
  const rc = simularAte(c, fim);
  for (const id of Object.keys(ra)) assert.deepEqual(ra[id], rb[id]);
  assert.notDeepEqual(ra["br-a"], rc["br-a"]);
});

test("avançar aos poucos dá o mesmo resultado que de uma vez", () => {
  const fim = paraDia(indice.season, 12, 31);
  const umaVez = simularAte(mundo(5), fim);
  const m = mundo(5);
  for (let d = paraDia(indice.season, 1, 1); d <= fim; d += 9) m.resultados = simularAte(m, d);
  m.resultados = simularAte(m, fim);
  for (const id of Object.keys(umaVez)) assert.deepEqual(m.resultados[id], umaVez[id]);
});

test("placares plausíveis: média de gols por jogo entre 2 e 3,2", () => {
  const m = mundo(3);
  const r = simularAte(m, paraDia(indice.season, 12, 31));
  const bytes = Object.values(r).flatMap((x) => Array.from(x));
  const media = bytes.reduce((s, b) => s + (b >> 4) + (b & 15), 0) / bytes.length;
  assert.ok(media > 2 && media < 3.2, `média ${media.toFixed(2)}`);
});

test("clubes grandes vão melhor: em 20 temporadas, os 5 de maior reputação da Série A terminam acima dos 5 menores", () => {
  const rep = new Map(br.clubs.map((c) => [c[0], (c as unknown as number[])[7]]));
  const a = br.clubs.filter((c) => c[3] === "br-a").map((c) => c[0]);
  const ord = [...a].sort((x, y) => rep.get(y)! - rep.get(x)!);
  const grandes = new Set(ord.slice(0, 5));
  const pequenos = new Set(ord.slice(-5));
  let somaG = 0;
  let somaP = 0;
  for (let s = 1; s <= 20; s++) {
    const m = mundo(s * 7919);
    m.resultados = simularAte(m, paraDia(indice.season, 12, 31));
    const t = estados(m).find((e) => e.comp.id === "br-a")!.tabelas[0].linhas;
    t.forEach((l, pos) => {
      if (grandes.has(l.clube)) somaG += pos + 1;
      if (pequenos.has(l.clube)) somaP += pos + 1;
    });
  }
  const mediaG = somaG / 100;
  const mediaP = somaP / 100;
  console.log(`posição média: 5 maiores ${mediaG.toFixed(1)}, 5 menores ${mediaP.toFixed(1)}`);
  assert.ok(mediaG + 4 < mediaP, `grandes ${mediaG.toFixed(1)} × pequenos ${mediaP.toFixed(1)}`);
});
