// Mercado do meio do ano: empréstimos (pegar e ceder, voltam na virada), propostas do exterior e venda forçada.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { destinoCessao, emprestimosDoClube, motivoSemCessao, pedidoEmprestimo } from "@/lib/tp/emprestimos";
import { CLUBES_EXTERIOR, ehExterior } from "@/lib/tp/exterior";
import { livroCaixa } from "@/lib/tp/financas";
import { desempacotar, empacotar } from "@/lib/tp/save/codec";
import { CONFIANCA_INICIAL, FORMATO, paraDia, type Save } from "@/lib/tp/save/formato";
import { ACAO } from "@/lib/tp/temporada/elencos";
import { estados } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";
import { propostasRecebidas, vendaForcada } from "@/lib/tp/vendas";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as IndicePacote;
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const clubes: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const jog: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));
const MEU = clubes.find((c) => c.nome === "Goiás")!;
const DONO = clubes.find((c) => c.nome === "Palmeiras")!;

const save = (dia: number, decisoes: Save["decisoes"] = [], extra: Partial<Save> = {}): Save => ({
  formato: FORMATO,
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
  ...extra,
});

test("save: empréstimos e venda forçada vão e voltam", async () => {
  const s = save(paraDia(2026, 7, 10), [
    { id: 5, ano: 2026, acao: ACAO.pegarEmprestado, valor: 40_000, salario: 30_000, clube: DONO.id, para: MEU.id, dia: paraDia(2026, 7, 3) },
    { id: 6, ano: 2026, acao: ACAO.ceder, clube: DONO.id, para: MEU.id, dia: paraDia(2026, 7, 4) },
    { id: 7, ano: 2026, acao: ACAO.vendaForcada, valor: 900_000, clube: DONO.id, dia: paraDia(2026, 7, 31) },
    { id: 8, ano: 2026, acao: ACAO.vender, valor: 9_000_000, clube: CLUBES_EXTERIOR[0].id, dia: paraDia(2026, 7, 8) },
  ]);
  const v = await desempacotar((await empacotar(s)).arquivo);
  assert.deepEqual(v.decisoes, s.decisoes);
});

test("pegar emprestado: reserva do dono vem até dezembro e volta na virada; titular não", () => {
  const s0 = save(paraDia(2026, 7, 5));
  const l0 = montarLigaDe(s0, indice, clubes, jog);
  const elencoDono = l0.elencos.get(DONO.id)!;
  const ord = [...elencoDono].sort((a, b) => b.geral - a.geral);
  const titular = ord[0];
  const reserva = ord.slice(14).find((j) => new Date(j.nascimento).getUTCFullYear() < 2004)!;
  assert.equal(pedidoEmprestimo(titular, DONO, elencoDono, MEU, 2026).ok, false, "titular não sai");
  const r = pedidoEmprestimo(reserva, DONO, elencoDono, MEU, 2026);
  assert.ok(r.ok);

  const d = { id: reserva.id, ano: 2026, acao: ACAO.pegarEmprestado, valor: r.taxa, salario: r.salario, clube: DONO.id, para: MEU.id, dia: paraDia(2026, 7, 5) };
  const s1 = save(paraDia(2026, 7, 6), [d]);
  const l1 = montarLigaDe(s1, indice, clubes, jog);
  assert.ok(l1.elencos.get(MEU.id)!.some((j) => j.id === reserva.id), "está no seu elenco");
  assert.deepEqual(emprestimosDoClube(l1, MEU.id).recebidos.map((j) => j.id), [reserva.id]);
  assert.ok(!propostasRecebidas(s1, l1).some((p) => p.jogador.id === reserva.id), "não dá para vender emprestado");
  // taxa no caixa e salário na folha
  const livro = livroCaixa(s1, l1, estados(l1.mundo))!;
  assert.ok(livro.lancamentos.some((x) => x.tipo === "compra" && x.valor === -r.taxa));
  assert.equal(l1.salarioDe(reserva), r.salario);

  // virada: volta para o dono (se não se aposentou nem saiu de contrato)
  const s2 = save(paraDia(2027, 1, 10), [d], { temporada: 2027, historico: [{ ano: 2026, clube: MEU.id, comp: "br-b", pos: 5, fase: 0, marcos: 0, rep: 30 }] });
  const l2 = montarLigaDe(s2, indice, clubes, jog);
  const depois = l2.todos.find((j) => j.id === reserva.id);
  assert.ok(depois && depois.contratoAte! >= 2027, "cenário: contrato segue");
  if (depois && depois.contratoAte! >= 2027) assert.notEqual(depois.clube, MEU.id, "voltou");
  assert.equal(depois?.emprestimo, undefined);
});

