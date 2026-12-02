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
import { POSICOES, estimarNotas, idadeEm } from "../../lib/tp/data/rate.ts";

const VERSAO = 2;
const TEMPORADA = 2026;
const RAIZ = new URL("../../", import.meta.url).pathname;
const SRC = join(RAIZ, "data-src/br");
const OUT = join(RAIZ, `public/tp/data/real@${VERSAO}`);
const IDS = join(SRC, "ids.json");
const IDS_JOG = join(SRC, "ids-jogadores.json");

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
  // divisao vazia = clube sem série nacional (só estadual/copas, ou estrangeiro)
  if (o.divisao && !idsComp.has(o.divisao)) erros.push(`${o.id}: competição desconhecida "${o.divisao}"`);
  if (!/^[A-Z0-9]{3}$/.test(o.sigla)) erros.push(`${o.id}: sigla inválida "${o.sigla}"`);
  const rep = Number(o.reputacao);
  if (!(rep >= 0 && rep <= 100)) erros.push(`${o.id}: reputação inválida "${o.reputacao}"`);
  if (o.escudo && !existsSync(join(RAIZ, "public/crests", `${o.escudo}-128.webp`))) erros.push(`${o.id}: escudo não encontrado "${o.escudo}"`);
  if (!o.escudo) avisos.push(o.nome);
  // [id, nome, sigla, competição, cor1, cor2, capacidade, reputação, uf, cidade, estádio, escudo]
  return [ids[o.id], o.nome, o.sigla, o.divisao, cor(o.cor1, "#e8e2d0"), cor(o.cor2, "#1b1038"), Number(o.capacidade) || 0, rep, o.uf, o.cidade, o.estadio, o.escudo];
});

for (const c of competicoes.filter((x) => x.categoria === "nacional" || !x.categoria)) {
  const n = clubes.filter((o) => o.divisao === c.id).length;
  if (c.teams && n !== c.teams) erros.push(`${c.id}: a planilha tem ${n} clubes, o formato pede ${c.teams}`);
}

// ─── jogadores ───
// planilhas jogadores-*.csv: clube;nome;posicao;nascimento;nacionalidade;pe;ovr;pot;numero;fonte
const idsJog = existsSync(IDS_JOG) ? JSON.parse(readFileSync(IDS_JOG, "utf8")) : {};
let proxJog = Math.max(100000, ...Object.values(idsJog)) + 1;
const clubePorSlug = new Map(clubes.map((o) => [o.id, o]));
const linhasJog = [];
const porClube = new Map();
const semIdade = [];
const vistosJog = new Set();
for (const arq of readdirSync(SRC).filter((f) => /^jogadores-.*\.csv$/.test(f)).sort()) {
  const [cab, ...linhas] = readFileSync(join(SRC, arq), "utf8").trim().split("\n");
  const cols = cab.split(";");
  for (const [n, l] of linhas.entries()) {
    if (!l.trim()) continue;
    const o = Object.fromEntries(cols.map((c, i) => [c, (l.split(";")[i] ?? "").trim()]));
    const onde = `${arq}:${n + 2}`;
    const clube = clubePorSlug.get(o.clube);
    if (!clube) {
      erros.push(`${onde}: clube desconhecido "${o.clube}"`);
      continue;
    }
    if (!o.nome) erros.push(`${onde}: sem nome`);
    if (!POSICOES.includes(o.posicao)) erros.push(`${onde}: posição "${o.posicao}" (use ${POSICOES.join(", ")})`);
    if (o.nascimento && !/^\d{4}(-\d{2}-\d{2})?$/.test(o.nascimento)) erros.push(`${onde}: nascimento "${o.nascimento}" (use AAAA-MM-DD ou AAAA)`);
    // homônimos no mesmo clube sem data: a 2ª ocorrência ganha "#2" (os ids que já existiam não mudam)
    let chave = `${o.clube}|${o.nome}|${o.nascimento}`;
    for (let k = 2; vistosJog.has(chave); k++) chave = `${o.clube}|${o.nome}|${o.nascimento}#${k}`;
    vistosJog.add(chave);
    if (!(chave in idsJog)) idsJog[chave] = proxJog++;
    const id = idsJog[chave];
    let idade = idadeEm(o.nascimento || "", TEMPORADA);
    if (!idade) {
      semIdade.push(`${o.nome} (${o.clube})`);
      idade = 26;
    }
    const est = estimarNotas(id, clube.nivel || clube.divisao, idade, Number(clube.reputacao));
    const ovr = Number(o.ovr) || est.ovr;
    const pot = Math.max(ovr, Number(o.pot) || est.pot);
    porClube.set(o.clube, (porClube.get(o.clube) ?? 0) + 1);
    // [id, clube, nome, nascimento, posição, pé, nacionalidade, geral, potencial, número, posição exata (1/0)]
    linhasJog.push([id, ids[o.clube], o.nome, o.nascimento || "", o.posicao, o.pe || "D", (o.nacionalidade || "BR").toUpperCase(), ovr, pot, Number(o.numero) || 0, o.pos_exata === "0" ? 0 : 1]);
  }
}

