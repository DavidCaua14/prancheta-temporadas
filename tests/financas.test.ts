// Finanças do clube: livro-caixa derivado do jogo, limites do mercado, saldo levado na virada.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { salarioTecnico } from "@/lib/tp/emprego";
import { limites, livroCaixa, saldoInicial } from "@/lib/tp/financas";
import { desempacotar, empacotar } from "@/lib/tp/save/codec";
import { FORMATO, cargoAtual, paraDia, type Save } from "@/lib/tp/save/formato";
import { estados, simularAte } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";
import { aplicarVirada, balanco } from "@/lib/tp/temporada/virada";

const D = "public/tp/data/real@2";
const tem = existsSync(`${D}/index.json`);
const indice = tem ? (JSON.parse(readFileSync(`${D}/index.json`, "utf8")) as IndicePacote) : null;
const br = tem ? JSON.parse(readFileSync(`${D}/br.json`, "utf8")) : null;
const clubes: Clube[] = br ? br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] })) : [];
const jogadores: Jogador[] = br ? br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9] })) : [];

function novo(c: Clube, caixa?: number, decisoes: Save["decisoes"] = []): Save {
  const ano = indice!.season;
  return {
    formato: FORMATO,
    pacote: { id: "real", versao: 2 },
    semente: 3,
    temporada: ano,
    dia: paraDia(ano, 1, 10),
    tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 20, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
    cargos: [{ clube: c.id, inicio: paraDia(ano, 1, 10), fim: 0, titulos: 0 }],
    resultados: {},
    historico: [],
    confianca: 60,
    decisoes,
    carreira: { licenca: 0, ate: ano + 1, salario: salarioTecnico(c, 20), ofertas: [], desde: 0 },
    caixa: caixa ?? saldoInicial(c, 3, ano),
  };
}

function ate(s: Save, dia: number) {
  const liga = montarLigaDe(s, indice!, clubes, jogadores);
  liga.mundo.resultados = simularAte(liga.mundo, dia);
  return { save: { ...s, resultados: liga.mundo.resultados, dia }, liga, es: estados(liga.mundo) };
}

test("save: saldo negativo e dia das decisões vão e voltam", async () => {
  const c = clubes[0] ?? ({ id: 1, reputacao: 20 } as Clube);
  const s = { ...novo(c, -1_234_000), decisoes: [{ id: 5, ano: 2026, acao: 4, valor: 900_000, clube: 7, dia: 9500 }, { id: 6, ano: 2026, acao: 0 }] };
  if (!tem) return;
  const v = await desempacotar((await empacotar(s)).arquivo);
  assert.equal(v.caixa, -1_234_000);
  assert.equal(v.decisoes[0].dia, 9500);
  assert.equal(v.decisoes[1].dia, undefined);
});

test("livro-caixa: 12 meses de TV e salários; saldo = início + lançamentos; venda e compra no dia certo", { skip: !tem }, () => {
  const c = clubes.filter((x) => x.competicao === "br-d").sort((a, b) => b.reputacao - a.reputacao)[0];
  const ano = indice!.season;
  const meu = jogadores.filter((j) => j.clube === c.id).sort((a, b) => b.geral - a.geral)[0];
  const livre = jogadores.find((j) => j.clube !== c.id)!;
  const dv = paraDia(ano, 3, 10);
  const dc = paraDia(ano, 3, 15);
  const s = novo(c, 1_000_000, [
    { id: meu.id, ano, acao: 4, valor: 2_000_000, clube: livre.clube, dia: dv },
    { id: livre.id, ano, acao: 2, valor: 300_000, salario: 20_000, anos: 2, dia: dc },
  ]);
  const { save, liga, es } = ate(s, paraDia(ano, 12, 31));
  const l = livroCaixa(save, liga, es)!;
  assert.equal(l.lancamentos.filter((x) => x.tipo === "tv").length, 12);
  assert.equal(l.lancamentos.filter((x) => x.tipo === "salarios").length, 12);
  assert.equal(l.saldo, 1_000_000 + l.lancamentos.reduce((t, x) => t + x.valor, 0));
  assert.ok(l.lancamentos.some((x) => x.tipo === "venda" && x.dia === dv && x.valor === 2_000_000));
  assert.ok(l.lancamentos.some((x) => x.tipo === "compra" && x.dia === dc && x.valor === -300_000));
  assert.ok((l.receitas.bilheteria ?? 0) > 0, "jogos em casa dão bilheteria");
  const sal = l.lancamentos.filter((x) => x.tipo === "salarios");
  assert.ok(sal[0].valor !== sal[3].valor, "folha muda depois da venda e da compra");
  // determinístico
  assert.deepEqual(livroCaixa(save, liga, es), l);
});

test("limites: no vermelho não há verba e a folha não cresce", { skip: !tem }, () => {
  const c = clubes.filter((x) => x.competicao === "br-c")[0];
  const { save, liga, es } = ate(novo(c, -50_000_000), paraDia(indice!.season, 3, 1));
  const l = livroCaixa(save, liga, es)!;
  assert.ok(l.saldo < 0);
  const lim = limites(liga, l);
  assert.equal(lim.vermelho, true);
  assert.equal(lim.verbaLivre, 0);
  assert.ok(lim.folhaLivre <= 0);
  const rico = livroCaixa({ ...save, caixa: 50_000_000 }, liga, es)!;
  assert.ok(limites(liga, rico).verbaLivre > 0);
});

test("virada: quem fica leva o saldo de 31/dez; clube novo começa com o caixa dele", { skip: !tem }, () => {
  const c = clubes.filter((x) => x.competicao === "br-d").sort((a, b) => b.reputacao - a.reputacao)[0];
  const ano = indice!.season;
  const { save, liga, es } = ate(novo(c, 2_000_000), paraDia(ano, 12, 31));
  const b = balanco(save, liga, es)!;
  const l = livroCaixa(save, liga, es, paraDia(ano, 12, 31))!;
  if (!b.demitido) assert.equal(aplicarVirada(save, liga, es, b, null).caixa, l.saldo);
  const outro = b.propostas[0];
  if (outro) {
    const s2 = aplicarVirada(save, liga, es, b, outro);
    assert.equal(cargoAtual(s2)!.clube, outro);
    assert.equal(s2.caixa, saldoInicial(liga.clubes.get(outro)!, save.semente, ano + 1));
  }
});
