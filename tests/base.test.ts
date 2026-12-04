// Categorias de base: nível estável com os anos, elencos sem inchar, aposentadoria só de veteranos,
// decisões do técnico (promover/dispensar) respeitadas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { CONFIANCA_INICIAL, paraDia, type Save } from "@/lib/tp/save/formato";
import { ACAO, JOVENS_POR_ANO, JOVENS_SEU_CLUBE, LIVRE, jogadoresNoAno, type Aposentadoria } from "@/lib/tp/temporada/elencos";
import { anoNascimento } from "@/lib/tp/temporada/evolucao";

const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const lista: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const clubes = new Map(lista.map((c) => [c.id, c]));
const pacote: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));
const ANO = 2026;
const ABC = 101;

function save(temporada: number, decisoes: Save["decisoes"] = []): Save {
  return {
    formato: 8,
    pacote: { id: "real", versao: 1 },
    semente: 321,
    temporada,
    dia: paraDia(temporada, 1, 10),
    tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 12, 5, 5, 5, 5] },
    cargos: [{ clube: ABC, inicio: paraDia(ANO, 1, 10), fim: 0, titulos: 0 }],
    resultados: {},
    historico: Array.from({ length: temporada - ANO }, (_, k) => ({ ano: ANO + k, clube: ABC, comp: "br-d", pos: 1, fase: 0, marcos: 8, rep: 5 })),
    confianca: CONFIANCA_INICIAL,
    decisoes,
  };
}

test("nível médio dos elencos fica estável em 10 anos (antes da base caía de 55 para 48)", () => {
  const media = (t: number) => {
    const js = jogadoresNoAno(save(t), ANO, pacote, clubes).filter((j) => j.clube !== LIVRE && !j.base);
    return js.reduce((s, j) => s + j.geral, 0) / js.length;
  };
  const m0 = media(ANO);
  const m10 = media(ANO + 10);
  console.log(`nível médio dos elencos: ${m0.toFixed(1)} → ${m10.toFixed(1)} em 10 anos`);
  assert.ok(Math.abs(m10 - m0) < 4, `${m0} → ${m10}`);
});

test("ninguém some sem motivo: quem sai do mundo se aposentou (34+); elencos não incham", () => {
  const t = ANO + 8;
  const apos: Aposentadoria[] = [];
  const todos = jogadoresNoAno(save(t), ANO, pacote, clubes, undefined, apos);
  const esperado = pacote.length + 9 * (lista.length - 1) * JOVENS_POR_ANO + 9 * JOVENS_SEU_CLUBE;
  assert.equal(todos.length + apos.length, esperado);
  assert.ok(apos.length > 0, "alguém se aposentou em 8 anos");
  const nasc = new Map(pacote.map((j) => [j.id, anoNascimento(j, ANO)]));
  for (const a of apos) if (nasc.has(a.id)) assert.ok(a.ano - nasc.get(a.id)! >= 34, `${a.nome} aposentou novo`);
  const porClube = new Map<number, number>();
  for (const j of todos) if (j.clube !== LIVRE && !j.base) porClube.set(j.clube, (porClube.get(j.clube) ?? 0) + 1);
  const inicial = new Map<number, number>();
  for (const j of pacote) inicial.set(j.clube, (inicial.get(j.clube) ?? 0) + 1);
  for (const [c, n] of porClube) if (c !== ABC) assert.ok(n <= Math.max(32, inicial.get(c) ?? 0), `clube ${c} com ${n}`);
  assert.ok(todos.some((j) => j.clube === LIVRE), "ninguém foi dispensado");
});

test("seu clube: jovens chegam na base; promover leva ao elenco; dispensar vira livre", () => {
  const s0 = jogadoresNoAno(save(ANO), ANO, pacote, clubes);
  const base = s0.filter((j) => j.base && j.clube === ABC);
  assert.equal(base.length, JOVENS_SEU_CLUBE);
  const veterano = s0.find((j) => j.clube === ABC && !j.base)!;
  const s1 = jogadoresNoAno(
    save(ANO, [
      { id: base[0].id, ano: ANO, acao: ACAO.promover },
      { id: base[1].id, ano: ANO, acao: ACAO.dispensar },
      { id: veterano.id, ano: ANO, acao: ACAO.dispensar },
    ]),
    ANO,
    pacote,
    clubes,
  );
  const por = new Map(s1.map((j) => [j.id, j]));
  assert.equal(por.get(base[0].id)!.base, undefined);
  assert.equal(por.get(base[0].id)!.clube, ABC);
  assert.equal(por.get(base[1].id)!.clube, LIVRE);
  assert.equal(por.get(veterano.id)!.clube, LIVRE);
});

test("mesma carreira → mesmos jovens; outra semente → outros", () => {
  const a = jogadoresNoAno(save(ANO + 2), ANO, pacote, clubes).filter((j) => j.id >= 2_000_000).map((j) => `${j.nome}:${j.geral}`);
  const b = jogadoresNoAno(save(ANO + 2), ANO, pacote, clubes).filter((j) => j.id >= 2_000_000).map((j) => `${j.nome}:${j.geral}`);
  const c = jogadoresNoAno({ ...save(ANO + 2), semente: 999 }, ANO, pacote, clubes).filter((j) => j.id >= 2_000_000).map((j) => `${j.nome}:${j.geral}`);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});
