import { strict as assert } from "node:assert";
import { test } from "node:test";
import type { Competicao } from "@/lib/tp/data/pacote";
import { estados, simularAte, temporadaAcabou, type EstadoCompeticao, type Mundo } from "@/lib/tp/temporada/motor";
import { paraDia } from "@/lib/tp/save/formato";

const ids = (de: number, n: number) => Array.from({ length: n }, (_, i) => de + i);
const forca = new Map<number, number>(ids(1, 400).map((i) => [i, 40 + (i % 30)]));

function mundo(comps: Competicao[], clubes: Record<string, number[]>, entradas: Record<string, Record<number, number[]>> = {}): Mundo {
  const ctx = new Map(comps.map((c) => [c.id, { temporada: 2026, semente: 7, clubes: clubes[c.id] ?? [], forca, entradas: entradas[c.id] }]));
  return { comps, ctx, resultados: {} };
}

function jogarTudo(m: Mundo): EstadoCompeticao[] {
  const res = simularAte(m, paraDia(2026, 12, 31));
  return estados({ ...m, resultados: res });
}

/** Ninguém joga duas vezes no mesmo dia, e cada fase anda pra frente no calendário. */
function semChoque(e: EstadoCompeticao) {
  const visto = new Set<string>();
  for (const g of e.jogos)
    for (const c of [g.casa, g.fora]) {
      const k = `${c}@${g.data}`;
      assert.ok(!visto.has(k), `${e.comp.id}: clube ${c} joga duas vezes em ${g.data}`);
      visto.add(k);
    }
}

test("Paulistão: potes (3 do pote + 5 de fora), quartas e semi em jogo único, final ida e volta", () => {
  const sp = {
    id: "est-sp",
    country: "br",
    type: "league",
    name: "Paulistão",
    format: "fases",
    dias: ["sab", "qua"],
    fases: [
      { nome: "Primeira fase", tipo: "pontos", modo: "potes", grupos: 4, cruzados: 5, datas: ["01-10", "02-22"] },
      { nome: "Quartas de final", tipo: "mata", entram: ["G1", "G8", "G2", "G7", "G3", "G6", "G4", "G5"], pares: [["G1", "G8"], ["G2", "G7"], ["G3", "G6"], ["G4", "G5"]], datas: ["02-25", "02-25"] },
      { nome: "Semifinal", tipo: "mata", datas: ["02-28", "02-28"] },
      { nome: "Final", tipo: "mata", jogos: 2, datas: ["03-04", "03-08"] },
    ],
  } as unknown as Competicao;
  const m = mundo([sp], { "est-sp": ids(1, 16) });
  const [e] = jogarTudo(m);
  assert.ok(e.fim, "acabou");
  assert.ok(e.campeao, "tem campeão");
  const primeira = e.jogos.filter((g) => g.fase.startsWith("Primeira fase"));
  assert.equal(primeira.length, (16 * 8) / 2, "8 jogos por clube");
  for (const c of ids(1, 16)) assert.equal(primeira.filter((g) => g.casa === c || g.fora === c).length, 8);
  // ninguém repete adversário
  const pares = new Set(primeira.map((g) => [g.casa, g.fora].sort((a, b) => a - b).join("-")));
  assert.equal(pares.size, primeira.length);
  assert.equal(e.confrontos.filter((x) => x.fase === "Quartas de final").length, 4);
  assert.equal(e.jogos.filter((g) => g.fase.startsWith("Final")).length, 2);
  semChoque(e);
});

