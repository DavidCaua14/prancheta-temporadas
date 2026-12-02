#!/usr/bin/env node
/**
 * Escalações reais de 2026 a partir das páginas de jogo do site da CBF (cbf.com.br): titulares, reservas,
 * número da camisa e substituições de cada time. Serve para montar o elenco real de clubes pequenos
 * que não têm elenco na Wikipédia.
 *
 * Uso: node scripts/tp/cbf-escalacoes.mjs [de] [até]
 * Guarda um resumo de cada jogo em data-src/.cache/cbf/<id>.json (só competições profissionais masculinas),
 * e um marcador vazio para os outros, para não pedir de novo.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("../../", import.meta.url).pathname;
const CACHE = join(RAIZ, "data-src/.cache/cbf");
mkdirSync(CACHE, { recursive: true });
const DE = Number(process.argv[2] ?? 831850);
const ATE = Number(process.argv[3] ?? 835600);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const PRO = /^(Série [ABCD]|Profissional)$/;

async function pagina(id) {
  for (let t = 0; t < 5; t++) {
    try {
      const r = await fetch(`https://www.cbf.com.br/futebol-brasileiro/jogos/x/x/2026/x/${id}`, { headers: { "User-Agent": "Mozilla/5.0 (PranchetaTemporadas; dados de elencos)" } });
      if (r.status === 404) return "";
      if (r.status === 429) {
        await dormir(10000 * (t + 1));
        continue;
      }
      // a CBF responde 500 para jogo que não existe: tenta mais uma vez e desiste
      if (r.status >= 500) {
        if (t >= 1) return "";
        await dormir(3000);
        continue;
      }
      return (await r.text()).replace(/\\"/g, '"');
    } catch {
      await dormir(5000 * (t + 1));
    }
  }
  return "";
}

/** Objeto JSON que começa em `i` (contando chaves). */
function objeto(s, i) {
  let n = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === "{") n++;
    else if (s[k] === "}" && --n === 0) return s.slice(i, k + 1);
  }
  return null;
}

let feitos = 0;
let uteis = 0;
for (let id = DE; id <= ATE; id++) {
  const arq = join(CACHE, `${id}.json`);
  if (existsSync(arq)) continue;
  const s = await pagina(id);
  const c = s.match(/"campeonato":\{"nome":"([^"]+)","id":"(\d+)","nome_categoria":"([^"]*)","ano":"(\d+)"/);
  let resumo = {};
  if (c && c[4] === "2026" && PRO.test(c[3]) && !/Feminino/i.test(c[1])) {
    const lado = (chave) => {
      const i = s.indexOf(`"${chave}":{"id"`);
      if (i < 0) return null;
      try {
        const o = JSON.parse(objeto(s, i + chave.length + 3));
        return { id: o.id, nome: o.nome, gols: o.gols, atletas: (o.atletas ?? []).map((a) => [a.id, a.numero_camisa, a.apelido, a.nome, a.goleiro === "true" ? 1 : 0, a.entrou_jogando === "true" ? 1 : 0]) };
      } catch {
        return null;
      }
    };
    // nomes com UF ("Ji-paraná - RO") aparecem nos registros de gols e cartões
    const ufs = {};
    for (const m of s.matchAll(/"clube":"([^"]+)","clube_id":"(\d+)"/g)) ufs[m[2]] = m[1];
    const subs = [...s.matchAll(/"codigo_jogador_saiu":"(\d+)","codigo_jogador_entrou":"(\d+)"/g)].map((m) => [m[1], m[2]]);
    resumo = { comp: `${c[1]} ${c[3]}`, compId: c[2], mandante: lado("mandante"), visitante: lado("visitante"), ufs, subs };
    uteis++;
  }
  writeFileSync(arq, JSON.stringify(resumo));
  if (++feitos % 100 === 0) console.log(`${id}: ${feitos} lidos, ${uteis} jogos profissionais`);
  await dormir(350);
}
console.log(`Fim: ${feitos} lidos, ${uteis} jogos profissionais de 2026`);
