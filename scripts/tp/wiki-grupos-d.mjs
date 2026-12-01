#!/usr/bin/env node
/**
 * Grupos reais da primeira fase da Série D 2026 (16 predefinições "Tabela ... Grupo A1..A16", Wikipédia, CC BY-SA)
 * → data-src/br/grupos-d.json  ({ "A1": ["nacional-am", ...], ... })
 *
 * Uso: NODE_USE_ENV_PROXY=1 node scripts/tp/wiki-grupos-d.mjs [--local]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("../../", import.meta.url).pathname;
const BRUTO = join(RAIZ, "data-src/br/wiki/2026-serie-D-grupos.json");
const SAIDA = join(RAIZ, "data-src/br/grupos-d.json");
const CSV = join(RAIZ, "data-src/br/clubes-d.csv");

const titulos = Array.from({ length: 16 }, (_, i) => `Predefinição:Tabela do Campeonato Brasileiro da Série D de 2026 - Grupo A${i + 1}`);

async function baixar() {
  const url = `https://pt.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "revisions", rvprop: "content", rvslots: "main", titles: titulos.join("|") })}`;
  for (let t = 0; t < 10; t++) {
    const r = await fetch(url, { headers: { "User-Agent": "PranchetaTemporadas/0.1 (scripts de dados)" } });
    if ([429, 502, 503, 504].includes(r.status)) {
      const espera = Number(r.headers.get("retry-after")) || 30 * (t + 1);
      console.log(`Wikipédia pediu para esperar ${espera}s...`);
      await new Promise((ok) => setTimeout(ok, espera * 1000));
      continue;
    }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const txt = await r.text();
    writeFileSync(BRUTO, txt);
    return txt;
  }
  throw new Error("Wikipédia recusou");
}

const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const nomeDoClube = (n) => n.replace(/ Futebol$/, "").replace(/ EC$/, "").replace(/ SAF$/, "").trim();

const txt = process.argv.includes("--local") && existsSync(BRUTO) ? readFileSync(BRUTO, "utf8") : await baixar();
const paginas = JSON.parse(txt).query.pages;
const ids = new Set(
  readFileSync(CSV, "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((l) => l.split(";")[0]),
);

const grupos = {};
const faltou = [];
for (const p of paginas) {
  const g = p.title.match(/Grupo (A\d+)$/)?.[1];
  const texto = p.revisions?.[0]?.slots?.main?.content ?? "";
  // nomes dos times: name_XXX = {{Futebol Nome}} (Módulo:Sports table)
  const nomes = [...texto.matchAll(/\|\s*name_[A-Za-z0-9_]+\s*=\s*(?:\{\{nowrap\|)?\{\{Futebol ([^}|]+)/g)].map((m) => slug(nomeDoClube(m[1])));
  grupos[g] = nomes.filter((n) => ids.has(n));
  for (const n of nomes) if (!ids.has(n)) faltou.push(`${g}: ${n}`);
}
const ordenado = Object.fromEntries(Object.entries(grupos).sort((a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1))));
writeFileSync(SAIDA, JSON.stringify(ordenado, null, 1) + "\n");
const tamanhos = Object.entries(ordenado).map(([g, l]) => `${g}:${l.length}`);
console.log(`Grupos: ${tamanhos.join(" ")}`);
if (faltou.length) console.log(`Nomes que não bateram com a planilha: ${faltou.join(", ")}`);
