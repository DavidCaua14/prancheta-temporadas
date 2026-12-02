// Mercado completo (Fase 4): contratos, renovação, IA de transferências, promessas.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { aposPartida, fisicoInicial } from "@/lib/tp/fisico";
import { CONFIANCA_INICIAL, paraDia, type Save } from "@/lib/tp/save/formato";
import type { MatchEvent, MatchResult } from "@/lib/tp/sim/engine";
import { ACAO, LIVRE, jogadoresNoAno, type Transferencia } from "@/lib/tp/temporada/elencos";

const D = "public/tp/data/real@2";
const tem = existsSync(`${D}/index.json`);
const br = tem ? JSON.parse(readFileSync(`${D}/br.json`, "utf8")) : null;
const clubes: Clube[] = br ? br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] })) : [];
const jog: Jogador[] = br ? br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9] })) : [];
const mapa = new Map(clubes.map((c) => [c.id, c]));

function save(clube: number, temporada: number, decisoes: Save["decisoes"] = []): Save {
  const historico = Array.from({ length: temporada - 2026 }, (_, k) => ({ ano: 2026 + k, clube, comp: "br-d", pos: 1, fase: 0, marcos: 0, rep: 0 }));
  return { formato: 11, pacote: { id: "real", versao: 2 }, semente: 9, temporada, dia: paraDia(temporada, 8, 1), tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] }, cargos: [{ clube, inicio: 0, fim: 0, titulos: 0 }], resultados: {}, historico, confianca: CONFIANCA_INICIAL, decisoes };
}

test("IA de transferências: clubes compram nas janelas e nunca levam jogador do seu clube", { skip: !tem }, () => {
  const fla = clubes.find((c) => c.nome === "Flamengo")!;
  const tr: Transferencia[] = [];
  const todos = jogadoresNoAno(save(fla.id, 2027), 2026, jog, mapa, tr);
  assert.ok(tr.filter((t) => t.ano === 2026 && t.janela === 1).length > 5, "janela de julho de 2026");
  assert.ok(tr.filter((t) => t.ano === 2027 && t.janela === 0).length > 10, "janela de janeiro de 2027");
  assert.ok(tr.every((t) => t.de !== fla.id && t.para !== fla.id), "seu clube fica de fora");
  assert.ok(todos.filter((j) => j.clube === fla.id).length >= 18, "seu elenco continua inteiro");
});

test("contrato: quem acaba sem renovação sai livre; renovado fica", { skip: !tem }, () => {
  const fla = clubes.find((c) => c.nome === "Flamengo")!;
  const em2027 = jogadoresNoAno(save(fla.id, 2027), 2026, jog, mapa).filter((j) => j.clube === fla.id && j.contratoAte === 2027 && Number(j.nascimento.slice(0, 4)) >= 1996); // novos: ninguém se aposenta
  assert.ok(em2027.length >= 2, "alguém do elenco com contrato até 2027");
  const [a, b] = em2027;
  const s = save(fla.id, 2028, [{ id: b.id, ano: 2027, acao: ACAO.renovar, salario: 100_000, anos: 2 }]);
  const em2028 = new Map(jogadoresNoAno(s, 2026, jog, mapa).map((j) => [j.id, j]));
  assert.equal(em2028.get(a.id)!.clube, LIVRE, "não renovado: livre");
  assert.equal(em2028.get(b.id)!.clube, fla.id, "renovado: continua");
  assert.equal(em2028.get(b.id)!.contratoAte, 2029);
});

test("promessa de titular quebrada depois de 6 jogos no banco: moral cai", () => {
  const ids = Array.from({ length: 20 }, (_, i) => 1000 + i);
  const res = (): MatchResult => ({ version: 1, score: [1, 1], events: [] as MatchEvent[], stats: [{}, {}] as unknown as MatchResult["stats"], ratings: [Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i, 6])), {}], length: 92, secondHalfTick: 47 });
  let f = fisicoInicial(0);
  f = { ...f, jogadores: { 1015: { cond: 100, prom: [0, 0, 0] } } };
  let quebrou: number[] = [];
  for (let k = 0; k < 6; k++) {
    const r = aposPartida(f, { data: 10 + k * 4, comp: "br-d", meu: 0, result: res(), ids, semente: k });
    f = r.fisico;
    quebrou = quebrou.concat(r.resumo.promessas);
  }
  assert.deepEqual(quebrou, [1015]);
  assert.ok(f.jogadores[1015].prom![2] > 0, "dia da quebra guardado");
  assert.ok(f.moral < 60, "moral caiu");
});
