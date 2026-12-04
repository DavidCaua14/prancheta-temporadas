// Save: ida e volta sem perda e tamanho depois de 1 temporada (spec, seção 14).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Competicao, Jogador } from "@/lib/tp/data/pacote";
import { desempacotar, empacotar } from "@/lib/tp/save/codec";
import { FORMATO, paraDia, type Save } from "@/lib/tp/save/formato";
import { forcaDoTime, simularAte, type Contexto } from "@/lib/tp/temporada/motor";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as { season: number; competitions: Competicao[] };
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));

function saveComTemporada(): Save {
  const jog = new Map<number, Jogador[]>();
  for (const p of br.players) jog.set(p[1], [...(jog.get(p[1]) ?? []), { posicao: p[4], geral: p[7] } as Jogador]);
  const forca = new Map([...jog].map(([c, l]) => [c, forcaDoTime(l)]));
  const ctx = new Map<string, Contexto>(
    indice.competitions.map((c) => [c.id, { temporada: 2026, semente: 42, clubes: br.clubs.filter((x: unknown[]) => x[3] === c.id).map((x: number[]) => x[0]), grupos: c.groupsList, forca }]),
  );
  const resultados = simularAte({ comps: indice.competitions, ctx, resultados: {} }, paraDia(2026, 12, 31));
  return {
    formato: FORMATO,
    pacote: { id: "real", versao: 1 },
    semente: 42,
    temporada: 2026,
    dia: paraDia(2026, 12, 31),
    tecnico: { nome: "Zé Prancheta", nacionalidade: "BR", idade: 44, estilo: 1, reputacao: 0, avatar: { pele: 1, cabelo: 2, corCabelo: 0, barba: 1, oculos: 0, roupa: 3, detalhe: 1 }, atributos: [5, 6, 7, 8, 5, 6, 7] },
    cargos: [{ clube: 101, inicio: paraDia(2026, 1, 10), fim: 0, titulos: 0 }],
    resultados,
    divisoes: { "br-a": [101, 102, 140], "br-d": [103, 200, 201] },
    fisico: { dia: paraDia(2026, 5, 3), moral: 72, treino: 2, partidas: 9, jogadores: { 100123: { cond: 64, tit: 5, prom: [2, 1, 0] }, 100200: { cond: 90, lesaoAte: paraDia(2026, 5, 20) }, 100201: { cond: 100, susp: { "br-d": 1 }, amarelos: { "est-sp": 2 } } } },
    vagas: { "lib:1": [104, 150], "lib:3": [101, 102, 103, 110, 120, 140], "sula:1": [105, 106, 107, 108, 109, 111] },
    historico: [{ ano: 2025, clube: 101, comp: "br-d", pos: 2, fase: 3, marcos: 10, rep: 14 }],
    confianca: 45,
    decisoes: [{ id: 2_600_000 + 1010, ano: 2026, acao: 0 }, { id: 100123, ano: 2026, acao: 1 }, { id: 100300, ano: 2026, acao: 2, valor: 500000, salario: 20000, anos: 3, promessa: 1 }, { id: 100301, ano: 2026, acao: 7, salario: 30000, anos: 2 }, { id: 100302, ano: 2026, acao: 8, dia: 9500 }],
  };
}

test("save: ida e volta sem perda", async () => {
  const s = saveComTemporada();
  const { arquivo } = await empacotar(s);
  assert.deepEqual(await desempacotar(arquivo), s);
});

test("save: até 10 KB depois de uma temporada inteira (4 séries)", async () => {
  const { bytes } = await empacotar(saveComTemporada());
  assert.ok(bytes <= 10 * 1024, `${bytes} bytes`);
  console.log(`save com uma temporada: ${(bytes / 1024).toFixed(1)} KB`);
});
