// CT e melhorias: nível inicial pelo clube, obra paga no caixa, pronta depois de N dias, efeitos e save.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { salarioTecnico } from "@/lib/tp/emprego";
import { CT, ESTADIO, MEDICO, NIVEL_MAX, SETORES, comecarObra, custoObra, diasDeLesao, fisicoEm, manutencao, motivoSemObra, nivel, nivelInicial, recuperacaoCT } from "@/lib/tp/estrutura";
import { livroCaixa } from "@/lib/tp/financas";
import { desempacotar, empacotar } from "@/lib/tp/save/codec";
import { FORMATO, paraDia, type Save } from "@/lib/tp/save/formato";
import { estados, simularAte } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";
import { jogadoresNoAno } from "@/lib/tp/temporada/elencos";

const D = "public/tp/data/real@2";
const tem = existsSync(`${D}/index.json`);
const indice = tem ? (JSON.parse(readFileSync(`${D}/index.json`, "utf8")) as IndicePacote) : null;
const br = tem ? JSON.parse(readFileSync(`${D}/br.json`, "utf8")) : null;
const clubes: Clube[] = br ? br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] })) : [];
const jogadores: Jogador[] = br ? br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9] })) : [];

function novo(c: Clube, caixa: number, extra: Partial<Save> = {}): Save {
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
    decisoes: [],
    carreira: { licenca: 0, ate: ano + 1, salario: salarioTecnico(c, 20), ofertas: [], desde: 0 },
    caixa,
    ...extra,
  };
}

test("save: obras vão e voltam", async () => {
  const c = { id: 7, reputacao: 30, capacidade: 12_000 } as Clube;
  const s: Save = { ...novo(clubes[0] ?? c, 0), obras: [{ clube: 7, setor: 2, nivel: 3, inicio: 9000, fim: 9150, custo: 2_340_000 }, { clube: 9, setor: 0, nivel: 4, inicio: 9100, fim: 9175, custo: 5_000_000 }] };
  if (!tem) return;
  const v = await desempacotar((await empacotar(s)).arquivo);
  assert.deepEqual(v.obras, s.obras);
});

test("nível inicial: clube grande começa com estrutura melhor; tudo entre 1 e 5", { skip: !tem }, () => {
  const media = (comp: string, setor: number) => {
    const l = clubes.filter((c) => c.competicao === comp).map((c) => nivelInicial(c, setor, 3));
    for (const n of l) assert.ok(n >= 1 && n <= NIVEL_MAX);
    return l.reduce((a, b) => a + b, 0) / l.length;
  };
  for (const setor of [CT, MEDICO, ESTADIO]) assert.ok(media("br-a", setor) > media("br-d", setor) + 1, SETORES[setor].nome);
  assert.ok(recuperacaoCT(5) > 0 && recuperacaoCT(3) === 0 && recuperacaoCT(1) < 0);
  assert.ok(diasDeLesao(5) < 1 && diasDeLesao(3) === 1 && diasDeLesao(1) > 1);
});

