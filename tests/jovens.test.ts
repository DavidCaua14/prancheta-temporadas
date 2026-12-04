// Base e jovens: evolução pelos jogos e pelo treino, investimento na base, aposentadoria, save.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { chanceAposentar, empurraoPorJogos, fecharAnoDaBase, type BaseSave } from "@/lib/tp/base";
import { desempacotar, empacotar } from "@/lib/tp/save/codec";
import { CONFIANCA_INICIAL, FORMATO, paraDia, type Save } from "@/lib/tp/save/formato";
import { jogadoresNoAno } from "@/lib/tp/temporada/elencos";

const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const lista: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const clubes = new Map(lista.map((c) => [c.id, c]));
const pacote: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9] }));
const ANO = 2026;
const ABC = 101;

function save(temporada: number, base?: BaseSave): Save {
  return {
    formato: FORMATO,
    pacote: { id: "real", versao: 1 },
    semente: 321,
    temporada,
    dia: paraDia(temporada, 1, 10),
    tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
    cargos: [{ clube: ABC, inicio: paraDia(ANO, 1, 10), fim: 0, titulos: 0 }],
    resultados: {},
    historico: Array.from({ length: temporada - ANO }, (_, k) => ({ ano: ANO + k, clube: ABC, comp: "br-d", pos: 1, fase: 0, marcos: 8, rep: 5 })),
    confianca: CONFIANCA_INICIAL,
    decisoes: [],
    ...(base ? { base } : {}),
  };
}

test("empurrão pelos jogos: jovem titular cresce mais que jovem no banco; treino forte desgasta veterano", () => {
  const h = (jogos: number, treino = 1) => ({ ano: ANO, invest: 1, treino, partidas: 30, jogos: { 7: jogos } });
  assert.ok(empurraoPorJogos(h(28), 7, 20)! > 1);
  assert.ok(empurraoPorJogos(h(0), 7, 20)! < 0);
  assert.ok(empurraoPorJogos(h(28, 2), 7, 20)! > empurraoPorJogos(h(28), 7, 20)!);
  assert.ok(empurraoPorJogos(h(10, 2), 7, 33)! < empurraoPorJogos(h(10, 0), 7, 33)!);
  assert.equal(empurraoPorJogos(undefined, 7, 20), null, "sem registro: evolução normal");
});

test("evolução: o mesmo jovem do seu clube cresce mais jogando do que encostado", () => {
  const jovens = pacote.filter((j) => j.clube === ABC && Number(j.nascimento.slice(0, 4)) >= ANO - 21 && j.potencial >= j.geral + 6);
  const alvo = jovens[0] ?? jogadoresNoAno(save(ANO), ANO, pacote, clubes).find((j) => j.clube === ABC && j.base)!;
  const com = (n: number): BaseSave => ({ invest: 1, anos: [{ ano: ANO, invest: 1, treino: 1, partidas: 30, jogos: { [alvo.id]: n } }] });
  const nota = (b: BaseSave) => jogadoresNoAno(save(ANO + 1, b), ANO, pacote, clubes).find((j) => j.id === alvo.id)!.geral;
  assert.ok(nota(com(30)) > nota(com(0)), `${alvo.nome}: ${nota(com(30))} jogando × ${nota(com(0))} no banco`);
});

test("investimento na base: alto traz mais jovens e com mais potencial que baixo", () => {
  const turma = (invest: number) => jogadoresNoAno(save(ANO + 1, { invest, anos: [{ ano: ANO, invest, treino: 1, partidas: 0, jogos: {} }] }), ANO, pacote, clubes).filter((j) => j.base && j.clube === ABC && j.id >= 2_000_000 + (ANO + 1 - 2000) * 100_000);
  const baixo = turma(0);
  const alto = turma(2);
  assert.equal(baixo.length, 3);
  assert.equal(alto.length, 5);
  const media = (l: Jogador[]) => l.reduce((t, j) => t + j.potencial, 0) / l.length;
  assert.ok(media(alto) > media(baixo) + 6);
});

test("aposentadoria: nunca antes dos 34, sempre depois dos 40", () => {
  assert.equal(chanceAposentar(33, 60), 0);
  assert.ok(chanceAposentar(35, 60) > 0 && chanceAposentar(35, 60) < 1);
  assert.ok(chanceAposentar(37, 45) > chanceAposentar(37, 80));
  assert.equal(chanceAposentar(41, 90), 1);
});

test("save: base e entradas do banco vão e voltam; a virada guarda os jogos da temporada", async () => {
  const s: Save = {
    ...save(ANO + 1, { invest: 2, anos: [{ ano: ANO, invest: 0, treino: 2, partidas: 31, jogos: { 5: 20, 900123: 3 } }] }),
    fisico: { dia: 9500, moral: 60, treino: 2, partidas: 4, jogadores: { 11: { cond: 90, tit: 3, ent: 1 }, 12: { cond: 100, ent: 2 } } },
  };
  const v = await desempacotar((await empacotar(s)).arquivo);
  assert.deepEqual(v.base, s.base);
  assert.deepEqual(v.fisico, s.fisico);
  const fechado = fecharAnoDaBase(s);
  assert.deepEqual(fechado.anos.at(-1), { ano: ANO + 1, invest: 2, treino: 2, media: 20, partidas: 4, jogos: { 11: 4, 12: 2 } });
});

test("treino: a evolução usa a média do ano, não o treino marcado na véspera da virada", async () => {
  const { recuperar, treinoMedio } = await import("@/lib/tp/fisico");
  // 300 dias no leve, depois troca para forte e passam 10 dias
  let f = recuperar({ dia: 0, moral: 60, treino: 0, jogadores: {} }, 300);
  f = recuperar({ ...f, treino: 2 }, 310);
  assert.equal(treinoMedio(f), Math.round((10 * 2 * 10) / 310));
  const s: Save = { ...save(ANO), fisico: { ...f, partidas: 20 } };
  const ano = fecharAnoDaBase(s).anos.at(-1)!;
  assert.equal(ano.treino, 2);
  const leve = empurraoPorJogos({ ...ano, media: 0 }, 1, 20)!;
  assert.ok(Math.abs(empurraoPorJogos(ano, 1, 20)! - leve) < 0.1, "trocar para forte no fim quase não muda nada");
  const v = await desempacotar((await empacotar({ ...s, base: { invest: 1, anos: [ano, { ...ano, ano: ANO - 1, media: 0 }] } })).arquivo);
  assert.deepEqual(v.fisico, s.fisico);
  assert.deepEqual(v.base?.anos, [ano, { ...ano, ano: ANO - 1, media: 0 }]);
});
