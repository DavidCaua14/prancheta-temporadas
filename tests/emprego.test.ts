// Carreira do técnico (Fase 5): licenças, contrato, propostas no meio da temporada, negociação e demissão.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { analisar, licencaEm, licencaExigida, negociar, proximoCurso, salarioTecnico, trocarDeClube, type Oferta } from "@/lib/tp/emprego";
import { desempacotar, empacotar } from "@/lib/tp/save/codec";
import { CONFIANCA_INICIAL, FORMATO, cargoAtual, paraDia, type Save } from "@/lib/tp/save/formato";
import { estados, simularAte } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";
import { aplicarVirada, balanco } from "@/lib/tp/temporada/virada";
import { jogadoresNoAno } from "@/lib/tp/temporada/elencos";

const D = "public/tp/data/real@2";
const tem = existsSync(`${D}/index.json`);
const indice = tem ? (JSON.parse(readFileSync(`${D}/index.json`, "utf8")) as IndicePacote) : null;
const br = tem ? JSON.parse(readFileSync(`${D}/br.json`, "utf8")) : null;
const clubes: Clube[] = br ? br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] })) : [];
const jogadores: Jogador[] = br ? br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9] })) : [];

function novo(clube: number, semente: number, confianca = CONFIANCA_INICIAL): Save {
  const ano = indice!.season;
  const c = clubes.find((x) => x.id === clube)!;
  return {
    formato: FORMATO,
    pacote: { id: "real", versao: 2 },
    semente,
    temporada: ano,
    dia: paraDia(ano, 1, 10),
    tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 10, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] },
    cargos: [{ clube, inicio: paraDia(ano, 1, 10), fim: 0, titulos: 0 }],
    resultados: {},
    historico: [],
    confianca,
    decisoes: [],
    carreira: { licenca: 0, ate: ano + 1, salario: salarioTecnico(c, 10), ofertas: [], desde: 0 },
  };
}

/** Avança a temporada até `ate` (todos os jogos simulados). */
function ate(save: Save, dia: number) {
  const liga = montarLigaDe(save, indice!, clubes, jogadores);
  const resultados = simularAte(liga.mundo, dia);
  const s = { ...save, resultados, dia };
  liga.mundo.resultados = resultados;
  return { save: s, liga, es: estados(liga.mundo) };
}

test("save: bloco da carreira e clube da contratação vão e voltam", async () => {
  const s: Save = {
    ...novo(clubes[0]?.id ?? 1, 5),
    decisoes: [{ id: 77, ano: 2026, acao: 2, valor: 1000, salario: 500, anos: 2, clube: 42 }],
    carreira: { licenca: 1, curso: { nivel: 2, fim: 9999 }, ate: 2028, salario: 45_000, desde: 1, ofertas: [{ clube: 9, dia: 9500, r: 0, tent: 1, salario: 50_000, anos: 2 }] },
  };
  if (!tem) s.tecnico.reputacao = 10;
  const { arquivo } = await empacotar(s);
  const v = await desempacotar(arquivo);
  assert.deepEqual(v.carreira, s.carreira);
  assert.equal(v.decisoes[0].clube, 42);
});

test("licenças: exigência pelo tamanho do clube; curso pede reputação", () => {
  assert.equal(licencaExigida({ reputacao: 25 }), 0);
  assert.equal(licencaExigida({ reputacao: 50 }), 1);
  assert.equal(licencaExigida({ reputacao: 80 }), 2);
  const cs = { licenca: 0, ate: 2027, salario: 0, ofertas: [], desde: 0 };
  assert.equal(proximoCurso(cs, 5, 100)?.ok, false);
  assert.equal(proximoCurso(cs, 25, 100)?.ok, true);
  assert.equal(licencaEm({ ...cs, curso: { nivel: 1, fim: 200 } }, 150), 0, "em curso ainda não vale");
  assert.equal(licencaEm({ ...cs, curso: { nivel: 1, fim: 200 } }, 200), 1, "concluído vale");
  assert.ok(salarioTecnico({ reputacao: 80 }, 50) > salarioTecnico({ reputacao: 30 }, 50) * 5);
});

test("negociação: pedido justo é aceito; exagero vira contraproposta e, na terceira, o clube desiste", () => {
  const s = novo(clubes[0]?.id ?? 1, 3);
  const clube = { ...(clubes[0] ?? ({} as Clube)), reputacao: 40 };
  const base = salarioTecnico(clube, s.tecnico.reputacao);
  const o: Oferta = { clube, dia: 100, proposta: 104, expira: 118, salario: base, anos: 2, estado: "aberta", tent: 0 };
  assert.equal(negociar(s, o, { salario: base, anos: 2 }).r, "aceito");
  const c = negociar(s, o, { salario: base * 3, anos: 2 });
  assert.equal(c.r, "contra");
  assert.ok(c.salario >= base && c.salario < base * 3);
  assert.equal(negociar(s, { ...o, tent: 2 }, { salario: base * 3, anos: 2 }).r, "retirada");
});

