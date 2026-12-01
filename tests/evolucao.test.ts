// Evolução dos jogadores: jovens sobem, veteranos caem, ninguém se aposenta, determinística.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Jogador } from "@/lib/tp/data/pacote";
import { NOTA_MAX, NOTA_MIN, anoNascimento, notasNoAno } from "@/lib/tp/temporada/evolucao";

const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const jogadores: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));
const ANO = 2026;
const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

test("em 3 anos: jovens (até 21) sobem na média, veteranos (33+) caem", () => {
  const jovens = jogadores.filter((j) => ANO - anoNascimento(j, ANO) <= 21);
  const velhos = jogadores.filter((j) => ANO - anoNascimento(j, ANO) >= 33);
  const dj = media(jovens.map((j) => notasNoAno(j, ANO, ANO + 3, 77).geral - j.geral));
  const dv = media(velhos.map((j) => notasNoAno(j, ANO, ANO + 3, 77).geral - j.geral));
  console.log(`em 3 anos: jovens ${dj.toFixed(1)} (${jovens.length}), veteranos ${dv.toFixed(1)} (${velhos.length})`);
  assert.ok(dj > 3, `jovens ${dj}`);
  assert.ok(dv < -2 && dv > -10, `veteranos ${dv}`);
});

test("sem aposentadoria: depois de 15 anos todos continuam, com notas dentro dos limites e potencial ≥ geral", () => {
  for (const j of jogadores) {
    const n = notasNoAno(j, ANO, ANO + 15, 5);
    assert.ok(n.geral >= NOTA_MIN && n.geral <= NOTA_MAX, `${j.nome}: ${n.geral}`);
    assert.ok(n.potencial >= n.geral);
  }
});

test("determinística por carreira: mesma semente → mesmas notas; outra semente → outras", () => {
  const a = jogadores.slice(0, 300).map((j) => notasNoAno(j, ANO, ANO + 4, 11).geral);
  const b = jogadores.slice(0, 300).map((j) => notasNoAno(j, ANO, ANO + 4, 11).geral);
  const c = jogadores.slice(0, 300).map((j) => notasNoAno(j, ANO, ANO + 4, 12).geral);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test("técnico ajuda os jovens do clube dele", () => {
  const jovens = jogadores.filter((j) => ANO - anoNascimento(j, ANO) <= 21);
  const sem = media(jovens.map((j) => notasNoAno(j, ANO, ANO + 3, 9).geral));
  const com = media(jovens.map((j) => notasNoAno(j, ANO, ANO + 3, 9, () => 1.5).geral));
  assert.ok(com > sem + 1, `${com} × ${sem}`);
});
