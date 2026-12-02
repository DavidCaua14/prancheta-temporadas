// Tática estendida: instruções (passe, linha, jogo), capitão e batedores, táticas A/B/C no save e relatório do adversário.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { relatorioAdversario } from "@/lib/tp/relatorio";
import { desempacotar, empacotar } from "@/lib/tp/save/codec";
import { CONFIANCA_INICIAL, FORMATO, cargoAtual, paraDia, type Save } from "@/lib/tp/save/formato";
import { simulate } from "@/lib/tp/sim/engine";
import { jogar, proximaPartida } from "@/lib/tp/sim/partida";
import { INSTRUCOES, efeitoTatico, escalacaoValida, instrucaoAtual, lideres, melhorFormacao, type Escalacao } from "@/lib/tp/tatica";
import { estados, proximoJogo } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as IndicePacote;
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const clubes: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const jog: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));
const flamengo = clubes.find((c) => c.nome === "Flamengo")!.id;
const elenco = jog.filter((j) => j.clube === flamengo);
const porId = new Map(elenco.map((j) => [j.id, j]));

const save = (extra: Partial<Save> = {}): Save => ({
  formato: FORMATO,
  pacote: { id: "real", versao: 1 },
  semente: 3,
  temporada: 2026,
  dia: paraDia(2026, 1, 10),
  tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
  cargos: [{ clube: flamengo, inicio: 0, fim: 0, titulos: 0 }],
  resultados: {},
  historico: [],
  confianca: CONFIANCA_INICIAL,
  decisoes: [],
  ...extra,
});

test("save: instruções, capitão, batedores e táticas A/B/C vão e voltam", async () => {
  const m = melhorFormacao(elenco);
  const a: Escalacao = { formacao: m.formacao, xi: m.xi, postura: 3, marcacao: 2, ritmo: 2, passe: 0, linha: 2, amplitude: 2, capitao: m.xi[3], penalti: m.xi[10], falta: m.xi[8], escanteio: m.xi[7] };
  const b: Escalacao = { formacao: m.formacao, xi: m.xi, postura: 1, marcacao: 1, ritmo: 1, linha: 0 };
  const s = save({ escalacao: a, taticas: { ativa: 0, planos: [a, null, b] } });
  const v = await desempacotar((await empacotar(s)).arquivo);
  assert.deepEqual(v.escalacao, a);
  assert.deepEqual(v.taticas, s.taticas);
});

test("capitão e batedores: escolhido vale se está no XI; quem sai volta para o automático", () => {
  const m = melhorFormacao(elenco);
  const e: Escalacao = { formacao: m.formacao, xi: m.xi, postura: 2, marcacao: 1, ritmo: 1 };
  const auto = lideres(e, porId, 2026);
  assert.ok(m.xi.includes(auto.capitao) && m.xi.includes(auto.penalti) && m.xi.includes(auto.falta) && m.xi.includes(auto.escanteio));
  for (const k of ["penalti", "falta", "escanteio"] as const) assert.notEqual(porId.get(auto[k])!.posicao, "GOL");
  const outro = m.xi.find((id) => id !== auto.penalti && porId.get(id)!.posicao !== "GOL")!;
  assert.equal(lideres({ ...e, penalti: outro }, porId, 2026).penalti, outro);
  // o batedor escolhido sai do elenco: escalação válida descarta a escolha
  const sem = elenco.filter((j) => j.id !== outro);
  const v = escalacaoValida({ ...e, penalti: outro, capitao: outro }, sem);
  assert.equal(v.penalti, undefined);
  assert.equal(v.capitao, undefined);
});