test("obra: paga no dia, nível sobe só quando fica pronta, manutenção depois; sem dinheiro não dá", { skip: !tem }, () => {
  const ano = indice!.season;
  const c = clubes.filter((x) => x.competicao === "br-c").sort((a, b) => a.reputacao - b.reputacao)[0];
  const n0 = nivel(novo(c, 0), c, CT, paraDia(ano, 1, 10));
  const custo = custoObra(c, CT, n0 + 1);
  assert.equal(motivoSemObra(novo(c, custo - 1), c, CT, custo - 1), "Falta dinheiro em caixa.");
  const s0 = { ...novo(c, custo * 3), dia: paraDia(ano, 2, 1) };
  assert.equal(motivoSemObra(s0, c, CT, custo * 3), null);
  const s1 = comecarObra(s0, c, CT);
  assert.equal(motivoSemObra(s1, c, CT, custo * 3), "Já tem uma obra em andamento aqui.");
  const pronta = s1.obras![0].fim;
  assert.equal(pronta - s0.dia, SETORES[CT].dias);
  assert.equal(nivel(s1, c, CT, pronta - 1), n0, "em obra: nível de antes");
  assert.equal(nivel(s1, c, CT, pronta), n0 + 1, "pronta: sobe um nível");
  assert.equal(manutencao(s1, c, pronta - 1), 0);
  assert.ok(manutencao(s1, c, pronta) > 0);

  // livro-caixa: a obra sai do caixa no dia em que começou; manutenção extra nos meses seguintes
  const liga = montarLigaDe(s1, indice!, clubes, jogadores);
  liga.mundo.resultados = simularAte(liga.mundo, paraDia(ano, 12, 31));
  const es = estados(liga.mundo);
  const com = livroCaixa({ ...s1, dia: paraDia(ano, 12, 31) }, liga, es)!;
  const sem = livroCaixa({ ...s0, dia: paraDia(ano, 12, 31) }, liga, es)!;
  const lanc = com.lancamentos.find((l) => l.tipo === "obras")!;
  assert.equal(lanc.dia, s0.dia);
  assert.equal(lanc.valor, -custo);
  assert.ok(com.saldo < sem.saldo - custo, "obra + manutenção");

  // CT melhor: o elenco recupera mais rápido
  const fis = { dia: pronta, moral: 60, treino: 1, jogadores: { 1: { cond: 40 } } };
  const depois = fisicoEm({ ...s1, fisico: fis }, liga.clubes, pronta + 2).jogadores[1].cond;
  const antes = fisicoEm({ ...s0, fisico: fis }, liga.clubes, pronta + 2).jogadores[1].cond;
  assert.equal(depois - antes, Math.round(40 + 2 * (6 + recuperacaoCT(n0 + 1))) - Math.round(40 + 2 * (6 + recuperacaoCT(n0))));
});

test("estádio ampliado: mais público e mais bilheteria", { skip: !tem }, () => {
  const ano = indice!.season;
  const c = clubes.filter((x) => x.competicao === "br-d" && nivelInicial(x, ESTADIO, 3) < NIVEL_MAX).sort((a, b) => b.reputacao - a.reputacao)[0];
  const s0 = novo(c, 50_000_000);
  // obra que ficou pronta antes da temporada (feita no ano anterior)
  const s1: Save = { ...s0, obras: [{ clube: c.id, setor: ESTADIO, nivel: nivelInicial(c, ESTADIO, 3) + 1, inicio: paraDia(ano - 1, 1, 1), fim: paraDia(ano - 1, 6, 1), custo: 1 }] };
  const liga = montarLigaDe(s0, indice!, clubes, jogadores);
  liga.mundo.resultados = simularAte(liga.mundo, paraDia(ano, 12, 31));
  const es = estados(liga.mundo);
  const bil = (s: Save) => livroCaixa({ ...s, dia: paraDia(ano, 12, 31) }, liga, es)!.receitas.bilheteria ?? 0;
  assert.ok(bil(s1) > bil(s0) * 1.12, `${bil(s1)} vs ${bil(s0)}`);
});

test("CT construído: jovens do seu clube evoluem mais; save sem obras não muda", { skip: !tem }, () => {
  const ano = indice!.season;
  const c = clubes.filter((x) => x.competicao === "br-c").sort((a, b) => b.reputacao - a.reputacao)[0];
  const base: Save = { ...novo(c, 0), temporada: ano + 1, dia: paraDia(ano + 1, 1, 10), historico: [{ ano, clube: c.id, comp: "br-c", pos: 10, fase: 1, marcos: 0, rep: 20 }] };
  const obras = [{ clube: c.id, setor: CT, nivel: 5, inicio: paraDia(ano, 1, 15), fim: paraDia(ano, 3, 1), custo: 1 }];
  const mapa = new Map(clubes.map((x) => [x.id, x]));
  const sem = new Map(jogadoresNoAno(base, ano, jogadores, mapa).map((j) => [j.id, j]));
  const com = jogadoresNoAno({ ...base, obras }, ano, jogadores, mapa);
  let melhor = 0;
  let pior = 0;
  for (const j of com) {
    const s = sem.get(j.id);
    if (!s || j.clube !== c.id) continue;
    if (j.geral > s.geral) melhor++;
    if (j.geral < s.geral) pior++;
  }
  assert.ok(melhor > 0, "algum jovem cresceu mais");
  assert.equal(pior, 0);
  // fora do seu clube, nada muda
  for (const j of com) if (j.clube !== c.id && sem.get(j.id)) assert.equal(j.geral, sem.get(j.id)!.geral);
});
