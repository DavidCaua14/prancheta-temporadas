#!/usr/bin/env node
/**
 * Elencos reais a partir da Wikipédia em inglês (seção "Current squad", CC BY-SA) + Wikidata (CC0)
 * para nascimento, nacionalidade e posição detalhada.
 *
 * Uso: NODE_USE_ENV_PROXY=1 node scripts/tp/wiki-elencos.mjs [--local]
 *   --local  usa o cache (data-src/.cache) em vez de baixar de novo.
 *
 * Grava data-src/br/jogadores-<série>.csv. Rodar de novo troca SÓ as linhas com fonte "wikipedia-en"
 * dos clubes que têm elenco na Wikipédia; linhas que o dono escreveu (outra fonte) ficam.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LOCAL = process.argv.includes("--local");
// --so=estaduais,sul-americanos: só essas planilhas (as outras ficam como estão)
const SO = process.argv.find((a) => a.startsWith("--so="))?.slice(5).split(",") ?? null;
const PREF = SO ? `${SO.join("+")}-` : "";
const RAIZ = new URL("../../", import.meta.url).pathname;
const SRC = join(RAIZ, "data-src/br");
const CACHE = join(RAIZ, "data-src/.cache");
const UA = { "User-Agent": "PranchetaTemporadas/0.1 (scripts de dados)" };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(CACHE, { recursive: true });

async function pedir(url, opcoes = {}) {
  for (let t = 0; t < 8; t++) {
    const r = await fetch(url, { ...opcoes, headers: { ...UA, ...(opcoes.headers ?? {}) } });
    if ([429, 502, 503, 504].includes(r.status)) {
      const espera = Number(r.headers.get("retry-after")) || 30 * (t + 1);
      console.log(`Pediram para esperar ${espera}s...`);
      await dormir(espera * 1000);
      continue;
    }
    if (!r.ok) throw new Error(`HTTP ${r.status} em ${url.slice(0, 80)}`);
    return r.json();
  }
  throw new Error("recusado depois de várias tentativas");
}

const sparql = (q) =>
  pedir("https://query.wikidata.org/sparql", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/sparql-results+json" },
    body: new URLSearchParams({ query: q }),
  }).then((j) => j.results.bindings);

const esc = (s) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
const comCache = async (nome, fazer) => {
  const arq = join(CACHE, nome);
  if (LOCAL && existsSync(arq)) return JSON.parse(readFileSync(arq, "utf8"));
  const v = await fazer();
  writeFileSync(arq, JSON.stringify(v));
  return v;
};

// ─── clubes das planilhas ───
const clubes = [];
for (const arq of readdirSync(SRC).filter((f) => /^clubes-.*\.csv$/.test(f)).sort()) {
  const [cab, ...linhas] = readFileSync(join(SRC, arq), "utf8").trim().split("\n");
  const cols = cab.split(";");
  for (const l of linhas) {
    const o = Object.fromEntries(cols.map((c, i) => [c, (l.split(";")[i] ?? "").trim()]));
    const serie = arq.match(/clubes-(.*)\.csv/)[1];
    if (o.id && o.wiki && (!SO || SO.includes(serie))) clubes.push({ ...o, serie });
  }
}

// ─── 1) artigo em inglês de cada clube (pela ligação do Wikidata) ───
const titulosEn = await comCache(`${PREF}en-titulos.json`, async () => {
  const out = {};
  for (let i = 0; i < clubes.length; i += 80) {
    const vals = clubes
      .slice(i, i + 80)
      .map((c) => `("${c.id}" "${esc(c.wiki)}"@pt)`)
      .join(" ");
    const b = await sparql(`SELECT ?id ?en ?c WHERE { VALUES (?id ?nome) { ${vals} }
      ?a schema:about ?c; schema:isPartOf <https://pt.wikipedia.org/>; schema:name ?nome.
      ?e schema:about ?c; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?en. }`);
    for (const x of b) {
      out[x.id.value] = x.en.value;
      out[`qid:${x.id.value}`] = x.c.value.split("/").pop();
    }
    await dormir(2000);
  }
  return out;
});

// ─── 2) texto dos artigos em inglês ───
const artigos = await comCache(`${PREF}en-artigos.json`, async () => {
  const out = {};
  const titulos = [...new Set(Object.values(titulosEn))];
  for (let i = 0; i < titulos.length; i += 50) {
    const j = await pedir(
      `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "revisions", rvprop: "content|timestamp", rvslots: "main", redirects: "1", titles: titulos.slice(i, i + 50).join("|") })}`,
    );
    const norm = new Map([...(j.query.normalized ?? []), ...(j.query.redirects ?? [])].map((n) => [n.to, n.from]));
    for (const p of j.query.pages) {
      let pedido = p.title;
      while (norm.has(pedido)) pedido = norm.get(pedido);
      out[pedido] = { texto: p.revisions?.[0]?.slots?.main?.content ?? "", revisao: p.revisions?.[0]?.timestamp ?? "" };
    }
    console.log(`${Object.keys(out).length}/${titulos.length} artigos em inglês`);
    await dormir(3000);
  }
  return out;
});

// ─── 3) lê "Current squad" ───
const NAC = { BRA: "BR", ARG: "AR", URU: "UY", PAR: "PY", CHI: "CL", COL: "CO", PER: "PE", ECU: "EC", BOL: "BO", VEN: "VE", MEX: "MX", USA: "US", POR: "PT", ESP: "ES", ITA: "IT", FRA: "FR", GER: "DE", ENG: "GB", SCO: "GB", WAL: "GB", NED: "NL", JPN: "JP", ANG: "AO", CRC: "CR", PAN: "PA", HON: "HN", CMR: "CM", NGA: "NG", GHA: "GH", SEN: "SN", CIV: "CI", MOZ: "MZ", BEL: "BE", SUI: "CH", CRO: "HR", SRB: "RS", CPV: "CV", GNB: "GW", HAI: "HT", CAN: "CA", AUS: "AU", KOR: "KR", CHN: "CN", RUS: "RU", UKR: "UA", POL: "PL", ROU: "RO", GRE: "GR", TUR: "TR", MAR: "MA", ALG: "DZ", TUN: "TN", EGY: "EG", RSA: "ZA", ISR: "IL", DEN: "DK", SWE: "SE", NOR: "NO", AUT: "AT", CZE: "CZ", SVK: "SK", SVN: "SI", HUN: "HU", BUL: "BG", IRL: "IE", NZL: "NZ", GUA: "GT", SLV: "SV", DOM: "DO", CUB: "CU", JAM: "JM", TRI: "TT", GUY: "GY", SUR: "SR", STP: "ST", GEQ: "GQ", COD: "CD", CGO: "CG", MLI: "ML", BFA: "BF", GUI: "GN", TOG: "TG", BEN: "BJ", GAB: "GA", ZAM: "ZM", ZIM: "ZW", KEN: "KE", UGA: "UG", TAN: "TZ", ETH: "ET", SUD: "SD", LBR: "LR", SLE: "SL", GAM: "GM", MTN: "MR", NIG: "NE", CHA: "TD", CTA: "CF", RWA: "RW", BDI: "BI", MAD: "MG", MRI: "MU", COM: "KM", LBY: "LY", IRN: "IR", IRQ: "IQ", KSA: "SA", QAT: "QA", UAE: "AE", LIB: "LB", SYR: "SY", JOR: "JO", PLE: "PS", IND: "IN", PAK: "PK", THA: "TH", VIE: "VN", IDN: "ID", MAS: "MY", PHI: "PH", NIR: "GB", ISL: "IS", FIN: "FI", EST: "EE", LVA: "LV", LTU: "LT", BLR: "BY", MDA: "MD", GEO: "GE", ARM: "AM", AZE: "AZ", KAZ: "KZ", UZB: "UZ", ALB: "AL", MKD: "MK", MNE: "ME", BIH: "BA", KOS: "XK", LUX: "LU", CYP: "CY", MLT: "MT", AND: "AD", NCA: "NI", PUR: "PR", BER: "BM", CUW: "CW", ARU: "AW", GLP: "GP", MTQ: "MQ", GUF: "GF" };
// nomes em inglês usados em nat= (a Wikipédia aceita código ou nome do país)
const PAIS_EN = { Brazil: "BR", Argentina: "AR", Uruguay: "UY", Paraguay: "PY", Chile: "CL", Colombia: "CO", Peru: "PE", Ecuador: "EC", Bolivia: "BO", Venezuela: "VE", Mexico: "MX", "United States": "US", Portugal: "PT", Spain: "ES", Italy: "IT", France: "FR", Germany: "DE", England: "GB", Scotland: "GB", Wales: "GB", "Northern Ireland": "GB", Netherlands: "NL", Japan: "JP", Angola: "AO", "Costa Rica": "CR", Panama: "PA", Honduras: "HN", Cameroon: "CM", Nigeria: "NG", Ghana: "GH", Senegal: "SN", "Ivory Coast": "CI", "Côte d'Ivoire": "CI", Mozambique: "MZ", Belgium: "BE", Switzerland: "CH", Croatia: "HR", Serbia: "RS", "Cape Verde": "CV", "Guinea-Bissau": "GW", Haiti: "HT", Canada: "CA", Australia: "AU", "South Korea": "KR", China: "CN", Russia: "RU", Ukraine: "UA", Poland: "PL", Romania: "RO", Greece: "GR", Turkey: "TR", Morocco: "MA", Algeria: "DZ", Tunisia: "TN", Egypt: "EG", "South Africa": "ZA", Israel: "IL", Denmark: "DK", Sweden: "SE", Norway: "NO", Austria: "AT", "Czech Republic": "CZ", Slovakia: "SK", Slovenia: "SI", Hungary: "HU", Bulgaria: "BG", "Republic of Ireland": "IE", Guatemala: "GT", "El Salvador": "SV", "Dominican Republic": "DO", Cuba: "CU", Jamaica: "JM", "Trinidad and Tobago": "TT", Guyana: "GY", Suriname: "SR", "São Tomé and Príncipe": "ST", "Equatorial Guinea": "GQ", "DR Congo": "CD", Mali: "ML", "Burkina Faso": "BF", Guinea: "GN", Togo: "TG", Benin: "BJ", Gabon: "GA", Zambia: "ZM", Zimbabwe: "ZW", Kenya: "KE", Iran: "IR", "Saudi Arabia": "SA", Qatar: "QA", Lebanon: "LB", Palestine: "PS", Albania: "AL", Montenegro: "ME", "Bosnia and Herzegovina": "BA", Georgia: "GE", Armenia: "AM", Nicaragua: "NI", "Puerto Rico": "PR", "East Timor": "TL", Timor: "TL" };
function codigoPais(nat) {
  const v = nat.replace(/\{\{[^}]*\}\}/g, "").trim();
  if (PAIS_EN[v]) return PAIS_EN[v];
  const u = v.toUpperCase();
  if (NAC[u]) return NAC[u];
  if (/^[A-Z]{2}$/.test(u)) return u;
  return "BR";
}
const POS_FS = { GK: "GOL", DF: "ZAG", MF: "MC", FW: "ATA" };

function arg(t, nome) {
  // aceita [[Artigo|Nome]] dentro do valor (o "|" do link não encerra o parâmetro)
  return t.match(new RegExp(`\\|\\s*${nome}\\s*=\\s*((?:\\[\\[[^\\]]*\\]\\]|\\{\\{[^{}]*\\}\\}|[^|}])*)`))?.[1]?.trim() ?? "";
}

/** Só o elenco principal: sem base, emprestados, "outros sob contrato" e reservas. */
function secaoElenco(texto) {
  const m =
    texto.match(/\n(==+)\s*(Current squad|First[- ]team squad|First[- ]team|Current first[- ]team squad|Professional squad|Main squad)\s*\1/i) ??
    texto.match(/\n(==+)\s*(Squad|Current roster|Players|Roster)\s*\1/i);
  if (!m) return "";
  const ini = m.index + m[0].length;
  const resto = texto.slice(ini);
  // termina no próximo título de mesmo nível ou acima, ou num subtítulo de base/empréstimo/reservas
  const nivel = m[1].length;
  const fim = [...resto.matchAll(/\n(=+)\s*([^=\n]+?)\s*\1/g)].find((h) => h[1].length <= nivel || /loan|youth|reserve|academy|under-?\d|u-?\d\d|b team|other players|contract|retired|notable|former/i.test(h[2]));
  return fim ? resto.slice(0, fim.index) : resto;
}

