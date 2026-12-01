#!/usr/bin/env node
/**
 * Jogadores genéricos para clubes SEM elenco real (e para completar elencos curtos até 22).
 * Nomes brasileiros inventados, sempre os mesmos para cada clube (semente = id do clube).
 *
 * Uso: node scripts/tp/gerar-genericos.mjs
 * Saída: data-src/br/jogadores-genericos.csv (fonte "gerado"). Rodar de novo refaz o arquivo:
 * clube que ganhou elenco real nas outras planilhas perde os genéricos automaticamente.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("../../", import.meta.url).pathname;
const SRC = join(RAIZ, "data-src/br");
const SAIDA = "jogadores-genericos.csv";
const TEMPORADA = 2026;
const MINIMO = 22;

// 24 jogadores: 3 GOL, 4 ZAG, 2 LD, 2 LE, 3 VOL, 2 MC, 2 MEI, 2 PD, 2 PE, 2 ATA
const MOLDE = ["GOL", "GOL", "GOL", "ZAG", "ZAG", "ZAG", "ZAG", "LD", "LD", "LE", "LE", "VOL", "VOL", "VOL", "MC", "MC", "MEI", "MEI", "PD", "PD", "PE", "PE", "ATA", "ATA"];

const NOMES = ["Lucas", "Gabriel", "Matheus", "Pedro", "Rafael", "Gustavo", "Felipe", "Bruno", "Thiago", "Diego", "Rodrigo", "Vinícius", "Caio", "Leonardo", "Guilherme", "André", "Marcos", "Fábio", "Renan", "Igor", "Danilo", "Wesley", "Willian", "Jefferson", "Anderson", "Everton", "Alisson", "Kauã", "Ryan", "Davi", "João", "José", "Carlos", "Luan", "Yuri", "Victor", "Henrique", "Samuel", "Daniel", "Eduardo", "Ramon", "Wellington", "Cristiano", "Douglas", "Alan", "Erick", "Kaio", "Nathan", "Otávio", "Ruan", "Patrick", "Jonathan", "Maicon", "Robson", "Elias", "Moisés", "Arthur", "Breno", "Cauê", "Juan"];
const SOBRENOMES = ["Silva", "Santos", "Oliveira", "Souza", "Lima", "Pereira", "Costa", "Ferreira", "Almeida", "Ribeiro", "Carvalho", "Gomes", "Martins", "Araújo", "Rocha", "Barbosa", "Melo", "Cardoso", "Teixeira", "Moreira", "Nascimento", "Mendes", "Freitas", "Cavalcante", "Dias", "Castro", "Campos", "Rezende", "Nunes", "Moura", "Batista", "Vieira", "Monteiro", "Pinheiro", "Farias", "Tavares", "Brito", "Fonseca", "Siqueira", "Macedo", "Sales", "Queiroz", "Bezerra", "Andrade", "Lopes", "Duarte", "Pires", "Assis"];
const APELIDOS = ["Juninho", "Neto", "Bruninho", "Tiaguinho", "Pedrinho", "Léo", "Dudu", "Rafinha", "Gui", "Biel", "Kaká", "Toninho", "Zé Carlos", "Marquinhos", "Fabinho", "Didi", "Nenê", "Paulinho", "Robinho", "Edu", "Vitinho", "Luizinho", "Careca", "Pelezinho", "Tinga", "Baiano", "Pernambuco", "Bahia", "Cearense", "Potiguar", "Mineiro", "Gaúcho", "Paraíba", "Maranhão", "Goiano", "Capixaba"];

function hash32(t) {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
function rng(s) {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ler = (arq) => {
  const [cab, ...linhas] = readFileSync(join(SRC, arq), "utf8").trim().split("\n");
  const cols = cab.split(";");
  return linhas.filter(Boolean).map((l) => Object.fromEntries(cols.map((c, i) => [c, (l.split(";")[i] ?? "").trim()])));
};

const clubes = readdirSync(SRC)
  .filter((f) => /^clubes-.*\.csv$/.test(f))
  .flatMap(ler);
const reais = readdirSync(SRC)
  .filter((f) => /^jogadores-.*\.csv$/.test(f) && f !== SAIDA)
  .flatMap(ler);
const porClube = new Map();
const posDoClube = new Map();
for (const j of reais) {
  porClube.set(j.clube, (porClube.get(j.clube) ?? 0) + 1);
  const m = posDoClube.get(j.clube) ?? {};
  m[j.posicao] = (m[j.posicao] ?? 0) + 1;
  posDoClube.set(j.clube, m);
}

/** Posições que faltam para o elenco chegar ao molde (e no máximo ao mínimo). */
function faltando(clube, tem) {
  const ja = { ...(posDoClube.get(clube) ?? {}) };
  const out = [];
  for (const pos of MOLDE) {
    if (ja[pos] > 0) ja[pos]--;
    else out.push(pos);
  }
  return out.slice(0, Math.max(0, MINIMO - tem));
}

const linhas = [];
const resumo = { vazios: 0, completados: [] };
for (const c of clubes) {
  const tem = porClube.get(c.id) ?? 0;
  if (tem >= MINIMO) continue;
  const r = rng(hash32(`genericos:${c.id}`));
  const pega = (l) => l[Math.floor(r() * l.length)];
  const usados = new Set();
  // clube vazio: elenco inteiro; elenco curto: só as posições que faltam
  const posicoes = tem === 0 ? MOLDE : faltando(c.id, tem);
  if (tem === 0) resumo.vazios++;
  else resumo.completados.push(`${c.nome} (+${posicoes.length})`);
  for (const pos of posicoes) {
    let nome;
    do nome = r() < 0.3 ? pega(APELIDOS) : `${pega(NOMES)} ${pega(SOBRENOMES)}`;
    while (usados.has(nome));
    usados.add(nome);
    const idade = 18 + Math.floor(((r() + r()) / 2) * 15); // 18–32, média ~25
    const mes = String(1 + Math.floor(r() * 12)).padStart(2, "0");
    const dia = String(1 + Math.floor(r() * 28)).padStart(2, "0");
    const pe = pos === "LE" || pos === "PD" ? (r() < 0.75 ? "E" : "D") : r() < 0.2 ? "E" : "D";
    linhas.push([c.id, nome, pos, `${TEMPORADA - idade}-${mes}-${dia}`, "BR", pe, "", "", "", "gerado"].join(";"));
  }
}

writeFileSync(join(SRC, SAIDA), ["clube;nome;posicao;nascimento;nacionalidade;pe;ovr;pot;numero;fonte", ...linhas].join("\n") + "\n");
console.log(`${linhas.length} jogadores genéricos: ${resumo.vazios} clubes sem elenco${resumo.completados.length ? `, completados: ${resumo.completados.join(", ")}` : ""}`);