test("ceder: o seu jogador joga em outro clube, sai da folha, volta na virada e cresce mais", () => {
  const s0 = save(paraDia(2026, 7, 5));
  const l0 = montarLigaDe(s0, indice, clubes, jog);
  const meus = l0.elencos.get(MEU.id)!;
  const jovem = [...meus].filter((j) => new Date(j.nascimento).getUTCFullYear() >= 2004).sort((a, b) => a.geral - b.geral)[0] ?? [...meus].sort((a, b) => a.geral - b.geral)[0];
  assert.equal(motivoSemCessao(s0, l0, jovem), null);
  const destino = destinoCessao(s0, l0, jovem);
  assert.ok(destino, "algum clube aceita");
  assert.deepEqual(destinoCessao(s0, l0, jovem), destino, "determinístico");

  const d = { id: jovem.id, ano: 2026, acao: ACAO.ceder, clube: destino!.id, para: MEU.id, dia: paraDia(2026, 7, 5) };
  const s1 = save(paraDia(2026, 7, 6), [d]);
  const l1 = montarLigaDe(s1, indice, clubes, jog);
  assert.ok(!l1.elencos.get(MEU.id)!.some((j) => j.id === jovem.id));
  assert.ok(l1.elencos.get(destino!.id)!.some((j) => j.id === jovem.id));
  assert.deepEqual(emprestimosDoClube(l1, MEU.id).cedidos.map((j) => j.id), [jovem.id]);
  assert.ok(l1.financas.folhaAtual < l0.financas.folhaAtual, "folha menor");
  assert.match(motivoSemCessao(s1, l1, l1.todos.find((j) => j.id === jovem.id)!) ?? "", /emprestado/);

  const hist = { temporada: 2027, historico: [{ ano: 2026, clube: MEU.id, comp: "br-b", pos: 5, fase: 0, marcos: 0, rep: 30 }] };
  const com = montarLigaDe(save(paraDia(2027, 1, 10), [d], hist), indice, clubes, jog).todos.find((j) => j.id === jovem.id);
  const sem = montarLigaDe(save(paraDia(2027, 1, 10), [], hist), indice, clubes, jog).todos.find((j) => j.id === jovem.id);
  assert.ok(com && sem && sem.clube === MEU.id, "cenário: ele continuaria no clube");
  if (com && sem && sem.clube === MEU.id) {
    assert.equal(com.clube, MEU.id, "voltou");
    assert.ok(com.geral >= sem.geral, `rodou e cresceu: ${com.geral} vs ${sem.geral}`);
  }
});

test("exterior: propostas só em julho, bem acima do valor; vendido sai do jogo", () => {
  const elenco = jog.filter((j) => j.clube === MEU.id);
  const listar = elenco.map((j) => ({ id: j.id, ano: 2026, acao: ACAO.listar }));
  let achou: ReturnType<typeof propostasRecebidas>[number] | undefined;
  let semente = 0;
  // ~70% das janelas de julho têm proposta de fora: procura em algumas carreiras
  for (semente = 1; semente <= 6 && !achou; semente++)
    for (let d = paraDia(2026, 7, 1); d <= paraDia(2026, 7, 31) && !achou; d += 7) {
      const s = save(d, listar, { semente });
      achou = propostasRecebidas(s, montarLigaDe(s, indice, clubes, jog)).find((p) => p.exterior);
    }
  semente--;
  for (let d = paraDia(2026, 1, 10); d <= paraDia(2026, 3, 31); d += 7) {
    const s = save(d, listar);
    assert.ok(!propostasRecebidas(s, montarLigaDe(s, indice, clubes, jog)).some((p) => p.exterior), "janeiro: sem exterior");
  }
  assert.ok(achou, "alguma proposta do exterior em julho");
  assert.ok(ehExterior(achou!.comprador.id));
  const venda = { id: achou!.jogador.id, ano: 2026, acao: ACAO.vender, valor: achou!.valor, clube: achou!.comprador.id, dia: paraDia(2026, 7, 20) };
  const s = save(paraDia(2026, 7, 21), [venda], { semente });
  const l = montarLigaDe(s, indice, clubes, jog);
  assert.equal(l.todos.find((j) => j.id === achou!.jogador.id), undefined, "saiu do mundo");
  assert.ok(livroCaixa(s, l, estados(l.mundo))!.lancamentos.some((x) => x.tipo === "venda" && x.valor === achou!.valor));
});

test("venda forçada: só com caixa negativo, vende quem vale mais até cobrir", () => {
  const s = save(paraDia(2026, 7, 31));
  const l = montarLigaDe(s, indice, clubes, jog);
  assert.deepEqual(vendaForcada(s, l, 1000), []);
  const v = vendaForcada(s, l, -500_000);
  assert.ok(v.length >= 1 && v.length <= 2);
  assert.ok(v.every((x) => !ehExterior(x.comprador.id) && x.comprador.id !== MEU.id));
  assert.deepEqual(vendaForcada(s, l, -500_000), v, "determinístico");
  const grande = vendaForcada(s, l, -1e12);
  assert.equal(grande.length, 2, "no máximo 2");
});