test("técnico que voa recebe proposta de clube maior no meio da temporada", { skip: !tem }, () => {
  // os clubes mais fortes da Série D, várias sementes: pelo menos uma sondagem de clube maior com a licença certa
  const fortes = clubes.filter((c) => c.competicao === "br-d").sort((a, b) => b.reputacao - a.reputacao).slice(0, 4);
  let achou = 0;
  for (const c of fortes)
    for (const semente of [1, 2, 3]) {
      const { save, liga, es } = ate(novo(c.id, semente), paraDia(indice!.season, 11, 15));
      for (const o of analisar(save, liga, es).ofertas) {
        achou++;
        assert.ok(o.clube.reputacao > c.reputacao, "clube maior");
        assert.equal(licencaExigida(o.clube), 0, "licença básica: só clubes que aceitam a básica");
      }
    }
  assert.ok(achou > 0, "nenhuma proposta em 12 temporadas de time forte");
});

test("demissão no meio da temporada: propostas menores; troca de clube mantém as contratações no clube antigo", { skip: !tem }, () => {
  const fracos = clubes.filter((c) => c.competicao === "br-c").sort((a, b) => a.reputacao - b.reputacao).slice(0, 5);
  let feito = false;
  for (const c of fracos) {
    for (const semente of [1, 2, 3, 4]) {
      const inicio = novo(c.id, semente, 25);
      const contratado = jogadores.find((j) => j.clube !== c.id && j.clube)!;
      const com = { ...inicio, decisoes: [{ id: contratado.id, ano: inicio.temporada, acao: 2, valor: 0, salario: 1000, anos: 2 }] };
      const { save, liga, es } = ate(com, paraDia(indice!.season, 11, 15));
      const d = analisar(save, liga, es).demissao;
      if (!d) continue;
      assert.equal(d.propostas.length, 3);
      for (const id of d.propostas) assert.ok(liga.clubes.get(id)!.reputacao <= c.reputacao, "propostas de clubes do mesmo porte ou menores");
      const novoClube = d.propostas[0];
      const s2 = trocarDeClube({ ...save, dia: d.dia }, liga, es, novoClube, { salario: 10_000, anos: 1 }, "demissao");
      assert.equal(cargoAtual(s2)!.clube, novoClube);
      assert.equal(s2.historico.at(-1)!.clube, c.id);
      assert.ok(s2.tecnico.reputacao <= save.tecnico.reputacao);
      const todos = jogadoresNoAno(s2, indice!.season, jogadores, new Map(clubes.map((x) => [x.id, x])));
      assert.equal(todos.find((j) => j.id === contratado.id)!.clube, c.id, "contratado fica no clube antigo");
      // com o novo emprego, nada de nova demissão logo de cara
      const l2 = montarLigaDe(s2, indice!, clubes, jogadores);
      assert.equal(analisar(s2, l2, estados({ ...l2.mundo, resultados: s2.resultados })).demissao, null);
      feito = true;
      break;
    }
    if (feito) break;
  }
  assert.ok(feito, "nenhuma demissão com confiança baixa em time fraco");
});

test("virada: propostas respeitam a licença; contrato renovado ou mantido", { skip: !tem }, () => {
  const c = clubes.filter((x) => x.competicao === "br-c").sort((a, b) => b.reputacao - a.reputacao)[0];
  const s0 = { ...novo(c.id, 7), tecnico: { ...novo(c.id, 7).tecnico, reputacao: 60 } };
  const { save, liga, es } = ate(s0, paraDia(indice!.season, 12, 31));
  const b = balanco(save, liga, es)!;
  for (const id of b.propostas) assert.equal(licencaExigida(liga.clubes.get(id)!), 0, "sem licença, nada de clube grande");
  for (const id of b.propostas) assert.ok(b.termos[id].salario > 0);
  if (!b.demitido) {
    const s1 = aplicarVirada(save, liga, es, b, null);
    assert.equal(s1.carreira!.ate, indice!.season + 1, "contrato de 2 temporadas continua");
    assert.equal(b.renovacao, null);
  }
});

test("responder a proposta não troca o clube que fez a proposta", { skip: !tem }, () => {
  const fortes = clubes.filter((c) => c.competicao === "br-d").sort((a, b) => b.reputacao - a.reputacao).slice(0, 6);
  for (const c of fortes)
    for (const semente of [1, 2, 3, 4]) {
      const { save, liga, es } = ate(novo(c.id, semente), paraDia(indice!.season, 11, 15));
      const o = analisar(save, liga, es).ofertas[0];
      if (!o) continue;
      const comResposta: Save = { ...save, carreira: { ...save.carreira!, ofertas: [{ clube: o.clube.id, dia: o.dia, r: 0, tent: 1, salario: o.salario + 500, anos: o.anos }] } };
      const depois = analisar(comResposta, liga, es).ofertas[0];
      assert.equal(depois.clube.id, o.clube.id);
      assert.equal(depois.salario, o.salario + 500);
      assert.equal(depois.tent, 1);
      return;
    }
  assert.fail("nenhuma proposta para testar");
});
