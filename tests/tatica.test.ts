// Escalação e tática: automática válida, saída de jogador tratada, tática muda os placares, escalar mal custa caro.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Jogador } from "@/lib/tp/data/pacote";
import { FORMACOES, efeitoTatico, escalacaoValida, escalarAutomatico, forcaDaEscalacao, melhorFormacao } from "@/lib/tp/tatica";
import { simularPlacar } from "@/lib/tp/temporada/motor";

const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const jog: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));
const elenco = jog.filter((j) => j.clube === 101); // ABC

test("escalação automática: 11 diferentes do elenco, em todas as formações", () => {
  for (const f of FORMACOES) {
    const xi = escalarAutomatico(f, elenco);
    assert.equal(xi.length, 11);
    assert.equal(new Set(xi).size, 11);
    assert.ok(xi.every((id) => elenco.some((j) => j.id === id)));
  }
});

test("jogador que saiu do elenco é trocado; sem escalação salva usa a melhor formação", () => {
  const m = melhorFormacao(elenco);
  const salva = { formacao: m.formacao, xi: m.xi, postura: 3, marcacao: 2, ritmo: 0 };
  const sem = elenco.filter((j) => j.id !== m.xi[5]);
  const v = escalacaoValida(salva, sem);
  assert.equal(new Set(v.xi).size, 11);
  assert.ok(!v.xi.includes(m.xi[5]));
  assert.equal(v.postura, 3);
  assert.equal(escalacaoValida(undefined, elenco).formacao, m.formacao);
});

test("escalar mal (goleiro no ataque, atacante no gol) derruba a força", () => {
  const f = FORMACOES[0];
  const xi = escalarAutomatico(f, elenco);
  const porId = new Map(elenco.map((j) => [j.id, j]));
  const boa = forcaDaEscalacao(f, xi.map((id) => porId.get(id))).geral;
  const ruim = [...xi];
  [ruim[0], ruim[10]] = [ruim[10], ruim[0]]; // troca goleiro com o centroavante
  const pior = forcaDaEscalacao(f, ruim.map((id) => porId.get(id))).geral;
  assert.ok(pior < boa - 4, `${boa} → ${pior}`);
});

test("tática: 'tudo pra frente' faz e sofre mais gols que 'retranca'", () => {
  const gols = (postura: number) => {
    const mod = efeitoTatico({ postura, marcacao: 1, ritmo: 1 });
    let pro = 0;
    let contra = 0;
    for (let s = 0; s < 3000; s++) {
      const [a, b] = simularPlacar(60, 60, s * 7 + 1, mod);
      pro += a;
      contra += b;
    }
    return { pro, contra };
  };
  const ret = gols(0);
  const ata = gols(4);
  console.log(`em 3000 jogos: retranca ${ret.pro}×${ret.contra}, tudo pra frente ${ata.pro}×${ata.contra}`);
  assert.ok(ata.pro > ret.pro * 1.4 && ata.contra > ret.contra * 1.4);
});
