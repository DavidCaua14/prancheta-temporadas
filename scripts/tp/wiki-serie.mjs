#!/usr/bin/env node
/**
 * Lê a tabela "Participantes" de uma página da Série (Wikipédia, CC BY-SA) e gera
 * a planilha de clubes para o dono revisar: data-src/br/clubes-<serie>.csv.
 *
 * Uso:
 *   node scripts/tp/wiki-serie.mjs D 2026           (baixa a página e gera a planilha)
 *   node scripts/tp/wiki-serie.mjs D 2026 --local   (usa o JSON já baixado em data-src/br/wiki/)
 *
 * Rodar de novo NÃO apaga revisões: linhas já existentes (mesmo id) mantêm o que o dono editou;
 * só clubes novos entram. Colunas: ver data-src/br/LEIA-ME.md.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [serie = "D", ano = "2026", flag] = process.argv.slice(2);
const RAIZ = new URL("../../", import.meta.url).pathname;
const WIKI = join(RAIZ, "data-src/br/wiki", `${ano}-serie-${serie}.json`);
const CSV = join(RAIZ, "data-src/br", `clubes-${serie.toLowerCase()}.csv`);
const ESCUDOS = join(RAIZ, "public/crests");
const TITULO = `Campeonato Brasileiro de Futebol de ${ano} - Série ${serie}`;
const COLUNAS = ["id", "nome", "sigla", "uf", "cidade", "divisao", "estadio", "capacidade", "reputacao", "cor1", "cor2", "escudo", "classificacao"];

// Reputação (0–100) por divisão: base, mínimo, máximo e peso da posição no ano anterior.
// É só um ponto de partida: o dono ajusta clube a clube na planilha.
const FAIXA = { A: [62, 55, 90, 1.2], B: [44, 38, 60, 0.6], C: [32, 26, 45, 0.5], D: [18, 5, 40, 0] };
const ORDEM_SERIES = "ABCD";

// Nomes de arquivo de escudo que não saem direto do nome do clube.
const ALIAS_ESCUDO = {
  "internacional-rs": "internacional",
  "vila-nova-go": "vila-nova",
  "barra-sc": "barra",
  "floresta-ce": "floresta",
  "guarani-sp": "guarani",
  "sao-luiz-rs": "sao-luiz",
  "red-bull-bragantino": "bragantino",
  "inter-de-limeira": "inter-limeira",
  "ypiranga-de-erechim": "ypiranga-rs",
  america: "america-rj",
  "portuguesa-sp": "portuguesa",
  "ferroviario-ce": "ferroviario",
  "decisao-goiana": "decisao",
  "atletico-ba": "atletico-alagoinhas",
};

async function baixar() {
  const url = `https://pt.wikipedia.org/w/api.php?action=parse&format=json&prop=wikitext&formatversion=2&page=${encodeURIComponent(TITULO)}`;
  let r;
  for (let t = 0; t < 8; t++) {
    r = await fetch(url, { headers: { "User-Agent": "PranchetaTemporadas/0.1 (scripts de dados)" } });
    if (r.status !== 429 && r.status !== 503) break;
    const espera = Number(r.headers.get("retry-after")) || 30 * (t + 1);
    console.log(`Wikipédia pediu para esperar ${espera}s...`);
    await new Promise((ok) => setTimeout(ok, espera * 1000));
  }
  if (!r.ok) throw new Error(`Wikipédia respondeu ${r.status}`);
  const txt = await r.text();
  mkdirSync(join(RAIZ, "data-src/br/wiki"), { recursive: true });
  writeFileSync(WIKI, txt);
  return txt;
}

const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Tira marcação wiki: [[a|b]] → b, {{nowrap|x}} → x, <ref>, <small> etc. */
function limpar(s) {
  let t = s;
  t = t.replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "");
  t = t.replace(/\{\{formatnum:([^}]+)\}\}/g, "$1");
  for (let i = 0; i < 3; i++) t = t.replace(/\{\{(?:nowrap|Nowrap)\|([^{}]*)\}\}/g, "$1");
  t = t.replace(/\{\{BR-[A-Z]{2}b?\}\}/g, "");
  t = t.replace(/\{\{Futebol ([^}|]+)(?:\|[^}]*)?\}\}/g, "$1");
  t = t.replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, "$1");
  t = t.replace(/<[^>]+>/g, "").replace(/'''?/g, "");
  t = t.replace(/^\s*(?:style|align)="[^"]*"\s*\|/, "");
  return t.replace(/\s+/g, " ").trim();
}

function nomeDoClube(celula) {
  const m = celula.match(/\{\{Futebol ([^}|]+)/);
  let n = m ? m[1] : limpar(celula);
  n = n.replace(/ Futebol$/, "").replace(/ EC$/, "").replace(/ SAF$/, "");
  return n.trim();
}

function sigla(nome) {
  const limpo = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
  const [base] = limpo.split("-");
  const palavras = base.split(/\s+/).filter((p) => !["DE", "DA", "DO", "DOS"].includes(p));
  if (palavras.length >= 3) return palavras.map((p) => p[0]).join("").slice(0, 3);
  if (palavras.length === 2) return (palavras[0].slice(0, 2) + palavras[1][0]).slice(0, 3);
  return base.replace(/[^A-Z]/g, "").slice(0, 3).padEnd(3, "X");
}

function reputacao(classificacao, capacidade) {
  const [base, min, max, peso] = FAIXA[serie] ?? FAIXA.D;
  let r = base;
  const pos = classificacao.match(/^(\d+)\.?º/);
  const veio = classificacao.match(/S[ée]rie ([A-D])/)?.[1];
  if (pos && (!veio || veio === serie) && peso) r += Math.round((20 - Number(pos[1])) * peso);
  if (veio && veio !== serie) r += ORDEM_SERIES.indexOf(veio) < ORDEM_SERIES.indexOf(serie) ? 6 : -2; // caiu / subiu
  if (serie === "D") {
    if (/Campe[ãa]o/.test(classificacao)) r += 4;
    if (/Vice/.test(classificacao)) r += 2;
    const rk = classificacao.match(/(\d+)\.?º? colocado do Ranking da CBF/);
    if (rk) r += Math.max(0, Math.round((130 - Number(rk[1])) / 10));
  }
  if (capacidade >= 45000) r += 4;
  else if (capacidade >= 30000) r += 2;
  else if (capacidade >= 15000 && serie === "D") r += 1;
  return Math.max(min, Math.min(max, r));
}

function escudo(id) {
  // não tira a sigla do estado (ex.: "porto-ba" → "porto" pegaria o FC Porto): use ALIAS_ESCUDO
  for (const c of [ALIAS_ESCUDO[id], id]) {
    if (c && existsSync(join(ESCUDOS, `${c}-128.webp`))) return c;
  }
  return "";
}

function lerCsv(arq) {
  if (!existsSync(arq)) return new Map();
  const [cab, ...linhas] = readFileSync(arq, "utf8").trim().split("\n");
  const cols = cab.split(";");
  return new Map(
    linhas.map((l) => {
      const v = l.split(";");
      const o = Object.fromEntries(cols.map((c, i) => [c, v[i] ?? ""]));
      return [o.id, o];
    }),
  );
}

const txt = flag === "--local" ? readFileSync(WIKI, "utf8") : await baixar();
const wiki = JSON.parse(txt).parse.wikitext;
const ini = wiki.indexOf("== Participantes");
const tab = wiki.slice(wiki.indexOf("{|", ini), wiki.indexOf("\n|}", ini));
const linhas = tab.split("\n|-").slice(1).filter((l) => !l.trim().startsWith("!"));

const antigos = lerCsv(CSV);
const saida = new Map(antigos);
let novos = 0;
for (const l of linhas) {
  const c = l.trim().replace(/^\|/, "").split("||");
  if (c.length < 6) continue;
  const nome = nomeDoClube(c[0]);
  const id = slug(nome);
  if (saida.has(id)) continue;
  const capacidade = Number(limpar(c[5]).replace(/\D/g, "")) || 0;
  const classificacao = limpar(c[3]);
  saida.set(id, {
    id,
    nome,
    sigla: sigla(nome),
    uf: limpar(c[2]).slice(-2),
    cidade: limpar(c[1]),
    divisao: `br-${serie.toLowerCase()}`,
    estadio: limpar(c[4]),
    capacidade: String(capacidade),
    reputacao: String(reputacao(classificacao, capacidade)),
    cor1: "",
    cor2: "",
    escudo: escudo(id),
    classificacao: classificacao.replace(/;/g, ","),
  });
  novos++;
}

const ordem = [...saida.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
writeFileSync(CSV, [COLUNAS.join(";"), ...ordem.map((o) => COLUNAS.map((k) => String(o[k] ?? "").replace(/;/g, ",")).join(";"))].join("\n") + "\n");
const semEscudo = ordem.filter((o) => !o.escudo).map((o) => o.nome);
console.log(`${CSV}: ${ordem.length} clubes (${novos} novos). Sem escudo (${semEscudo.length}): ${semEscudo.join(", ")}`);
