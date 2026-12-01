// Venda: propostas só com janela aberta, "à venda" acelera, venda move o jogador e devolve dinheiro, recusa some.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { CONFIANCA_INICIAL, paraDia, type Save } from "@/lib/tp/save/formato";
import { ACAO } from "@/lib/tp/temporada/elencos";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";
import { propostasRecebidas } from "@/lib/tp/vendas";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as IndicePacote;
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const clubes: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const jog: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));
const MEU = clubes.find((c) => c.nome === "Goiás")!;

const save = (dia: number, decisoes: Save["decisoes"] = []): Save => ({
  formato: 8,
  pacote: { id: "real", versao: 1 },
  semente: 4,
  temporada: 2026,
  dia,
  tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 30, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
  cargos: [{ clube: MEU.id, inicio: 0, fim: 0, titulos: 0 }],
  resultados: {},
  historico: [],
  confianca: CONFIANCA_INICIAL,
  decisoes,
});

/** Total de propostas diferentes ao longo das semanas da janela de janeiro a março. */
function contar(decisoes: Save["decisoes"]): number {
  const chaves = new Set<string>();
  for (let d = paraDia(2026, 1, 10); d <= paraDia(2026, 3, 31); d += 7) {
    const s = save(d, decisoes);
    for (const p of propostasRecebidas(s, montarLigaDe(s, indice, clubes, jog))) chaves.add(p.chave);
  }
  return chaves.size;
}

test("sem janela, sem propostas", () => {
  const s = save(paraDia(2026, 5, 15), jog.filter((j) => j.clube === MEU.id).map((j) => ({ id: j.id, ano: 2026, acao: ACAO.listar })));
  assert.equal(propostasRecebidas(s, montarLigaDe(s, indice, clubes, jog)).length, 0);
});

test("pôr à venda faz chover propostas", () => {
  const elenco = jog.filter((j) => j.clube === MEU.id);
  const normal = contar([]);
  const listado = contar(elenco.slice(0, 8).map((j) => ({ id: j.id, ano: 2026, acao: ACAO.listar })));
  console.log(`propostas na janela: normal ${normal}, com 8 à venda ${listado}`);
  assert.ok(listado > normal);
});

test("vender: jogador vai para o comprador, dinheiro volta à verba; recusar: proposta some", () => {
  const elenco = jog.filter((j) => j.clube === MEU.id);
  const listar = elenco.map((j) => ({ id: j.id, ano: 2026, acao: ACAO.listar }));
  let dia = paraDia(2026, 1, 10);
  let s = save(dia, listar);
  let ps = propostasRecebidas(s, montarLigaDe(s, indice, clubes, jog));
  while (ps.length < 2 && dia < paraDia(2026, 3, 31)) {
    dia += 7;
    s = save(dia, listar);
    ps = propostasRecebidas(s, montarLigaDe(s, indice, clubes, jog));
  }
  assert.ok(ps.length >= 2, "nenhuma proposta");
  const [p, q] = ps;
  const antes = montarLigaDe(s, indice, clubes, jog);
  const s2 = save(dia, [...listar, { id: p.jogador.id, ano: 2026, acao: ACAO.vender, valor: p.valor, clube: p.comprador.id }, { id: q.jogador.id, ano: 2026, acao: ACAO.recusarProposta, clube: q.comprador.id }]);
  const depois = montarLigaDe(s2, indice, clubes, jog);
  assert.ok(depois.elencos.get(p.comprador.id)!.some((j) => j.id === p.jogador.id));
  assert.ok(!depois.elencos.get(MEU.id)!.some((j) => j.id === p.jogador.id));
  assert.equal(depois.financas.gasto, antes.financas.gasto - p.valor);
  assert.ok(depois.financas.folhaAtual < antes.financas.folhaAtual);
  const ps2 = propostasRecebidas(s2, depois);
  assert.ok(!ps2.some((x) => x.jogador.id === p.jogador.id));
  assert.ok(!ps2.some((x) => x.jogador.id === q.jogador.id && x.comprador.id === q.comprador.id));
});
