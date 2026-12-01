#!/usr/bin/env node
/**
 * Gera o pacote de dados do jogo a partir das planilhas revisadas pelo dono (spec, seção 8.5):
 *   data-src/br/clubes-*.csv + data-src/br/competicoes.json
 *     → public/tp/data/real@<versão>/index.json e br.json
 * Ids numéricos estáveis em data-src/br/ids.json (nunca reaproveita um id).
 * Valida: ids únicos, todo clube numa competição existente, escudo existente (ou vazio = escudo gerado).
 *
 * Uso: node scripts/tp/build-pack.mjs
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const VERSAO = 1;
const TEMPORADA = 2026;
const RAIZ = new URL("../../", import.meta.url).pathname;
const SRC = join(RAIZ, "data-src/br");
const OUT = join(RAIZ, `public/tp/data/real@${VERSAO}`);
const IDS = join(SRC, "ids.json");

const erros = [];
const avisos = [];

const competicoes = JSON.parse(readFileSync(join(SRC, "competicoes.json"), "utf8"));
const idsComp = new Set(competicoes.map((c) => c.id));

const ids = existsSync(IDS) ? JSON.parse(readFileSync(IDS, "utf8")) : {};
let proximo = Math.max(100, ...Object.values(ids)) + 1;

const clubes = [];
for (const arq of readdirSync(SRC).filter((f) => /^clubes-.*\.csv$/.test(f)).sort()) {
  const [cab, ...linhas] = readFileSync(join(SRC, arq), "utf8").trim().split("\n");
  const cols = cab.split(";");
  for (const l of linhas) {
    const o = Object.fromEntries(cols.map((c, i) => [c, (l.split(";")[i] ?? "").trim()]));
    if (!o.id) continue;
    if (!(o.id in ids)) ids[o.id] = proximo++;
    clubes.push(o);
  }
}

const vistos = new Set();
const cor = (v, padrao) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : padrao);
const linhasClubes = clubes.map((o) => {
  if (vistos.has(o.id)) erros.push(`clube repetido: ${o.id}`);
  vistos.add(o.id);
  if (!idsComp.has(o.divisao)) erros.push(`${o.id}: competição desconhecida "${o.divisao}"`);
  if (!/^[A-Z0-9]{3}$/.test(o.sigla)) erros.push(`${o.id}: sigla inválida "${o.sigla}"`);
  const rep = Number(o.reputacao);
  if (!(rep >= 0 && rep <= 100)) erros.push(`${o.id}: reputação inválida "${o.reputacao}"`);
  if (o.escudo && !existsSync(join(RAIZ, "public/crests", `${o.escudo}-128.webp`))) erros.push(`${o.id}: escudo não encontrado "${o.escudo}"`);
  if (!o.escudo) avisos.push(o.nome);
  // [id, nome, sigla, competição, cor1, cor2, capacidade, reputação, uf, cidade, estádio, escudo]
  return [ids[o.id], o.nome, o.sigla, o.divisao, cor(o.cor1, "#e8e2d0"), cor(o.cor2, "#1b1038"), Number(o.capacidade) || 0, rep, o.uf, o.cidade, o.estadio, o.escudo];
});

for (const c of competicoes) {
  const n = clubes.filter((o) => o.divisao === c.id).length;
  if (c.teams && n !== c.teams) erros.push(`${c.id}: a planilha tem ${n} clubes, o formato pede ${c.teams}`);
}

if (erros.length) {
  console.error(`Pacote NÃO gerado. ${erros.length} erro(s):\n- ${erros.join("\n- ")}`);
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
writeFileSync(IDS, JSON.stringify(ids, null, 1) + "\n");
const index = {
  id: "real",
  version: VERSAO,
  season: TEMPORADA,
  countries: [{ id: "br", name: "Brasil", file: "br.json" }],
  competitions: competicoes,
};
writeFileSync(join(OUT, "index.json"), JSON.stringify(index));
writeFileSync(join(OUT, "br.json"), JSON.stringify({ clubs: linhasClubes, players: [] }));
console.log(`Pacote real@${VERSAO}: ${linhasClubes.length} clubes em ${OUT}`);
if (avisos.length) console.log(`Sem escudo (${avisos.length}, usam escudo gerado pelas cores): ${avisos.join(", ")}`);
