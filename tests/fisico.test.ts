import { strict as assert } from "node:assert";
import { test } from "node:test";
import { aposPartida, desfalque, fisicoInicial, formaDoTime, recuperar } from "@/lib/tp/fisico";
import type { MatchEvent, MatchResult } from "@/lib/tp/sim/engine";

/** Resultado de mentira: titulares 0–10 (cartas) do time 0; eventos dados. */
function resultado(eventos: Partial<MatchEvent>[], placar: [number, number] = [1, 0]): MatchResult {
  const ratings: Record<number, number> = {};
  for (let i = 0; i < 11; i++) ratings[i] = 6;
  for (const e of eventos) if (e.type === "sub" && e.player !== undefined) ratings[e.player] = 6;
  return {
    version: 1,
    score: placar,
    events: eventos.map((e) => ({ minute: e.tick ?? 1, tick: e.tick ?? 1, text: "", score: [0, 0], ...e }) as MatchEvent),
    stats: [{}, {}] as unknown as MatchResult["stats"],
    ratings: [ratings, {}],
    length: 92,
    secondHalfTick: 47,
  };
}
const ids = Array.from({ length: 20 }, (_, i) => 1000 + i);

test("condição: cai com os minutos jogados e volta dia a dia", () => {
  const { fisico } = aposPartida(undefined, { data: 100, comp: "br-d", meu: 0, result: resultado([{ type: "sub", team: 0, player: 12, other: 3, tick: 60 }]), ids, semente: 1 });
  assert.ok(fisico.jogadores[1000].cond < 80, "titular que jogou tudo cansou");
  assert.ok(fisico.jogadores[1003].cond > fisico.jogadores[1000].cond, "quem saiu aos 60 cansou menos");
  assert.ok(fisico.jogadores[1012].cond < 100 && fisico.jogadores[1012].cond > fisico.jogadores[1003].cond, "quem entrou cansou pouco");
  assert.equal(fisico.jogadores[1015], undefined, "reserva que não jogou fica inteiro");
  assert.equal(recuperar(fisico, 104).jogadores[1000]?.cond ?? 100, Math.min(100, fisico.jogadores[1000].cond + 24), "4 dias de treino normal: +24");
  assert.ok(formaDoTime(fisico) > formaDoTime(fisicoInicial(0)), "vitória levanta a moral");
});

test("cartões: 3º amarelo e vermelho suspendem no próximo jogo da mesma competição", () => {
  let f = fisicoInicial(0);
  for (let k = 0; k < 2; k++) f = aposPartida(f, { data: 10 + k * 7, comp: "br-d", meu: 0, result: resultado([{ type: "yellow", team: 0, player: 5, tick: 30 }]), ids, semente: k }).fisico;
  assert.equal(desfalque(f, 1005, 30, "br-d"), null, "2 amarelos ainda joga");
  const r = aposPartida(f, { data: 30, comp: "br-d", meu: 0, result: resultado([{ type: "yellow", team: 0, player: 5, tick: 30 }, { type: "red", team: 0, player: 7, tick: 50 }]), ids, semente: 9 });
  f = r.fisico;
  assert.deepEqual(r.resumo.suspensos.map((x) => x.id).sort(), [1005, 1007]);
  assert.equal(desfalque(f, 1005, 35, "br-d")?.motivo, "suspenso");
  assert.equal(desfalque(f, 1005, 35, "est-sp"), null, "suspensão vale só na competição");
  // cumpre no jogo seguinte da Série D
  f = aposPartida(f, { data: 37, comp: "br-d", meu: 0, result: resultado([]), ids, semente: 3 }).fisico;
  assert.equal(desfalque(f, 1005, 40, "br-d"), null, "suspensão cumprida");
  // 2º amarelo no mesmo jogo: só o vermelho conta
  const g = aposPartida(fisicoInicial(0), { data: 5, comp: "cdb", meu: 0, result: resultado([{ type: "yellow", team: 0, player: 2, tick: 20 }, { type: "red", team: 0, player: 2, tick: 70 }]), ids, semente: 4 }).fisico;
  assert.equal(g.jogadores[1002].amarelos, undefined);
  assert.equal(g.jogadores[1002].susp?.cdb, 1);
});

test("lesão: fica de fora alguns dias e volta", () => {
  const r = aposPartida(undefined, { data: 50, comp: "br-d", meu: 0, result: resultado([{ type: "injury", team: 0, player: 4, tick: 20 }]), ids, semente: 7 });
  const dias = r.resumo.lesoes[0].dias;
  assert.ok(dias >= 4 && dias <= 31);
  assert.equal(desfalque(r.fisico, 1004, 51)?.motivo, "lesao");
  assert.equal(desfalque(recuperar(r.fisico, 50 + dias), 1004, 50 + dias), null, "recuperado");
});
