/**
 * Notas dos jogadores reais, estimadas pelo jogo (spec, seção 8.3). Nunca copiadas de FM/EA FC.
 *
 * Sem imports com "@/": este arquivo também roda no Node (scripts/tp/build-pack.mjs).
 *
 * - geral (1–99) e potencial: pela divisão em que joga, idade e semente do jogador;
 * - atributos 1–20: derivados da nota geral, com o perfil da posição.
 * O dono pode fixar `ovr`/`pot` na planilha; o resto é gerado.
 */

export const POSICOES = ["GOL", "ZAG", "LD", "LE", "VOL", "MC", "MEI", "PD", "PE", "ATA"] as const;
export type Posicao = (typeof POSICOES)[number];

export const NOME_POSICAO: Record<Posicao, string> = {
  GOL: "Goleiro",
  ZAG: "Zagueiro",
  LD: "Lateral-direito",
  LE: "Lateral-esquerdo",
  VOL: "Volante",
  MC: "Meio-campo",
  MEI: "Meia",
  PD: "Ponta-direita",
  PE: "Ponta-esquerda",
  ATA: "Atacante",
};

/** Nota média de um titular por divisão, e a reputação média dos clubes dela. */
// br-e: clubes só de estadual; sa: estrangeiros das copas sul-americanas (a reputação faz o resto)
const NIVEL: Record<string, number> = { "br-a": 72, "br-b": 64, "br-c": 58, "br-d": 52, "br-e": 47, sa: 62 };
const REP_MEDIA: Record<string, number> = { "br-a": 75, "br-b": 49, "br-c": 36, "br-d": 22, "br-e": 14, sa: 55 };

function hash32(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function rng(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(v)));

/** Curva da idade: pico entre 26 e 30. */
function fatorIdade(idade: number): number {
  if (idade <= 17) return -10;
  if (idade < 26) return -(26 - idade) * 1.1;
  if (idade <= 30) return 0;
  return -(idade - 30) * 1.4;
}

/**
 * Nota geral e potencial de um jogador real (id = id numérico do pacote).
 * Clube maior dentro da divisão (reputação acima da média) tem jogadores melhores.
 */
export function estimarNotas(id: number, competicao: string, idade: number, reputacaoClube?: number): { ovr: number; pot: number } {
  const r = rng(hash32(`jogador:${id}`));
  const ajusteClube = reputacaoClube === undefined ? 0 : (reputacaoClube - (REP_MEDIA[competicao] ?? reputacaoClube)) * 0.4;
  const base = (NIVEL[competicao] ?? 55) + ajusteClube;
  const variacao = (r() + r() + r() - 1.5) * 6; // ~normal, ±9
  const ovr = lim(base + fatorIdade(idade) + variacao, 30, 92);
  const sobra = idade < 24 ? (24 - idade) * 2.2 + r() * 8 : idade < 28 ? r() * 4 : 0;
  return { ovr, pot: lim(ovr + sobra, ovr, 95) };
}

export const ATRIBUTOS = {
  tecnicos: ["Finalização", "Passe", "Cruzamento", "Drible", "Desarme", "Cabeceio", "Técnica", "Bola parada"],
  mentais: ["Decisão", "Posicionamento", "Visão", "Determinação", "Equipe", "Agressividade", "Liderança", "Frieza"],
  fisicos: ["Velocidade", "Aceleração", "Resistência", "Força", "Agilidade"],
  goleiro: ["Reflexos", "Posicionamento (gol)", "Jogo aéreo", "Saída do gol", "Reposição"],
} as const;

export const LISTA_ATRIBUTOS = [...ATRIBUTOS.tecnicos, ...ATRIBUTOS.mentais, ...ATRIBUTOS.fisicos, ...ATRIBUTOS.goleiro];

/** Quanto cada atributo pesa na posição (1 = normal; >1 ponto forte; <1 fraco). */
const PERFIL: Record<Posicao, Partial<Record<string, number>>> = {
  GOL: { Reflexos: 1.4, "Posicionamento (gol)": 1.35, "Jogo aéreo": 1.25, "Saída do gol": 1.25, Reposição: 1.15, Finalização: 0.3, Drible: 0.4, Cruzamento: 0.3, Desarme: 0.5, Frieza: 1.1 },
  ZAG: { Desarme: 1.35, Cabeceio: 1.35, Posicionamento: 1.3, Força: 1.25, Finalização: 0.55, Drible: 0.6, Cruzamento: 0.6 },
  LD: { Cruzamento: 1.25, Velocidade: 1.25, Resistência: 1.2, Desarme: 1.1, Finalização: 0.6 },
  LE: { Cruzamento: 1.25, Velocidade: 1.25, Resistência: 1.2, Desarme: 1.1, Finalização: 0.6 },
  VOL: { Desarme: 1.3, Posicionamento: 1.2, Resistência: 1.2, Agressividade: 1.15, Passe: 1.05, Finalização: 0.65, Drible: 0.8 },
  MC: { Passe: 1.25, Visão: 1.2, Decisão: 1.15, Resistência: 1.1, Técnica: 1.1 },
  MEI: { Passe: 1.3, Visão: 1.35, Técnica: 1.25, Drible: 1.15, "Bola parada": 1.15, Desarme: 0.65, Força: 0.85 },
  PD: { Drible: 1.3, Velocidade: 1.3, Aceleração: 1.25, Cruzamento: 1.15, Desarme: 0.55, Cabeceio: 0.75 },
  PE: { Drible: 1.3, Velocidade: 1.3, Aceleração: 1.25, Cruzamento: 1.15, Desarme: 0.55, Cabeceio: 0.75 },
  ATA: { Finalização: 1.4, Frieza: 1.25, Cabeceio: 1.15, Posicionamento: 1.1, Desarme: 0.45, Passe: 0.9 },
};

/** Atributos 1–20 de um jogador (mesma entrada → mesmo resultado). */
export function atributos(id: number, pos: Posicao, ovr: number): Record<string, number> {
  const r = rng(hash32(`atributos:${id}`));
  const media = 1 + (ovr / 99) * 19;
  const perfil = PERFIL[pos] ?? {};
  const out: Record<string, number> = {};
  for (const nome of LISTA_ATRIBUTOS) {
    const ehGoleiro = (ATRIBUTOS.goleiro as readonly string[]).includes(nome);
    const peso = perfil[nome] ?? (pos === "GOL" ? (ehGoleiro ? 1 : 0.75) : ehGoleiro ? 0.15 : 1);
    out[nome] = lim(media * peso + (r() - 0.5) * 4, 1, 20);
  }
  return out;
}

export function idadeEm(nascimento: string, ano: number): number {
  const a = Number(nascimento.slice(0, 4));
  return a > 1900 ? ano - a : 0;
}
