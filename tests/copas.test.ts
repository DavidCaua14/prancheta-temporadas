import { strict as assert } from "node:assert";
import { test } from "node:test";
import type { Clube, Competicao } from "@/lib/tp/data/pacote";
import { entradasDaTemporada } from "@/lib/tp/temporada/mundo";

const clube = (id: number, competicao: string, uf = "SP") => ({ id, competicao, uf }) as Clube;

test("Copa do Brasil na 2ª temporada: a nova Série A entra na 5ª fase e quem caiu herda a vaga de quem subiu", () => {
  // Série A original: 1–4; 10 e 11 estavam nas fases iniciais
  const clubes = new Map([1, 2, 3, 4].map((i) => [i, clube(i, "br-a")]));
  for (const i of [10, 11, 12, 13, 14, 15]) clubes.set(i, clube(i, "br-b"));
  const cdb = { id: "cdb", categoria: "copa", entradas: { "0": [12, 13], "1": [10, 11, 14, 15], "4": [1, 2, 3, 4] } } as unknown as Competicao;
  // 3 e 4 caíram; 10 (estava na copa) e 99 (não estava) subiram
  const e = entradasDaTemporada(cdb, false, { "br-a": [1, 2, 10, 99] }, "br-a", clubes)!;
  assert.deepEqual(e[4].sort(), [1, 2, 10, 99].sort());
  const todos = [...e[0], ...e[1]];
  assert.equal(e[0].length, 2);
  assert.equal(e[1].length, 4, "tamanho das fases não muda");
  assert.ok(todos.includes(3) && todos.includes(4), "rebaixados continuam na copa");
  assert.ok(!todos.includes(10), "quem subiu sai das fases iniciais");
});

test("Libertadores na 2ª temporada: estrangeiros ficam, brasileiros vêm das vagas", () => {
  const clubes = new Map<number, Clube>([
    [1, clube(1, "br-a")],
    [2, clube(2, "br-a")],
    [50, clube(50, "", "ARG")],
    [51, clube(51, "", "URU")],
  ]);
  const lib = { id: "lib", categoria: "continental", entradas: { "3": [1, 50, 51], "1": [2] } } as unknown as Competicao;
  const e = entradasDaTemporada(lib, false, {}, "br-a", clubes, { "lib:3": [7, 8], "lib:1": [9] })!;
  assert.deepEqual(e[3], [50, 51, 7, 8]);
  assert.deepEqual(e[1], [9]);
});
