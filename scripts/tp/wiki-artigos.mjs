#!/usr/bin/env node
/**
 * Baixa o texto (wikitext) dos artigos dos clubes da planilha (coluna `wiki`) para um cache local,
 * para os outros scripts lerem sem rede. 50 artigos por pedido; espera quando a Wikipédia limita.
 *
 * Uso: NODE_USE_ENV_PROXY=1 node scripts/tp/wiki-artigos.mjs d
 * Saída: data-src/.cache/wiki-<serie>.json  (fora do git)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const serie = (process.argv[2] ?? "d").toLowerCase();
const RAIZ = new URL("../../", import.meta.url).pathname;
const CSV = join(RAIZ, "data-src/br", `clubes-${serie}.csv`);
const CACHE = join(RAIZ, "data-src/.cache");
const UA = { "User-Agent": "PranchetaTemporadas/0.1 (scripts de dados)" };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(params) {
  const url = `https://pt.wikipedia.org/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  for (let t = 0; t < 8; t++) {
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

const [cab, ...linhas] = readFileSync(CSV, "utf8").trim().split("\n");
const cols = cab.split(";");
const iw = cols.indexOf("wiki");
const titulos = [...new Set(linhas.map((l) => l.split(";")[iw]).filter(Boolean))];

const out = {};
for (let i = 0; i < titulos.length; i += 50) {
  const j = await api({ action: "query", prop: "revisions", rvprop: "content|timestamp", rvslots: "main", titles: titulos.slice(i, i + 50).join("|") });
  for (const p of j.query.pages) out[p.title] = { texto: p.revisions?.[0]?.slots?.main?.content ?? "", revisao: p.revisions?.[0]?.timestamp ?? "" };
  console.log(`${Object.keys(out).length}/${titulos.length} artigos`);
}
mkdirSync(CACHE, { recursive: true });
writeFileSync(join(CACHE, `wiki-${serie}.json`), JSON.stringify(out));
console.log(`Cache: data-src/.cache/wiki-${serie}.json`);