if (erros.length) {
  console.error(`Pacote NÃO gerado. ${erros.length} erro(s):\n- ${erros.join("\n- ")}`);
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
writeFileSync(IDS, JSON.stringify(ids, null, 1) + "\n");
writeFileSync(IDS_JOG, JSON.stringify(idsJog, null, 1) + "\n");
// grupos reais (Série D): data-src/br/grupos-<série>.json → ids numéricos na competição
for (const c of competicoes) {
  const arq = join(SRC, `grupos-${c.id.split("-")[1]}.json`);
  if (!existsSync(arq)) continue;
  const g = JSON.parse(readFileSync(arq, "utf8"));
  c.groupsList = Object.values(g).map((lista) => lista.map((slug) => ids[slug]));
  const nos = new Set(c.groupsList.flat());
  const daComp = clubes.filter((o) => o.divisao === c.id);
  if (nos.size !== daComp.length || daComp.some((o) => !nos.has(ids[o.id]))) erros.push(`${c.id}: grupos não batem com a planilha de clubes`);
}
if (erros.length) {
  console.error(`Pacote NÃO gerado. ${erros.length} erro(s):\n- ${erros.join("\n- ")}`);
  process.exit(1);
}

// campeonatos por fases: troca os ids-texto dos clubes pelos números do pacote
const num = (slug, onde) => {
  if (!(slug in ids)) erros.push(`${onde}: clube desconhecido "${slug}"`);
  return ids[slug];
};
for (const c of competicoes) {
  if (c.participantes) c.participantes = c.participantes.map((x) => num(x, c.id));
  if (c.entradas) for (const k of Object.keys(c.entradas)) c.entradas[k] = c.entradas[k].map((x) => num(x, `${c.id} entradas ${k}`));
  for (const f of c.fases ?? []) {
    const ficha = (t) => (t.startsWith("#") ? `#${num(t.slice(1), `${c.id} ${f.nome}`)}` : t);
    if (f.pares) f.pares = f.pares.map((p) => p.map(ficha));
    if (f.entram) f.entram = f.entram.map(ficha);
    if (f.gruposFixos) f.gruposFixos = f.gruposFixos.map((g) => g.map((x) => num(x, `${c.id} ${f.nome}`)));
  }
}
if (erros.length) {
  console.error(`Pacote NÃO gerado. ${erros.length} erro(s):\n- ${erros.join("\n- ")}`);
  process.exit(1);
}

const index = {
  id: "real",
  version: VERSAO,
  season: TEMPORADA,
  countries: [{ id: "br", name: "Brasil", file: "br.json" }],
  competitions: competicoes,
};
writeFileSync(join(OUT, "index.json"), JSON.stringify(index));
writeFileSync(join(OUT, "br.json"), JSON.stringify({ clubs: linhasClubes, players: linhasJog }));
console.log(`Pacote real@${VERSAO}: ${linhasClubes.length} clubes e ${linhasJog.length} jogadores em ${OUT}`);
const vazios = clubes.filter((o) => !porClube.get(o.id));
const curtos = clubes.filter((o) => porClube.get(o.id) && porClube.get(o.id) < 18).map((o) => `${o.nome} (${porClube.get(o.id)})`);
console.log(`Clubes sem elenco: ${vazios.length}${curtos.length ? `. Elenco curto (< 18): ${curtos.join(", ")}` : ""}`);
if (semIdade.length) console.log(`Sem nascimento (idade 26 por enquanto, ${semIdade.length}): ${semIdade.slice(0, 20).join(", ")}${semIdade.length > 20 ? "..." : ""}`);
if (avisos.length) console.log(`Sem escudo (${avisos.length}, usam escudo gerado pelas cores): ${avisos.join(", ")}`);
