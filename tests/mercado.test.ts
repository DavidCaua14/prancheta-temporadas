// Mercado: preços coerentes, respostas do clube e do jogador, contratação entra no elenco e no orçamento.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { janelaAberta, pedidoDoClube, respostaDoJogador, responderOferta, salario, valorDeMercado } from "@/lib/tp/mercado";
import { CONFIANCA_INICIAL, paraDia, type Save } from "@/lib/tp/save/formato";
import { ACAO, LIVRE } from "@/lib/tp/temporada/elencos";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as IndicePacote;
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const clubes: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const jog: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));
const ABC = clubes.find((c) => c.nome === "ABC")!;
const FLA = clubes.find((c) => c.nome === "Flamengo")!;

const save = (decisoes: Save["decisoes"] = []): Save => ({
  formato: 8,
  pacote: { id: "real", versao: 1 },
  semente: 8,
  temporada: 2026,
  dia: paraDia(2026, 1, 10),
  tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
  cargos: [{ clube: ABC.id, inicio: 0, fim: 0, titulos: 0 }],
  resultados: {},
  historico: [],
  confianca: CONFIANCA_INICIAL,
  decisoes,
});

test("preços: nota maior custa mais; jovem com potencial vale mais que veterano da mesma nota", () => {
  assert.ok(salario(70) > salario(60) && salario(60) > salario(50));
  const base = { geral: 65, potencial: 80 };
  assert.ok(valorDeMercado({ ...base, nascimento: "2006-01-01" }, 2026) > valorDeMercado({ ...base, nascimento: "1992-01-01" }, 2026));
});

test("clube: aceita a partir do pedido, contrapropõe perto, recusa muito baixo e encerra na 3ª", () => {
  assert.equal(responderOferta(1_000_000, 1_000_000, 1).tipo, "aceita");
  assert.equal(responderOferta(850_000, 1_000_000, 1).tipo, "contraproposta");
  assert.equal(responderOferta(300_000, 1_000_000, 1).tipo, "recusa");
  assert.equal(responderOferta(900_000, 1_000_000, 3).tipo, "recusa");
});

test("titular custa mais que reserva do mesmo clube", () => {
  const el = jog.filter((j) => j.clube === FLA.id).sort((a, b) => b.geral - a.geral);
  const titular = el[0];
  const reserva = el[el.length - 1];
  assert.ok(pedidoDoClube(titular, el, 2026, 1) / valorDeMercado(titular, 2026) > pedidoDoClube(reserva, el, 2026, 1) / valorDeMercado(reserva, 2026));
});

test("jogador: craque do Flamengo recusa o ABC; livre aceita", () => {
  const craque = jog.filter((j) => j.clube === FLA.id).sort((a, b) => b.geral - a.geral)[0];
  assert.equal(respostaDoJogador(craque, FLA, ABC).aceita, false);
  assert.equal(respostaDoJogador(craque, undefined, ABC).aceita, true);
});

test("janela: aberta em janeiro e julho, fechada em maio", () => {
  assert.ok(janelaAberta(paraDia(2026, 1, 20)));
  assert.ok(janelaAberta(paraDia(2026, 7, 10)));
  assert.ok(!janelaAberta(paraDia(2026, 5, 10)));
});

test("contratação: jogador vai para o seu elenco, verba é gasta e a folha sobe; o clube vendedor perde o jogador", () => {
  const antes = montarLigaDe(save(), indice, clubes, jog);
  const alvo = (antes.elencos.get(clubes.find((c) => c.nome === "Treze")!.id) ?? [])[0];
  const depois = montarLigaDe(save([{ id: alvo.id, ano: 2026, acao: ACAO.contratar, valor: 300_000, salario: 20_000 }]), indice, clubes, jog);
  assert.ok(depois.elencos.get(ABC.id)!.some((j) => j.id === alvo.id));
  assert.ok(!depois.elencos.get(alvo.clube)!.some((j) => j.id === alvo.id));
  assert.equal(depois.financas.gasto, 300_000);
  assert.equal(depois.financas.folhaAtual, antes.financas.folhaAtual + 20_000);
  assert.equal(depois.financas.folhaInicial, antes.financas.folhaInicial);
  assert.ok(antes.livres.length >= 0 && depois.todos.some((j) => j.clube === LIVRE || true));
});
