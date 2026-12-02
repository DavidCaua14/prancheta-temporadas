#!/usr/bin/env node
/**
 * Monta elencos reais a partir das escalações de 2026 guardadas por cbf-escalacoes.mjs.
 * Só para clubes que hoje NÃO têm elenco real (só genéricos): o que veio da Wikipédia fica como está.
 *
 * Posição: a súmula só marca o goleiro. Titulares herdam a posição pela camisa (1 GOL, 2 LD, 3/4 ZAG,
 * 5 VOL, 6 LE, 7 PD, 8 MC, 9 ATA, 10 MEI, 11 PE); quem entra no lugar de alguém herda a posição dele.
 * Por isso ficam com pos_exata = 0 (vale o setor), menos goleiros.
 *
 * Uso: node scripts/tp/cbf-elencos.mjs     → data-src/br/jogadores-cbf.csv (+ relatório de clubes sem par)
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("../../", import.meta.url).pathname;
const SRC = join(RAIZ, "data-src/br");
const CACHE = join(RAIZ, "data-src/.cache/cbf");
const SAIDA = "jogadores-cbf.csv";
const FONTE = "cbf.com.br súmulas 2026";
const CAMISA = { 1: "GOL", 2: "LD", 3: "ZAG", 4: "ZAG", 5: "VOL", 6: "LE", 7: "PD", 8: "MC", 9: "ATA", 10: "MEI", 11: "PE" };
const SETOR = { GOL: "G", ZAG: "D", LD: "D", LE: "D", VOL: "M", MC: "M", MEI: "M", PD: "A", PE: "A", ATA: "A" };

const ler = (arq) => {
  const [cab, ...linhas] = readFileSync(join(SRC, arq), "utf8").trim().split("\n");
  const cols = cab.split(";");
  return linhas.filter(Boolean).map((l) => Object.fromEntries(cols.map((c, i) => [c, (l.split(";")[i] ?? "").trim()])));
};
const norm = (s) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\b(saf|s\/a|sa|ltda|f\.?c\.?|e\.?c\.?|s\.?c\.?|a\.?a\.?|futebol|clube|club|esporte|sport|atletico|associacao|sociedade|esportiva|de|do|da)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// ─── clubes do jogo ───
const clubes = readdirSync(SRC)
  .filter((f) => /^clubes-.*\.csv$/.test(f))
  .flatMap(ler);
const reais = new Set(
  readdirSync(SRC)
    .filter((f) => /^jogadores-.*\.csv$/.test(f) && f !== "jogadores-genericos.csv" && f !== SAIDA)
    .flatMap(ler)
    .map((j) => j.clube),
);

// ─── jogos ───
const jogos = readdirSync(CACHE)
  .map((f) => [Number(f.split(".")[0]), JSON.parse(readFileSync(join(CACHE, f), "utf8"))])
  .filter(([, j]) => j.mandante && j.visitante)
  .sort((a, b) => a[0] - b[0]);

// time da CBF → nome (com UF quando aparece) e jogadores
const times = new Map();
for (const [jid, j] of jogos) {
  const posDe = new Map(); // jogador → posição neste jogo
  for (const lado of [j.mandante, j.visitante]) {
    const t = times.get(lado.id) ?? { id: lado.id, nomes: new Set(), ufNome: "", jogadores: new Map(), comps: new Set() };
    t.nomes.add(lado.nome);
    if (j.ufs?.[lado.id]) t.ufNome = j.ufs[lado.id];
    t.comps.add(j.comp);
    for (const [id, camisa, apelido, nome, goleiro, titular] of lado.atletas) {
      const p = t.jogadores.get(id) ?? { id, apelido, nome, jogos: 0, titular: 0, votos: {}, ultimo: 0, goleiro: 0 };
      p.jogos++;
      p.titular += titular;
      p.goleiro += goleiro;
      p.ultimo = Math.max(p.ultimo, jid);
      p.apelido = apelido;
      const pos = goleiro ? "GOL" : titular ? CAMISA[Number(camisa)] : undefined;
      if (pos) {
        p.votos[pos] = (p.votos[pos] ?? 0) + 1;
        posDe.set(id, pos);
      }
      t.jogadores.set(id, p);
    }
    times.set(lado.id, t);
  }
  // substituições: quem entra herda a posição de quem sai
  for (const [sai, entra] of j.subs ?? []) {
    const pos = posDe.get(sai);
    if (!pos) continue;
    for (const t of [times.get(j.mandante.id), times.get(j.visitante.id)]) {
      const p = t?.jogadores.get(entra);
      if (p) p.votos[pos] = (p.votos[pos] ?? 0) + 1;
    }
  }
}

// ─── casa time da CBF com clube do jogo (nome + UF) ───
// nomes da CBF que não batem pelo texto
const APELIDOS = { voltaco: "volta-redonda", "rio branco a c": "rio-branco", abc: "abc", "abc f c": "abc", saojoseense: "sao-joseense", "o higgins sadp": "o-higgins", "rivadavia villa maria": "independiente-rivadavia", "santa fe corporacion desportiva": "santa-fe", "l d u quito": "ldu-quito", "deportivo la guaira f c": "deportivo-la-guaira", "rosario central afa": "rosario-central", millionarios: "millonarios", barraca: "barracas-central", "ucv": "universidad-central", "ind medellin": "independiente-medellin" };
const porSlug = new Map(clubes.map((c) => [c.id, c]));
const parDe = new Map();
const semPar = [];
const escolhido = new Map(); // clube → { time, nota, jogadores } (um time da CBF por clube: o de nome mais exato)
for (const t of times.values()) {
  const uf = t.ufNome.match(/ - ([A-Z]{2})$/)?.[1];
  const nomes = [...t.nomes, t.ufNome.replace(/ - [A-Z]{2}$/, "")].map(norm).filter(Boolean);
  let melhor = null;
  let nota = 0;
  const apelido = nomes.map((n) => APELIDOS[n]).find(Boolean);
  if (apelido && porSlug.has(apelido)) {
    melhor = porSlug.get(apelido);
    nota = 3;
  } else {
    // só jogos da Conmebol: é estrangeiro; senão, brasileiro (da UF, quando a CBF diz)
    const fora = [...t.comps].every((c) => /CONMEBOL/i.test(c));
    for (const c of clubes.filter((x) => (fora ? x.uf.length === 3 : x.uf.length === 2 && (!uf || x.uf === uf)))) {
      const meus = [norm(c.nome.replace(/-[A-Z]{2}$/, "")), norm(c.wiki ?? ""), norm(c.nome)].filter(Boolean);
      let n = 0;
      if (nomes.some((x) => meus.includes(x))) n = 2;
      else if (nomes.some((x) => meus.some((m) => (x.length >= 4 && m.split(" ").includes(x)) || (m.length >= 4 && x.split(" ").includes(m))))) n = 1;
      if (n > nota || (n === nota && n > 0 && c.nome.length < melhor.nome.length)) {
        melhor = c;
        nota = n;
      }
    }
  }
  if (!melhor) {
    semPar.push(`${[...t.nomes][0]} (${t.ufNome || "?"}; ${[...t.comps].join(", ")})`);
    continue;
  }
  const atual = escolhido.get(melhor.id);
  if (!atual || nota > atual.nota || (nota === atual.nota && t.jogadores.size > atual.n)) escolhido.set(melhor.id, { time: t.id, nota, n: t.jogadores.size });
}
for (const [slug, e] of escolhido) parDe.set(e.time, porSlug.get(slug));

// cada jogador fica no clube em que jogou por último
const dono = new Map();
for (const t of times.values()) for (const p of t.jogadores.values()) if (!dono.has(p.id) || dono.get(p.id).ultimo < p.ultimo) dono.set(p.id, { ultimo: p.ultimo, time: t.id });

const titulo = (s) => (s === s.toUpperCase() && /[A-Z]{3}/.test(s) ? s.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase()) : s);
const linhas = [];
const feitos = [];
for (const t of times.values()) {
  const c = parDe.get(t.id);
  if (!c || reais.has(c.id)) continue;
  const lista = [...t.jogadores.values()].filter((p) => dono.get(p.id)?.time === t.id).sort((a, b) => b.jogos - a.jogos || b.titular - a.titular);
  if (lista.length < 11) continue;
  const usados = new Set();
  for (const p of lista.slice(0, 30)) {
    let nome = titulo(p.apelido.replace(/^\d+\s*-\s*/, "").trim());
    const completo = p.nome.replace(/^\d+\s*-\s*/, "").trim();
    if (!nome || usados.has(nome)) nome = titulo(completo.split(" ").slice(0, 2).join(" "));
    if (usados.has(nome)) continue;
    usados.add(nome);
    const votos = Object.entries(p.votos).sort((a, b) => b[1] - a[1]);
    let pos = p.goleiro ? "GOL" : votos[0]?.[0];
    // reserva que nunca entrou: posição por exclusão (o que falta no elenco)
    if (!pos) pos = ["ZAG", "VOL", "MC", "ATA", "LD", "LE", "PD", "PE", "MEI"][linhas.length % 9];
    const PAIS = { ARG: "AR", URU: "UY", PAR: "PY", CHI: "CL", COL: "CO", PER: "PE", EQU: "EC", BOL: "BO", VEN: "VE" };
    linhas.push([c.id, nome, pos, "", PAIS[c.uf] ?? "BR", "", "", "", "", FONTE, pos === "GOL" ? 1 : 0].join(";"));
  }
  feitos.push(`${c.nome} (${Math.min(30, lista.length)})`);
}
void SETOR;
writeFileSync(join(SRC, SAIDA), ["clube;nome;posicao;nascimento;nacionalidade;pe;ovr;pot;numero;fonte;pos_exata", ...linhas].join("\n") + "\n");
console.log(`${jogos.length} jogos lidos, ${times.size} times.`);
console.log(`Elenco real (CBF) para ${feitos.length} clubes que só tinham genéricos: ${feitos.join(", ")}`);
console.log(`Times da CBF sem par no jogo (${semPar.length}): ${semPar.join("; ")}`);
