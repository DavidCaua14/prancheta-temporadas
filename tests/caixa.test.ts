import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { mensagens, noticias } from "@/lib/tp/caixa";
import { CONFIANCA_INICIAL, paraDia, type Save } from "@/lib/tp/save/formato";
import { estados, simularAte } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";

const D = "public/tp/data/real@2";
const tem = existsSync(`${D}/index.json`);
const indice = tem ? (JSON.parse(readFileSync(`${D}/index.json`, "utf8")) as IndicePacote) : null;
const br = tem ? JSON.parse(readFileSync(`${D}/br.json`, "utf8")) : null;
const clubes: Clube[] = br ? br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] })) : [];
const jog: Jogador[] = br ? br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9] })) : [];

test("caixa de entrada e notícias no meio da temporada", { skip: !tem }, () => {
  const fla = clubes.find((c) => c.nome === "Flamengo")!;
  const s0: Save = { formato: 10, pacote: { id: "real", versao: 2 }, semente: 5, temporada: 2026, dia: paraDia(2026, 1, 10), tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] }, cargos: [{ clube: fla.id, inicio: 0, fim: 0, titulos: 0 }], resultados: {}, historico: [], confianca: CONFIANCA_INICIAL, decisoes: [] };
  const liga = montarLigaDe(s0, indice!, clubes, jog);
  const ate = paraDia(2026, 9, 1);
  const resultados = simularAte({ ...liga.mundo, resultados: {} }, ate);
  const save = { ...s0, resultados, dia: ate };
  const es = estados({ ...liga.mundo, resultados });
  const url = (slot: string) => `https://online/?ref=tp&slot=${slot}`;
  const m = mensagens(save, liga, es, url);
  const tipos = new Set(m.map((x) => x.tipo));
  assert.ok(tipos.has("diretoria") && tipos.has("mercado") && tipos.has("online") && tipos.has("competicao"), [...tipos].join(","));
  assert.ok(m.every((x) => x.dia <= ate), "nada do futuro");
  assert.equal(new Set(m.map((x) => x.id)).size, m.length, "ids únicos");
  const n = noticias(save, liga, es, url);
  assert.ok(n.filter((x) => !x.online).length >= 10, "notícias da temporada");
  assert.ok(n.some((x) => x.online), "nota do online a cada ~10");
  assert.ok(n.some((x) => /campeão/.test(x.titulo)), "campeões dos estaduais");
});
