// Partida em andamento: vai e volta pelo save; registrar limpa; elenco travado durante o jogo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { desempacotar, empacotar } from "@/lib/tp/save/codec";
import { CONFIANCA_INICIAL, paraDia, type Save } from "@/lib/tp/save/formato";

const base: Save = {
  formato: 8,
  pacote: { id: "real", versao: 1 },
  semente: 9,
  temporada: 2026,
  dia: paraDia(2026, 4, 10),
  tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
  cargos: [{ clube: 101, inicio: 0, fim: 0, titulos: 0 }],
  resultados: {},
  historico: [],
  confianca: CONFIANCA_INICIAL,
  decisoes: [],
};

test("partida em andamento: ida e volta pelo save, com táticas e substituições", async () => {
  const s: Save = {
    ...base,
    partida: {
      comp: "br-d",
      jogo: 37,
      tick: 52,
      segundoTempo: true,
      mudancas: [
        { minute: 20, team: 1, kind: "tactic", posture: 4, tempo: 2 },
        { minute: 46, team: 1, kind: "sub", out: 3, in: 14 },
        { minute: 50, team: 1, kind: "tactic", line: 0 },
      ],
    },
  };
  const volta = await desempacotar((await empacotar(s)).arquivo);
  assert.deepEqual(volta.partida, s.partida);
});

test("sem partida em andamento, o save não guarda nada dela", async () => {
  const volta = await desempacotar((await empacotar(base)).arquivo);
  assert.equal(volta.partida, undefined);
});