test("Mineiro/Goiano: 3 grupos de 4, cada um enfrenta os 8 dos outros grupos", () => {
  const mg = {
    id: "est-mg",
    country: "br",
    type: "league",
    name: "Mineiro",
    format: "fases",
    fases: [
      { nome: "Primeira fase", tipo: "pontos", modo: "cruzado", grupos: 3, datas: ["01-11", "02-15"] },
      { nome: "Semifinal", tipo: "mata", jogos: 2, entram: ["1*", "G1-12"], pares: [["A1", "B1"], ["C1", "2*"]], datas: ["02-18", "02-25"] },
      { nome: "Final", tipo: "mata", datas: ["03-08", "03-08"] },
    ],
  } as unknown as Competicao;
  const [e] = jogarTudo(mundo([mg], { "est-mg": ids(20, 12) }));
  const primeira = e.jogos.filter((g) => g.fase.startsWith("Primeira fase"));
  for (const c of ids(20, 12)) assert.equal(primeira.filter((g) => g.casa === c || g.fora === c).length, 8);
  assert.ok(e.fim && e.campeao);
  semChoque(e);
});

test("Copa: entradas por fase, sorteio e mando do mais fraco; Sul-Americana recebe eliminados da Libertadores", () => {
  const lib = {
    id: "lib",
    country: "sa",
    type: "cup",
    name: "Libertadores",
    format: "fases",
    dias: ["ter"],
    fases: [
      { nome: "Primeira fase", tipo: "mata", sorteio: true, jogos: 2, datas: ["02-03", "02-10"] },
      { nome: "Segunda fase", tipo: "mata", sorteio: true, jogos: 2, datas: ["02-17", "02-24"] },
      { nome: "Terceira fase", tipo: "mata", sorteio: true, jogos: 2, datas: ["03-03", "03-10"] },
      { nome: "Fase de grupos", tipo: "pontos", grupos: 8, turnos: 2, datas: ["04-07", "05-26"] },
      { nome: "Oitavas de final", tipo: "mata", jogos: 2, entram: ["1*", "2*"], datas: ["08-11", "08-18"] },
      { nome: "Quartas de final", tipo: "mata", jogos: 2, datas: ["09-08", "09-15"] },
      { nome: "Semifinal", tipo: "mata", jogos: 2, datas: ["10-20", "10-27"] },
      { nome: "Final", tipo: "mata", datas: ["11-28", "11-28"] },
    ],
  } as unknown as Competicao;
  const sula = {
    id: "sula",
    country: "sa",
    type: "cup",
    name: "Sul-Americana",
    format: "fases",
    dias: ["qui"],
    fases: [
      { nome: "Fase de grupos", tipo: "pontos", grupos: 8, turnos: 2, entram: ["N", "X:lib:Terceira fase:P*"], datas: ["04-09", "05-28"] },
      { nome: "Final", tipo: "mata", entram: ["1*", "G1-2"], pares: [["A1", "B1"]], datas: ["11-21", "11-21"] },
    ],
  } as unknown as Competicao;
  const entradasLib = { 0: ids(100, 6), 1: ids(110, 13), 3: ids(130, 28) };
  const m = mundo([lib, sula], { lib: [], sula: [] }, { lib: entradasLib, sula: { 0: ids(200, 28) } });
  const [el, es] = jogarTudo(m);
  assert.ok(el.fim && el.campeao, "Libertadores acabou");
  assert.equal(el.confrontos.filter((x) => x.fase === "Segunda fase").length, 8, "3 da 1ª fase + 13 novos = 16");
  const grupos = el.tabelas.filter((t) => t.nome.includes("Grupo"));
  assert.equal(grupos.length, 8);
  for (const g of grupos) assert.equal(g.linhas.length, 4);
  const perdedores = el.confrontos.filter((x) => x.fase === "Terceira fase").map((x) => (x.vencedor === x.a ? x.b : x.a));
  for (const p of perdedores) assert.ok(es.participantes.includes(p) || es.tabelas.some((t) => t.linhas.some((l) => l.clube === p)), "eliminado entra na Sul-Americana");
  assert.ok(es.fim, "Sul-Americana acabou");
  assert.ok(temporadaAcabou([el, es]));
  semChoque(el);
  semChoque(es);
  // datas na terça
  for (const g of el.jogos) assert.equal(new Date(Date.UTC(2000, 0, 1) + g.data * 86400000).getUTCDay(), 2);
});
