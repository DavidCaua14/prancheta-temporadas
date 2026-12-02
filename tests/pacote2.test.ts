// Pacote real@2: estaduais, Copa do Brasil, Libertadores e Sul-Americana junto com as séries.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { CONFIANCA_INICIAL, paraDia, type Save } from "@/lib/tp/save/formato";
import { estados, simularAte, temporadaAcabou } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";
import { aplicarVirada, balanco } from "@/lib/tp/temporada/virada";

const DIR = "public/tp/data/real@2";
const tem = existsSync(`${DIR}/index.json`);
const indice = tem ? (JSON.parse(readFileSync(`${DIR}/index.json`, "utf8")) as IndicePacote) : null;
const br = tem ? JSON.parse(readFileSync(`${DIR}/br.json`, "utf8")) : null;
const clubes: Clube[] = br ? br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] })) : [];
const jogadores: Jogador[] = br ? br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) })) : [];

function novoSave(clube: number): Save {
  return {
    formato: 9,
    pacote: { id: "real", versao: 2 },
    semente: 11,
    temporada: indice!.season,
    dia: paraDia(indice!.season, 1, 10),
    tecnico: { nome: "Teste", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
    cargos: [{ clube, inicio: paraDia(indice!.season, 1, 10), fim: 0, titulos: 0 }],
    resultados: {},
    historico: [],
    confianca: CONFIANCA_INICIAL,
    decisoes: [],
  };
}

test("real@2: duas temporadas com todas as competições, sem clube jogando duas vezes no dia", { skip: !tem }, () => {
  const flamengo = clubes.find((c) => c.nome === "Flamengo")!;
  let save = novoSave(flamengo.id);
  for (let t = 0; t < 2; t++) {
    const liga = montarLigaDe(save, indice!, clubes, jogadores);
    const resultados = simularAte({ ...liga.mundo, resultados: {} }, paraDia(save.temporada, 12, 31));
    save = { ...save, resultados, dia: paraDia(save.temporada, 12, 31) };
    const es = estados({ ...liga.mundo, resultados });
    for (const e of es) assert.ok(e.fim && e.campeao, `${save.temporada} ${e.comp.id}: terminou com campeão`);
    assert.ok(temporadaAcabou(es));
    // ninguém joga duas vezes no mesmo dia (em todas as competições juntas)
    const dia = new Map<string, string>();
    for (const e of es)
      for (const g of e.jogos)
        for (const c of [g.casa, g.fora]) {
          const k = `${c}@${g.data}`;
          assert.ok(!dia.has(k), `${save.temporada}: clube ${clubes.find((x) => x.id === c)?.nome} joga ${dia.get(k)} e ${e.comp.id} no mesmo dia`);
          dia.set(k, e.comp.id);
        }
    const lib = es.find((e) => e.comp.id === "lib")!;
    const sula = es.find((e) => e.comp.id === "sula")!;
    const cdb = es.find((e) => e.comp.id === "cdb")!;
    assert.equal(lib.participantes.length, 47);
    assert.equal(cdb.participantes.length, 126);
    assert.equal(sula.tabelas.filter((x) => /Grupo/.test(x.nome)).reduce((n, x) => n + x.linhas.length, 0), 32, "Sul-Americana: 32 nos grupos");
    const b = balanco(save, liga, es)!;
    save = aplicarVirada(save, liga, es, b, b.demitido ? b.propostas[0] : null);
    assert.ok(save.vagas?.["lib:3"]?.length === 6, "vagas da Libertadores para o ano seguinte");
  }
});
