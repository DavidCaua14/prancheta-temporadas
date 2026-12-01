#!/usr/bin/env node
/**
 * Preenche cor1/cor2 vazias da planilha com as cores do uniforme principal da caixa de
 * informações do clube na Wikipédia (parâmetros corpo1 e calções1). Também guarda o
 * título do artigo, para citar a fonte.
 *
 * Uso: node scripts/tp/wiki-cores.mjs d
 * Pede 50 páginas por vez e espera quando a Wikipédia limita (HTTP 429).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const serie = (process.argv[2] ?? "d").toLowerCase();
const RAIZ = new URL("../../", import.meta.url).pathname;
const CSV = join(RAIZ, "data-src/br", `clubes-${serie}.csv`);
const WIKI = join(RAIZ, "data-src/br/wiki");
const API = "https://pt.wikipedia.org/w/api.php";
const UA = { "User-Agent": "PranchetaTemporadas/0.1 (scripts de dados)" };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(params) {
  const url = `${API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  for (let t = 0; t < 6; t++) {
    const r = await fetch(url, { headers: UA });
    if (r.status === 429 || r.status === 503) {
      const espera = Number(r.headers.get("retry-after")) || 30 * (t + 1);
      console.log(`Wikipédia pediu para esperar ${espera}s...`);
      await dormir(espera * 1000);
      continue;
    }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    await dormir(3000);
    return r.json();
  }
  throw new Error("Wikipédia recusou depois de várias tentativas");
}

async function conteudos(titulos) {
  const out = new Map();
  for (let i = 0; i < titulos.length; i += 50) {
    const lote = titulos.slice(i, i + 50);
    const j = await api({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: lote.join("|") });
    const norm = new Map([...(j.query.normalized ?? []), ...(j.query.redirects ?? [])].map((n) => [n.to, n.from]));
    for (const p of j.query.pages) {
      let pedido = p.title;
      while (norm.has(pedido)) pedido = norm.get(pedido);
      out.set(pedido, { titulo: p.title, texto: p.revisions?.[0]?.slots?.main?.content ?? "" });
    }
  }
  return out;
}

const hex = (v) => {
  const m = (v ?? "").match(/#?([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b/);
  if (!m) return "";
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return `#${h.toLowerCase()}`;
};
const param = (txt, nome) => txt.match(new RegExp(`\\|\\s*${nome}\\s*=\\s*([^|\\n}]*)`))?.[1]?.trim();

// 1) nome do clube na planilha → predefinição {{Futebol X}} → artigo
const wikiSerie = JSON.parse(readFileSync(join(WIKI, `2026-serie-${serie.toUpperCase()}.json`), "utf8")).parse.wikitext;
const ini = wikiSerie.indexOf("== Participantes");
const tab = wikiSerie.slice(wikiSerie.indexOf("{|", ini), wikiSerie.indexOf("\n|}", ini));
const celulas = tab.split("\n|-").slice(1).map((l) => l.trim().replace(/^\|/, "").split("||")[0]);
const predef = celulas.map((c) => c.match(/\{\{Futebol ([^}|]+)/)?.[1]).filter(Boolean);
const links = celulas.map((c) => c.match(/\[\[([^|\]]+)/)?.[1]).filter((x) => x && !/^(Ficheiro|Imagem|File|Arquivo):/i.test(x));

const [cab, ...linhas] = readFileSync(CSV, "utf8").trim().split("\n");
const cols = cab.split(";");
if (!cols.includes("wiki")) cols.push("wiki");
const clubes = linhas.map((l) => Object.fromEntries(cols.map((c, i) => [c, l.split(";")[i] ?? ""])));

const pre = await conteudos(predef.map((p) => `Predefinição:Futebol ${p}`));
const artigoDe = new Map(); // nome do clube (como na planilha) → título do artigo
for (const p of predef) {
  const t = pre.get(`Predefinição:Futebol ${p}`)?.texto ?? "";
  const alvo = [...t.matchAll(/\[\[([^|\]]+)/g)].map((m) => m[1]).find((x) => !/^(Ficheiro|Imagem|File|Arquivo):/i.test(x));
  if (alvo) artigoDe.set(p.replace(/ Futebol$/, "").replace(/ EC$/, "").replace(/ SAF$/, "").trim(), alvo);
}
for (const l of links) artigoDe.set(l, l);
const celulaLink = celulas.map((c) => c.match(/\[\[([^|\]]+)\|([^\]]+)\]\]/)).filter(Boolean);
for (const m of celulaLink) artigoDe.set(m[2].trim(), m[1]);

// 2) artigos → cores do uniforme
const alvos = [...new Set(clubes.map((c) => c.wiki || artigoDe.get(c.nome)).filter(Boolean))];
const arts = await conteudos(alvos);
let preenchidos = 0;
for (const c of clubes) {
  const titulo = c.wiki || artigoDe.get(c.nome);
  if (!titulo) continue;
  const a = arts.get(titulo);
  if (!a) continue;
  c.wiki = a.titulo;
  if (c.cor1) continue;
  const corpo = hex(param(a.texto, "corpo1"));
  const calcao = hex(param(a.texto, "calções1") ?? param(a.texto, "calcoes1"));
  if (corpo) {
    c.cor1 = corpo;
    c.cor2 = calcao && calcao !== corpo ? calcao : corpo === "#ffffff" ? "#1b1038" : "#ffffff";
    preenchidos++;
  }
}

writeFileSync(CSV, [cols.join(";"), ...clubes.map((o) => cols.map((k) => o[k] ?? "").join(";"))].join("\n") + "\n");
const faltam = clubes.filter((c) => !c.cor1).map((c) => c.nome);
console.log(`${preenchidos} clubes com cor. Sem cor (${faltam.length}): ${faltam.join(", ")}`);
