// Virada de temporada: 10 temporadas seguidas sem erro, tamanhos das séries estáveis,
// reputação e demissão coerentes, save dentro da meta (spec: ≤ 20 KB depois de 10 temporadas).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { empacotar } from "@/lib/tp/save/codec";
import { CONFIANCA_INICIAL, cargoAtual, paraDia, type Save } from "@/lib/tp/save/formato";
import { estados, simularAte, temporadaAcabou } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";
import { aplicarVirada, balanco } from "@/lib/tp/temporada/virada";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as IndicePacote;
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const clubes: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const jogadores: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));

function novoSave(semente: number, clube: number): Save {
  return {
    formato: 8,
    pacote: { id: "real", versao: 1 },
    semente,
    temporada: indice.season,
    dia: paraDia(indice.season, 1, 10),
    tecnico: { nome: "Teste", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
    cargos: [{ clube, inicio: paraDia(indice.season, 1, 10), fim: 0, titulos: 0 }],
    resultados: {},
    historico: [],
    confianca: CONFIANCA_INICIAL,
    decisoes: [],
  };
}

/** Joga uma temporada inteira e vira; aceita a melhor proposta (ou a primeira, se demitido). */
function jogarTemporada(save: Save): { save: Save; demitido: boolean } {
  const liga = montarLigaDe(save, indice, clubes, jogadores);
  liga.mundo.resultados = simularAte(liga.mundo, paraDia(save.temporada, 12, 31));
  const salvo = { ...save, resultados: liga.mundo.resultados, dia: paraDia(save.temporada, 12, 31) };
  const es = estados(liga.mundo);
  assert.ok(temporadaAcabou(es), `temporada ${save.temporada} não terminou`);
  const b = balanco(salvo, liga, es)!;
  const escolha = b.demitido ? b.propostas[0] : (b.propostas[0] ?? null);
  return { save: aplicarVirada(salvo, liga, es, b, escolha), demitido: b.demitido };
}

test("10 temporadas seguidas: séries com tamanho estável e save até 20 KB", async () => {
  let s = novoSave(2024, 101); // ABC
  const tamanhos: string[] = [];
  for (let k = 0; k < 10; k++) {
    s = jogarTemporada(s).save;
    const d = s.divisoes!;
    tamanhos.push(["br-a", "br-b", "br-c", "br-d"].map((id) => d[id].length).join("/"));
    const todos = Object.values(d).flat();
    assert.equal(new Set(todos).size, todos.length, "clube em duas séries");
    assert.equal(todos.length, 156, "clube sumiu ou apareceu");
  }
  console.log(`tamanhos A/B/C/D por ano: ${tamanhos.join(" · ")}`);
  assert.equal(tamanhos[0], "20/20/24/92"); // 2027: regra real de 2026 (C rebaixa 2, D sobe 6)
  assert.ok(tamanhos.slice(1).every((t) => t === "20/20/24/92"), "tamanhos mudaram depois de 2027");
  assert.equal(s.temporada, indice.season + 10);
  assert.equal(s.historico.length, 10);
  const { bytes } = await empacotar(s);
  console.log(`save depois de 10 temporadas: ${(bytes / 1024).toFixed(1)} KB · reputação ${s.tecnico.reputacao} · cargos ${s.cargos.length}`);
  assert.ok(bytes <= 20 * 1024);
});

test("carreira anda: em várias carreiras, alguém sobe de reputação e alguém é demitido", () => {
  let maxRep = 0;
  let demissoes = 0;
  for (let semente = 1; semente <= 12; semente++) {
    let s = novoSave(semente * 101, clubes.filter((c) => c.competicao === "br-d")[semente * 7]!.id);
    for (let k = 0; k < 5; k++) {
      const r = jogarTemporada(s);
      s = r.save;
      if (r.demitido) demissoes++;
      assert.ok(cargoAtual(s), "técnico ficou sem clube");
    }
    maxRep = Math.max(maxRep, s.tecnico.reputacao);
  }
  console.log(`maior reputação depois de 5 anos: ${maxRep} · demissões em 60 temporadas: ${demissoes}`);
  assert.ok(maxRep >= 15);
  assert.ok(demissoes >= 1);
});
