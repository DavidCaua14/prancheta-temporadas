// A simulação rápida (outros jogos) e o motor da partida ao vivo (seu jogo) usam a mesma régua.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Clube, IndicePacote, Jogador } from "@/lib/tp/data/pacote";
import { CONFIANCA_INICIAL, paraDia, type Save } from "@/lib/tp/save/formato";
import { jogar, proximaPartida } from "@/lib/tp/sim/partida";
import { simularPlacar } from "@/lib/tp/temporada/motor";
import { montarLigaDe } from "@/lib/tp/temporada/mundo";

const indice = JSON.parse(readFileSync("public/tp/data/real@1/index.json", "utf8")) as IndicePacote;
const br = JSON.parse(readFileSync("public/tp/data/real@1/br.json", "utf8"));
const clubes: Clube[] = br.clubs.map((c: unknown[]) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], capacidade: c[6], reputacao: c[7], uf: c[8], cidade: c[9], estadio: c[10], escudo: c[11] }));
const jog: Jogador[] = br.players.map((p: unknown[]) => ({ id: p[0], clube: p[1], nome: p[2], nascimento: p[3], posicao: p[4], pe: p[5], nacionalidade: p[6], geral: p[7], potencial: p[8], numero: p[9], ...(p[10] === 0 ? { exata: false } : {}) }));
const mk = (id: number): Save => ({ formato: 7, pacote: { id: "real", versao: 1 }, semente: 3, temporada: 2026, dia: paraDia(2026, 1, 10), tecnico: { nome: "T", nacionalidade: "BR", idade: 40, estilo: 1, reputacao: 0, avatar: { pele: 0, cabelo: 0, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 0 }, atributos: [5, 5, 5, 5, 5, 5, 5] }, cargos: [{ clube: id, inicio: 0, fim: 0, titulos: 0 }], resultados: {}, historico: [], confianca: CONFIANCA_INICIAL, decisoes: [] });

test("vitórias do mandante: rápido e motor ficam a até 12 pontos percentuais um do outro", () => {
  for (const [ca, cb] of [["Flamengo", "Athletico-PR"], ["Flamengo", "Corinthians"], ["ABC", "Treze"], ["Bahia", "Vasco"], ["Treze", "Flamengo"]]) {
    const A = clubes.find((c) => c.nome === ca)!;
    const B = clubes.find((c) => c.nome === cb)!;
    const la = montarLigaDe(mk(A.id), indice, clubes, jog);
    const lb = montarLigaDe(mk(B.id), indice, clubes, jog);
    const pa = proximaPartida(mk(A.id), la)!;
    const pb = proximaPartida(mk(B.id), lb)!;
    const ladoA = pa.meu === 0 ? pa.casa : pa.fora;
    const ladoB = pb.meu === 0 ? pb.casa : pb.fora;
    const fa = la.mundo.ctx.get(A.competicao)!.forca.get(A.id)!;
    const fb = la.mundo.ctx.get(B.competicao)!.forca.get(B.id)!;
    let vm = 0;
    let vr = 0;
    const N = 300;
    for (let k = 0; k < N; k++) {
      const m = jogar({ ...pa, casa: ladoA, fora: { ...ladoB, ai: true }, meu: 0, semente: 500 + k }).score;
      const q = simularPlacar(fa, fb, 900 + k);
      if (m[0] > m[1]) vm++;
      if (q[0] > q[1]) vr++;
    }
    console.log(`${ca} × ${cb}: mandante vence ${Math.round((vm / N) * 100)}% no motor, ${Math.round((vr / N) * 100)}% no rápido`);
    assert.ok(Math.abs(vm - vr) / N <= 0.12, `${ca} × ${cb}`);
  }
});
