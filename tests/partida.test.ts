// Partida ao vivo: motor do online com os elencos do Temporadas; determinística; mudanças contam; placar vai à tabela.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { CONFIANCA_INICIAL, paraDia, type Save } from "@/lib/tp/save/formato";
import { ctNoClube } from "@/lib/tp/estrutura";
import { jogar, proximaPartida } from "@/lib/tp/sim/partida";
import { estados, simularAte } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as IndicePacote;
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const clubes: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const jog: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));

const save = (clube: string, semente = 3): Save => ({
  formato: 8,
  pacote: { id: "real", versao: 1 },
  semente,
  temporada: 2026,
  dia: paraDia(2026, 1, 10),
  tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
  cargos: [{ clube: clubes.find((c) => c.nome === clube)!.id, inicio: 0, fim: 0, titulos: 0 }],
  resultados: {},
  historico: [],
  confianca: CONFIANCA_INICIAL,
  decisoes: [],
});

test("próxima partida: monta os dois times com 11 titulares e roda o motor", () => {
  const s = save("Flamengo");
  const l = montarLigaDe(s, indice, clubes, jog);
  const p = proximaPartida(s, l)!;
  assert.ok(p);
  assert.equal(p.casa.lineup.xi.length, 11);
  assert.equal(p.fora.lineup.xi.length, 11);
  const r = jogar(p);
  assert.ok(r.events.length > 10);
  assert.ok(r.score[0] >= 0 && r.score[1] >= 0);
});

test("determinística; mudar a tática no intervalo muda o 2º tempo", () => {
  const s = save("Palmeiras");
  const p = proximaPartida(s, montarLigaDe(s, indice, clubes, jog))!;
  const a = jogar(p);
  const b = jogar(p);
  assert.deepEqual(a.score, b.score);
  let mudou = 0;
  for (let k = 0; k < 20; k++) {
    const q = { ...p, semente: p.semente + k };
    const sem = jogar(q);
    const com = jogar(q, [{ minute: 46, team: p.meu, kind: "tactic", posture: 4 }]);
    if (JSON.stringify(sem.events.map((e) => e.text)) !== JSON.stringify(com.events.map((e) => e.text))) mudou++;
  }
  assert.ok(mudou >= 18, `só ${mudou} de 20 jogos mudaram`);
});

test("time forte ganha mais: Flamengo contra o pior elenco da Série A, 200 jogos em casa", () => {
  const s = save("Flamengo");
  const l = montarLigaDe(s, indice, clubes, jog);
  const p = proximaPartida(s, l)!;
  const fraco = [...l.divisoes["br-a"]].sort((a, b) => (l.mundo.ctx.get("br-a")!.forca.get(a) ?? 0) - (l.mundo.ctx.get("br-a")!.forca.get(b) ?? 0))[0];
  const adversario = proximaPartida({ ...s, cargos: [{ clube: fraco, inicio: 0, fim: 0, titulos: 0 }] }, l)!;
  const fla = p.meu === 0 ? p.casa : p.fora;
  const adv = adversario.meu === 0 ? adversario.casa : adversario.fora;
  let v = 0;
  let d = 0;
  for (let k = 0; k < 200; k++) {
    const r = jogar({ ...p, casa: fla, fora: { ...adv, ai: true }, meu: 0, semente: 1000 + k });
    if (r.score[0] > r.score[1]) v++;
    else if (r.score[0] < r.score[1]) d++;
  }
  console.log(`Flamengo × ${adv.clube.nome}: ${v} vitórias, ${200 - v - d} empates, ${d} derrotas`);
  assert.ok(v > d * 2, `${v} × ${d}`);
});

test("placar fixo da partida ao vivo entra na tabela", () => {
  const s = save("Flamengo");
  const l = montarLigaDe(s, indice, clubes, jog);
  const p = proximaPartida(s, l)!;
  const ctx = new Map(l.mundo.ctx);
  ctx.set(p.comp.id, { ...ctx.get(p.comp.id)!, fixos: new Map([[p.jogo.i, [7, 0] as [number, number]]]) });
  const r = simularAte({ ...l.mundo, ctx }, p.jogo.data);
  const e = estados({ ...l.mundo, resultados: r }).find((x) => x.comp.id === p.comp.id)!;
  assert.deepEqual(e.placares[p.jogo.i], [7, 0]);
});

test("físico: lesionado e suspenso ficam fora do time; cansaço entra no motor", () => {
  const s0 = save("Flamengo");
  const l = montarLigaDe(s0, indice, clubes, jog);
  const p0 = proximaPartida(s0, l)!;
  const lado0 = p0.meu === 0 ? p0.casa : p0.fora;
  const [a, b, cansado] = lado0.lineup.xi.map((i) => lado0.squad[i].id);
  const s: Save = { ...s0, fisico: { dia: p0.jogo.data - 1, moral: 60, treino: 1, jogadores: { [a]: { cond: 100, lesaoAte: p0.jogo.data + 10 }, [b]: { cond: 100, susp: { [p0.comp.id]: 1 } }, [cansado]: { cond: 40 } } } };
  const p = proximaPartida(s, l)!;
  const lado = p.meu === 0 ? p.casa : p.fora;
  assert.ok(!lado.squad.some((c) => c.id === a || c.id === b), "lesionado e suspenso fora do elenco do jogo");
  assert.equal(lado.lineup.xi.length, 11);
  const ct = ctNoClube(s, l.clubes, p.jogo.data); // CT do clube: nível 3 = 0
  assert.equal(lado.squad.find((c) => c.id === cansado)?.condicao, Math.round(46 + ct), "condição passada ao motor (40 + 1 dia de treino normal + CT)");
  assert.doesNotThrow(() => jogar(p));
});
