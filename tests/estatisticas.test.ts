// Estatísticas: partida ao vivo soma gols/assistências/notas; artilharia bate com os placares; arquivo na virada; recordes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { artilharia, estatDe, fecharAnoEstat, historicoDoJogador, notaMedia, recordes, somarPartida } from "@/lib/tp/estatisticas";
import { desempacotar, empacotar } from "@/lib/tp/save/codec";
import { CONFIANCA_INICIAL, FORMATO, cargoAtual, paraDia, type Save } from "@/lib/tp/save/formato";
import { jogar, proximaPartida } from "@/lib/tp/sim/partida";
import { estados, simularAte } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as IndicePacote;
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const clubes: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const jog: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));
const flamengo = clubes.find((c) => c.nome === "Flamengo")!.id;

const save = (extra: Partial<Save> = {}): Save => ({
  formato: FORMATO,
  pacote: { id: "real", versao: 1 },
  semente: 11,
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

test("save: estatísticas da temporada e das fechadas vão e voltam", async () => {
  const s = save({
    estat: { ano: 2026, vivos: { "br-a": [3, 17], "est-rj": [0] }, gols: { "br-a": { 100: [2, 1], 250: [0, 1] }, "est-rj": { 100: [1, 0] } }, meus: { 100: { c: flamengo, j: 3, g: 3, a: 1, n: 214 }, 101: { c: flamengo, j: 1, g: 0, a: 0, n: 60 } } },
    estatAnos: [{ ano: 2025, meus: { 100: { c: 5, j: 30, g: 12, a: 4, n: 2100 } }, goleada: { gp: 5, gc: 0, adv: 77, comp: "br-d" } }, { ano: 2024, meus: {} }],
  });
  const v = await desempacotar((await empacotar(s)).arquivo);
  assert.deepEqual(v.estat, s.estat);
  assert.deepEqual(v.estatAnos, s.estatAnos);
});

test("partida ao vivo: gols, assistências, jogos e notas do seu time", () => {
  const s = save();
  const l = montarLigaDe(s, indice, clubes, jog);
  const p = proximaPartida(s, l)!;
  const r = jogar(p);
  const e = somarPartida(s, p.comp.id, p.jogo.i, r, p.meu, [p.casa.squad.map((x) => x.id), p.fora.squad.map((x) => x.id)], flamengo);
  const meus = Object.values(e.meus);
  assert.equal(meus.reduce((t, x) => t + x.g, 0), r.score[p.meu], "gols do seu time");
  assert.equal(meus.reduce((t, x) => t + x.j, 0), Object.keys(r.ratings[p.meu]).length, "jogou = recebeu nota");
  for (const x of meus) if (x.j) assert.ok(notaMedia(x) >= 3 && notaMedia(x) <= 10);
  const noJogo = Object.values(e.gols[p.comp.id] ?? {}).reduce((t, [g]) => t + g, 0);
  assert.equal(noJogo, r.score[0] + r.score[1], "gols dos dois times na competição");
  assert.deepEqual(e.vivos[p.comp.id], [p.jogo.i]);
  // a mesma partida duas vezes não duplica o jogo ao vivo
  assert.deepEqual(somarPartida({ ...s, estat: e }, p.comp.id, p.jogo.i, r, p.meu, [[], []], flamengo).vivos[p.comp.id], [p.jogo.i]);
  // estatística de outra temporada não vale
  assert.deepEqual(estatDe({ ...s, temporada: 2027, estat: e }).meus, {});
});

test("artilharia: soma dos gols = soma dos placares; sempre igual; atacantes na frente", () => {
  const s = save();
  const l = montarLigaDe(s, indice, clubes, jog);
  l.mundo.resultados = simularAte(l.mundo, paraDia(2026, 12, 31));
  const es = estados(l.mundo);
  const e = es.find((x) => x.comp.id === l.divisaoDe.get(flamengo))!;
  const total = e.jogos.reduce((t, g) => t + (e.placares[g.i] ? e.placares[g.i]![0] + e.placares[g.i]![1] : 0), 0);
  const art = artilharia({ ...s, resultados: l.mundo.resultados }, l, e);
  assert.equal(art.reduce((t, a) => t + a.g, 0), total);
  assert.deepEqual(artilharia({ ...s, resultados: l.mundo.resultados }, l, e), art, "determinístico");
  const pos = new Map(jog.map((j) => [j.id, j.posicao]));
  const top = art.slice(0, 10).map((a) => pos.get(a.id));
  assert.ok(top.filter((x) => x === "ATA" || x === "PD" || x === "PE" || x === "MEI").length >= 7, top.join(","));
  assert.ok(art[0].g >= 10, `artilheiro com ${art[0].g}`);

  // jogo ao vivo: os gols guardados substituem o sorteio daquele jogo
  const jg = e.jogos.find((g) => e.placares[g.i] && e.placares[g.i]![0] + e.placares[g.i]![1] > 0)!;
  const [a, b] = e.placares[jg.i]!;
  const autor = jog.find((j) => j.clube === jg.casa)!.id;
  const outro = jog.find((j) => j.clube === jg.fora)!.id;
  const gols: Record<number, [number, number]> = {};
  if (a) gols[autor] = [a, 0];
  if (b) gols[outro] = [b, 0];
  const comVivo = artilharia({ ...s, resultados: l.mundo.resultados, estat: { ano: 2026, vivos: { [e.comp.id]: [jg.i] }, gols: { [e.comp.id]: gols }, meus: {} } }, l, e);
  assert.equal(comVivo.reduce((t, x) => t + x.g, 0), total);
  if (a) assert.ok((comVivo.find((x) => x.id === autor)?.g ?? 0) >= a);
});

test("virada: arquivo da temporada com quem jogou e a maior goleada; recordes e histórico do jogador", () => {
  const s = save({ estat: { ano: 2026, vivos: {}, gols: {}, meus: { 1: { c: flamengo, j: 20, g: 15, a: 3, n: 1420 }, 2: { c: flamengo, j: 12, g: 2, a: 9, n: 900 }, 3: { c: flamengo, j: 0, g: 0, a: 0, n: 0 } } } });
  const l = montarLigaDe(s, indice, clubes, jog);
  l.mundo.resultados = simularAte(l.mundo, paraDia(2026, 12, 31));
  const es = estados(l.mundo);
  const anos = fecharAnoEstat(s, es);
  assert.equal(anos.length, 1);
  assert.deepEqual(Object.keys(anos[0].meus).sort(), ["1", "2"]);
  const gol = anos[0].goleada;
  if (gol) assert.ok(gol.gp > gol.gc);
  // temporada seguinte: os recordes juntam as duas
  const s2: Save = { ...save({ temporada: 2027, estatAnos: anos }), estat: { ano: 2027, vivos: {}, gols: {}, meus: { 1: { c: flamengo, j: 5, g: 4, a: 0, n: 350 } } } };
  const rec = recordes(s2, cargoAtual(s2)!.clube, [], (id) => `J${id}`, (id) => `C${id}`, (c) => c);
  const por = new Map(rec.map((r) => [r.titulo, r]));
  assert.equal(por.get("Artilheiro de uma temporada")?.valor, "15 gols");
  assert.equal(por.get("Maior artilheiro com você")?.valor, "19 gols");
  assert.equal(por.get("Garçom")?.quem, "J2");
  assert.equal(por.get("Melhor nota numa temporada")?.quem, "J2", "7,5 de média com 12 jogos");
  const h = historicoDoJogador(s2, 1);
  assert.deepEqual(h.map((x) => [x.ano, x.g]), [[2027, 4], [2026, 15]]);
});
