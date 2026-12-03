// Tutorial: começa só em carreira nova, lembra o passo, e os botões de "ir" levam para a página do passo seguinte.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Save } from "@/lib/tp/save/formato";
import { PASSOS, carreiraNova, passoAtual } from "@/lib/tp/tutorial";

const HREF = { sede: "/carreira", escalacao: "/escalacao", partida: "/partida" } as const;

test("tutorial: passos encadeados por página", () => {
  assert.equal(PASSOS[0].pagina, "sede");
  for (let i = 0; i + 1 < PASSOS.length; i++) {
    const a = PASSOS[i];
    const b = PASSOS[i + 1];
    if (a.ir) assert.equal(a.ir.href, HREF[b.pagina], `passo ${i}: o botão leva para a página do próximo passo`);
    else assert.equal(a.pagina, b.pagina, `passo ${i}: sem botão de ir, o próximo fica na mesma página`);
  }
  assert.ok(!PASSOS.at(-1)!.ir);
});

test("tutorial: começa sozinho só em carreira nova; lembra o passo; fim encerra", () => {
  const s = { historico: [], cargos: [{ clube: 1, inicio: 0, fim: 0, titulos: 0 }], fisico: undefined, partida: undefined } as unknown as Save;
  assert.equal(carreiraNova(s), true);
  assert.equal(carreiraNova({ ...s, fisico: { dia: 0, moral: 60, treino: 1, jogadores: {}, partidas: 1 } }), false);
  assert.equal(carreiraNova({ ...s, historico: [{ ano: 2026, clube: 1, comp: "br-d", pos: 1, fase: 0, marcos: 0, rep: 10 }] }), false);
  assert.equal(passoAtual(null, true), 0);
  assert.equal(passoAtual(null, false), null, "save antigo: não começa sozinho");
  assert.equal(passoAtual("4", false), 4, "pedido pelo botão Rever: vale mesmo em carreira velha");
  assert.equal(passoAtual("fim", true), null);
  assert.equal(passoAtual("999", true), null);
});
