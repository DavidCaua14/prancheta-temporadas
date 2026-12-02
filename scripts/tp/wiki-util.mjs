/**
 * Ajudantes para ler a Wikipédia com calma (espera quando pedem, cache em data-src/.cache).
 * Uso nos scripts: import { wikitext, html, pedir } from "./wiki-util.mjs";
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("../../", import.meta.url).pathname;
const CACHE = join(RAIZ, "data-src/.cache/wiki");
mkdirSync(CACHE, { recursive: true });
const UA = { "User-Agent": "PranchetaTemporadas/0.1 (scripts de dados)" };
export const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

let ultimo = 0;
/** GET/POST com espera entre pedidos e nova tentativa em 429/5xx. */
export async function pedir(url, opcoes = {}, tipo = "json") {
  for (let t = 0; t < 10; t++) {
    const falta = ultimo + 1200 - Date.now();
    if (falta > 0) await dormir(falta);
    ultimo = Date.now();
    let r;
    try {
      r = await fetch(url, { ...opcoes, headers: { ...UA, ...(opcoes.headers ?? {}) } });
    } catch (e) {
      console.log(`rede: ${e.message}; tentando de novo...`);
      await dormir(5000 * (t + 1));
      continue;
    }
    const corpo = await r.text();
    if ([429, 502, 503, 504].includes(r.status) || corpo.startsWith("You are making too many requests")) {
      const espera = Number(r.headers.get("retry-after")) || 20 * (t + 1);
      console.log(`Pediram para esperar ${espera}s...`);
      await dormir(espera * 1000);
      continue;
    }
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status} em ${url.slice(0, 100)}`);
    return tipo === "json" ? JSON.parse(corpo) : corpo;
  }
  throw new Error("recusado depois de várias tentativas");
}

function comCache(chave, fazer) {
  const arq = join(CACHE, createHash("sha1").update(chave).digest("hex") + ".json");
  if (existsSync(arq)) return Promise.resolve(JSON.parse(readFileSync(arq, "utf8")));
  return fazer().then((v) => {
    writeFileSync(arq, JSON.stringify(v));
    return v;
  });
}

/** Wikitexto de um artigo (segue redirecionamentos). null se não existe. */
export function wikitext(titulo, lang = "pt") {
  return comCache(`wt:${lang}:${titulo}`, async () => {
    const u = `https://${lang}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(titulo)}&prop=wikitext&redirects=1&format=json&formatversion=2`;
    const j = await pedir(u);
    if (!j || j.error) return null;
    return { titulo: j.parse.title, texto: j.parse.wikitext };
  });
}

/** HTML renderizado de um artigo (tabelas com predefinições já expandidas). */
export function html(titulo, lang = "pt") {
  return comCache(`html:${lang}:${titulo}`, async () => {
    const u = `https://${lang}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(titulo)}&prop=text&redirects=1&format=json&formatversion=2`;
    const j = await pedir(u);
    if (!j || j.error) return null;
    return { titulo: j.parse.title, texto: j.parse.text };
  });
}

/** Busca artigos pelo texto. */
export function buscar(q, lang = "pt", n = 10) {
  return comCache(`busca:${lang}:${n}:${q}`, async () => {
    const u = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=${n}&format=json&formatversion=2`;
    const j = await pedir(u);
    return (j?.query?.search ?? []).map((x) => x.title);
  });
}
