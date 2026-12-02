#!/usr/bin/env node
/**
 * Depois do build: lista os arquivos de .next/static para o service worker guardar na instalação
 * (assim o jogo abre sem internet mesmo em telas que a pessoa ainda não visitou).
 * Saída: public/tp/precache.json
 */
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ = new URL("../", import.meta.url).pathname;
const STATIC = join(RAIZ, ".next/static");
const arquivos = [];
const andar = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) andar(p);
    else arquivos.push(`/_next/static/${relative(STATIC, p).split("\\").join("/")}`);
  }
};
andar(STATIC);
writeFileSync(join(RAIZ, "public/tp/precache.json"), JSON.stringify({ arquivos }));
console.log(`precache: ${arquivos.length} arquivos estáticos`);
