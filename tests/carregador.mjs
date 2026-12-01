// Faz o Node rodar os .ts do projeto nos testes: resolve "@/..." e imports sem extensão.
import { existsSync } from "node:fs";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = fileURLToPath(new URL("../", import.meta.url));
register(
  "data:text/javascript," +
    encodeURIComponent(`
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
const RAIZ = ${JSON.stringify(RAIZ)};
export async function resolve(esp, ctx, next) {
  let alvo = null;
  if (esp.startsWith("@/")) alvo = RAIZ + esp.slice(2);
  else if ((esp.startsWith("./") || esp.startsWith("../")) && ctx.parentURL && !/\\.[cm]?[jt]s$/.test(esp)) alvo = fileURLToPath(new URL(esp, ctx.parentURL));
  if (alvo) for (const ext of ["", ".ts", ".tsx", "/index.ts"]) if (existsSync(alvo + ext) && !(ext === "" && !/\\.[cm]?[jt]sx?$/.test(alvo))) return next(pathToFileURL(alvo + ext).href, ctx);
  return next(esp, ctx);
}`),
  pathToFileURL("./"),
);
void existsSync;