const elencos = {}; // clube → jogadores
const desatualizados = new Set();
for (const c of clubes) {
  const t = titulosEn[c.id];
  const art = t && artigos[t];
  if (!art) continue;
  const sec = secaoElenco(art.texto);
  // elenco marcado como de uma temporada antiga ("2024 season team"): desatualizado, fica de fora
  const anoMarcado = sec.slice(0, 300).match(/(20\d\d)\s+season/i)?.[1];
  if (anoMarcado && Number(anoMarcado) < 2025) {
    console.log(`Elenco desatualizado (${anoMarcado}) ignorado: ${c.nome}`);
    desatualizados.add(c.id);
    continue;
  }
  const jogadores = [];
  for (const m of sec.matchAll(/\{\{\s*(?:Fs player|Football squad player|fs player)\s*\|([^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*)\}\}/gi)) {
    const corpo = `|${m[1]}`;
    // {{Abbr|Curto|Completo}} → Curto; {{sortname|Nome|Sobrenome}} → Nome Sobrenome
    const nomeBruto = arg(corpo, "name")
      .replace(/\{\{\s*abbr\s*\|([^|}]*)\|[^}]*\}\}/gi, "$1")
      .replace(/\{\{\s*sortname\s*\|([^|}]*)\|([^|}]*)(?:\|[^}]*)?\}\}/gi, "$1 $2");
    const link = nomeBruto.match(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/);
    const nome = (link ? (link[2] ?? link[1].replace(/\s*\(.*\)$/, "")) : nomeBruto).replace(/'''?|<[^>]+>|\{\{[^}]*\}\}/g, "").trim();
    if (!nome) continue;
    jogadores.push({
      nome,
      artigo: link ? link[1].trim() : "",
      numero: arg(corpo, "no").replace(/\D/g, ""),
      nacionalidade: codigoPais(arg(corpo, "nat")),
      posicao: POS_FS[arg(corpo, "pos").toUpperCase()] ?? "MC",
    });
  }
  if (jogadores.length) elencos[c.id] = { jogadores, revisao: art.revisao };
}

// ─── 4) Wikidata: nascimento e posição detalhada de quem tem artigo ───
const artigosJog = [...new Set(Object.values(elencos).flatMap((e) => e.jogadores.map((j) => j.artigo).filter(Boolean)))];
const dados = await comCache(`${PREF}en-jogadores.json`, async () => {
  const out = {};
  for (let i = 0; i < artigosJog.length; i += 100) {
    const vals = artigosJog
      .slice(i, i + 100)
      .map((a) => `"${esc(a)}"@en`)
      .join(" ");
    const b = await sparql(`SELECT ?nome ?nasc (GROUP_CONCAT(DISTINCT ?posL; separator="|") AS ?pos) ?pe WHERE {
      VALUES ?nome { ${vals} }
      ?a schema:isPartOf <https://en.wikipedia.org/>; schema:name ?nome; schema:about ?p.
      OPTIONAL { ?p wdt:P569 ?nasc. }
      OPTIONAL { ?p wdt:P413 ?posI. ?posI rdfs:label ?posL. FILTER(lang(?posL) = "en") }
      OPTIONAL { ?p wdt:P552 ?peI. ?peI rdfs:label ?pe. FILTER(lang(?pe) = "en") }
    } GROUP BY ?nome ?nasc ?pe`);
    for (const x of b) out[x.nome.value] = { nasc: x.nasc?.value?.slice(0, 10) ?? "", pos: x.pos?.value ?? "", pe: x.pe?.value ?? "" };
    console.log(`Wikidata: ${Math.min(i + 100, artigosJog.length)}/${artigosJog.length}`);
    await dormir(2000);
  }
  return out;
});

// ─── 4b) quem não tem artigo em inglês: procura no Wikidata pelo nome + vínculo com o mesmo clube ───
const semArtigo = Object.entries(elencos).flatMap(([clube, e]) =>
  e.jogadores.filter((j) => !dados[j.artigo]?.nasc && titulosEn[`qid:${clube}`]).map((j) => [titulosEn[`qid:${clube}`], j.nome]),
);
const porNomeClube = await comCache(`${PREF}wd-nome-clube.json`, async () => {
  const out = {};
  for (let i = 0; i < semArtigo.length; i += 80) {
    const vals = semArtigo
      .slice(i, i + 80)
      .map(([q, n]) => `(wd:${q} "${esc(n)}")`)
      .join(" ");
    const b = await sparql(`SELECT ?c ?n (SAMPLE(?nasc) AS ?d) (GROUP_CONCAT(DISTINCT ?posL; separator="|") AS ?pos) (COUNT(DISTINCT ?p) AS ?k) WHERE {
      VALUES (?c ?n) { ${vals} }
      ?p wdt:P54 ?c; wdt:P569 ?nasc.
      { ?p rdfs:label ?l } UNION { ?p skos:altLabel ?l }
      FILTER(STR(?l) = ?n)
      OPTIONAL { ?p wdt:P413 ?posI. ?posI rdfs:label ?posL. FILTER(lang(?posL) = "en") }
    } GROUP BY ?c ?n`);
    for (const x of b) if (x.k.value === "1") out[`${x.c.value.split("/").pop()}|${x.n.value}`] = { nasc: x.d.value.slice(0, 10), pos: x.pos?.value ?? "", pe: "" };
    console.log(`Wikidata (nome + clube): ${Math.min(i + 80, semArtigo.length)}/${semArtigo.length}`);
    await dormir(2000);
  }
  return out;
});
for (const [clube, e] of Object.entries(elencos))
  for (const j of e.jogadores) {
    const extra = porNomeClube[`${titulosEn[`qid:${clube}`]}|${j.nome}`];
    if (!dados[j.artigo]?.nasc && extra) {
      j.artigo = j.artigo || `wd:${clube}:${j.nome}`;
      dados[j.artigo] = extra;
    }
  }

/** Posição do Wikidata (inglês) → posição do jogo, respeitando o setor da Wikipédia. */
function posicaoFina(setor, rotulos) {
  const r = rotulos.toLowerCase();
  if (setor === "GOL" || /goalkeeper/.test(r)) return "GOL";
  if (setor === "ZAG") {
    if (/right[- ]back|right wing-back/.test(r)) return "LD";
    if (/left[- ]back|left wing-back/.test(r)) return "LE";
    if (/full[- ]back|wing-back/.test(r)) return "LD";
    return "ZAG";
  }
  if (setor === "MC") {
    if (/defensive midfielder|holding/.test(r)) return "VOL";
    if (/attacking midfielder|playmaker/.test(r)) return "MEI";
    if (/left winger|left midfielder/.test(r)) return "PE";
    if (/right winger|right midfielder|winger/.test(r)) return "PD";
    return "MC";
  }
  if (/left winger/.test(r)) return "PE";
  if (/right winger|winger/.test(r)) return "PD";
  return "ATA";
}
const pe = (v) => (/left/i.test(v) ? "E" : /both|ambidex/i.test(v) ? "A" : /right/i.test(v) ? "D" : "");

// ─── 5) grava as planilhas, preservando o que o dono escreveu ───
// pos_exata: 1 = posição detalhada (Wikidata); 0 = só o setor da Wikipédia (defensor/meia/atacante)
const COLS = ["clube", "nome", "posicao", "nascimento", "nacionalidade", "pe", "ovr", "pot", "numero", "fonte", "pos_exata"];
const resumo = [];
for (const serie of [...new Set(clubes.map((c) => c.serie))].sort()) {
  const arq = join(SRC, `jogadores-${serie}.csv`);
  const antigos = existsSync(arq) ? readFileSync(arq, "utf8").trim().split("\n").slice(1).filter(Boolean) : [];
  const daSerie = clubes.filter((c) => c.serie === serie);
  const comElenco = new Set(daSerie.filter((c) => elencos[c.id]).map((c) => c.id));
  // mantém: linhas do dono, e linhas da Wikipédia de clubes que agora não vieram
  const manter = antigos.filter((l) => {
    const v = l.split(";");
    return !(v[9] ?? "").startsWith("wikipedia-en") || (!comElenco.has(v[0]) && !desatualizados.has(v[0]));
  });
  const doDono = new Set(manter.filter((l) => !(l.split(";")[9] ?? "").startsWith("wikipedia-en")).map((l) => l.split(";")[0]));
  const novas = [];
  for (const c of daSerie) {
    const e = elencos[c.id];
    if (!e || doDono.has(c.id)) continue; // clube com elenco do dono: não mexe
    for (const j of e.jogadores) {
      const d = dados[j.artigo] ?? {};
      const exata = j.posicao === "GOL" || Boolean(d.pos) ? 1 : 0;
      novas.push([c.id, j.nome.replace(/;/g, ","), posicaoFina(j.posicao, d.pos ?? ""), d.nasc ?? "", j.nacionalidade, pe(d.pe ?? ""), "", "", j.numero, `wikipedia-en ${e.revisao.slice(0, 10)}`, exata].join(";"));
    }
  }
  writeFileSync(arq, [COLS.join(";"), ...manter, ...novas].join("\n") + "\n");
  resumo.push(`Série ${serie.toUpperCase()}: ${comElenco.size}/${daSerie.length} clubes com elenco na Wikipédia, ${novas.length} jogadores`);
}
console.log(resumo.join("\n"));
const semNasc = Object.values(elencos).flatMap((e) => e.jogadores).filter((j) => !dados[j.artigo]?.nasc).length;
console.log(`Sem nascimento (sem artigo ou sem data no Wikidata): ${semNasc}`);