test("instruções prontas e efeito na simulação: tudo normal não muda nada", () => {
  const base = { postura: 2, marcacao: 1, ritmo: 1 };
  assert.deepEqual(efeitoTatico(base), { ataque: 1, exposicao: 1 });
  assert.deepEqual(efeitoTatico({ ...base, passe: 1, linha: 1, amplitude: 1 }), { ataque: 1, exposicao: 1 });
  const recuada = efeitoTatico({ ...base, linha: 0 });
  assert.ok(recuada.exposicao < 1 && recuada.ataque < 1, "linha recuada: sofre menos e ataca menos");
  const e: Escalacao = { formacao: 0, xi: [], ...base };
  for (const [i, x] of INSTRUCOES.entries()) assert.equal(instrucaoAtual({ ...e, ...x.campos }), i);
  assert.equal(instrucaoAtual({ ...e, linha: 2, passe: 0 }), null, "mistura = personalizada");
});

test("partida ao vivo usa instruções, capitão e batedores escolhidos", () => {
  const m = melhorFormacao(elenco);
  const cap = m.xi[4];
  const s = save({ escalacao: { formacao: m.formacao, xi: m.xi, postura: 1, marcacao: 2, ritmo: 0, passe: 2, linha: 0, amplitude: 2, capitao: cap, falta: m.xi[9] } });
  const l = montarLigaDe(s, indice, clubes, jog);
  const p = proximaPartida(s, l)!;
  const eu = p.meu === 0 ? p.casa : p.fora;
  const card = (i: number) => eu.squad[i].id;
  assert.equal(eu.lineup.passing, 2);
  assert.equal(eu.lineup.line, 0);
  assert.equal(eu.lineup.width, 2);
  assert.equal(eu.lineup.marking, 2);
  assert.equal(card(eu.lineup.captain), cap);
  assert.equal(card(eu.lineup.freeKick!), m.xi[9]);
  assert.ok(jogar(p).events.length > 10);
});

test("bola parada: batedor de falta gera gols de falta sem inflar o placar", () => {
  const s = save();
  const l = montarLigaDe(s, indice, clubes, jog);
  const p = proximaPartida(s, l)!;
  const sem = (x: typeof p.casa) => ({ ...x.lineup, freeKick: undefined, corners: undefined });
  let com = 0;
  let semGols = 0;
  const N = 300;
  for (let seed = 1; seed <= N; seed++) {
    const a = simulate({ seed, home: { name: "A", short: "A", squad: p.casa.squad, lineup: p.casa.lineup }, away: { name: "B", short: "B", squad: p.fora.squad, lineup: p.fora.lineup } });
    const b = simulate({ seed, home: { name: "A", short: "A", squad: p.casa.squad, lineup: sem(p.casa) }, away: { name: "B", short: "B", squad: p.fora.squad, lineup: sem(p.fora) } });
    com += a.score[0] + a.score[1];
    semGols += b.score[0] + b.score[1];
  }
  const dif = (com - semGols) / N;
  console.log(`gols/jogo com bola parada: ${(com / N).toFixed(2)} · sem: ${(semGols / N).toFixed(2)}`);
  assert.ok(dif > 0 && dif < 0.35, `diferença de gols por jogo: ${dif.toFixed(2)}`);
});

test("relatório do adversário: formação provável da IA, perigosos e dicas", () => {
  const s = save();
  const l = montarLigaDe(s, indice, clubes, jog);
  const es = estados({ ...l.mundo, resultados: s.resultados });
  const meu = cargoAtual(s)!.clube;
  const prox = proximoJogo(es, meu)!;
  const r = relatorioAdversario(s, l, es, meu, prox, l.escalacao!)!;
  const rival = prox.jogo.casa === meu ? prox.jogo.fora : prox.jogo.casa;
  assert.equal(r.clube.id, rival);
  assert.equal(r.formacao.id, melhorFormacao(l.elencos.get(rival)!).formacao, "mesma formação que a IA usa no jogo");
  assert.equal(r.perigosos.length, 3);
  assert.ok(r.dicas.length >= 1 && r.dicas.length <= 3);
  assert.equal(r.forma.length, 0, "primeiro jogo: sem histórico");
});
