/**
 * Escalação e tática do seu clube (spec, seção 10.6), reaproveitando o Prancheta Online:
 * formações, encaixe por posição (verde/amarelo/vermelho), escalação automática e os textos das opções.
 * Hoje a simulação usa postura, marcação e ritmo; linha, amplitude e passe entram com a partida ao vivo.
 */
import type { Jogador } from "@/lib/tp/data/pacote";
import type { Posicao } from "@/lib/tp/data/rate";

export type Vaga = { role: Posicao; spot: [number, number] };
export type Formacao = { id: number; name: string; nick?: string; slots: Vaga[] };

const GOL: Vaga = { role: "GOL", spot: [50, 90] };
const back4: Vaga[] = [
  { role: "ZAG", spot: [63, 74] },
  { role: "ZAG", spot: [37, 74] },
  { role: "LD", spot: [86, 66] },
  { role: "LE", spot: [14, 66] },
];
const twoUp: Vaga[] = [
  { role: "ATA", spot: [62, 16] },
  { role: "ATA", spot: [38, 16] },
];
const back3: Vaga[] = [
  { role: "ZAG", spot: [50, 76] },
  { role: "ZAG", spot: [74, 72] },
  { role: "ZAG", spot: [26, 72] },
];

export const FORMACOES: Formacao[] = [
  {
    id: 0,
    name: "4-3-3",
    slots: [
      GOL,
      ...back4,
      { role: "VOL", spot: [50, 56] },
      { role: "MC", spot: [29, 44] },
      { role: "MEI", spot: [71, 44] },
      { role: "PD", spot: [82, 22] },
      { role: "PE", spot: [18, 22] },
      { role: "ATA", spot: [50, 14] },
    ],
  },
  {
    id: 1,
    name: "4-4-2",
    slots: [
      GOL,
      ...back4,
      { role: "VOL", spot: [62, 52] },
      { role: "MC", spot: [38, 52] },
      { role: "PD", spot: [86, 36] },
      { role: "PE", spot: [14, 36] },
      { role: "ATA", spot: [62, 16] },
      { role: "ATA", spot: [38, 16] },
    ],
  },
  {
    id: 2,
    name: "3-5-2",
    slots: [
      GOL,
      ...back3,
      { role: "VOL", spot: [50, 56] },
      { role: "MC", spot: [30, 44] },
      { role: "MEI", spot: [70, 44] },
      { role: "LD", spot: [89, 44] },
      { role: "LE", spot: [11, 44] },
      { role: "ATA", spot: [62, 16] },
      { role: "ATA", spot: [38, 16] },
    ],
  },
  {
    id: 3,
    name: "4-5-1",
    slots: [
      GOL,
      ...back4,
      { role: "VOL", spot: [63, 54] },
      { role: "VOL", spot: [37, 54] },
      { role: "MEI", spot: [50, 38] },
      { role: "PD", spot: [85, 30] },
      { role: "PE", spot: [15, 30] },
      { role: "ATA", spot: [50, 14] },
    ],
  },
  {
    id: 4,
    name: "5-3-2",
    slots: [
      GOL,
      ...back3,
      { role: "LD", spot: [90, 60] },
      { role: "LE", spot: [10, 60] },
      { role: "VOL", spot: [50, 52] },
      { role: "MC", spot: [72, 42] },
      { role: "MC", spot: [28, 42] },
      { role: "ATA", spot: [62, 16] },
      { role: "ATA", spot: [38, 16] },
    ],
  },
  {
    id: 5,
    name: "3-4-3",
    slots: [
      GOL,
      ...back3,
      { role: "LD", spot: [88, 48] },
      { role: "LE", spot: [12, 48] },
      { role: "VOL", spot: [37, 54] },
      { role: "MC", spot: [63, 50] },
      { role: "PD", spot: [82, 22] },
      { role: "PE", spot: [18, 22] },
      { role: "ATA", spot: [50, 14] },
    ],
  },
  {
    id: 6,
    name: "4-2-3-1",
    slots: [
      GOL,
      ...back4,
      { role: "VOL", spot: [63, 58] },
      { role: "VOL", spot: [37, 58] },
      { role: "MEI", spot: [50, 38] },
      { role: "PD", spot: [83, 32] },
      { role: "PE", spot: [17, 32] },
      { role: "ATA", spot: [50, 14] },
    ],
  },
  {
    id: 7,
    name: "4-1-4-1",
    slots: [
      GOL,
      ...back4,
      { role: "VOL", spot: [50, 60] },
      { role: "MC", spot: [64, 44] },
      { role: "MC", spot: [36, 44] },
      { role: "PD", spot: [87, 36] },
      { role: "PE", spot: [13, 36] },
      { role: "ATA", spot: [50, 15] },
    ],
  },
  {
    id: 8,
    name: "4-4-2 L",
    nick: "Losango",
    slots: [
      GOL,
      ...back4,
      { role: "VOL", spot: [50, 60] },
      { role: "MC", spot: [72, 48] },
      { role: "MC", spot: [28, 48] },
      { role: "MEI", spot: [50, 35] },
      ...twoUp,
    ],
  },
  {
    id: 9,
    name: "4-2-2-2",
    nick: "Quadrado mágico",
    slots: [
      GOL,
      ...back4,
      { role: "VOL", spot: [63, 58] },
      { role: "VOL", spot: [37, 58] },
      { role: "MEI", spot: [72, 38] },
      { role: "MEI", spot: [28, 38] },
      ...twoUp,
    ],
  },
  {
    id: 10,
    name: "4-2-4",
    nick: "Ataque total",
    slots: [
      GOL,
      ...back4,
      { role: "VOL", spot: [62, 52] },
      { role: "MC", spot: [38, 52] },
      { role: "PD", spot: [85, 22] },
      { role: "PE", spot: [15, 22] },
      { role: "ATA", spot: [62, 14] },
      { role: "ATA", spot: [38, 14] },
    ],
  },
  {
    id: 11,
    name: "5-4-1",
    nick: "Ferrolho",
    slots: [
      GOL,
      ...back3,
      { role: "LD", spot: [90, 60] },
      { role: "LE", spot: [10, 60] },
      { role: "VOL", spot: [62, 50] },
      { role: "MC", spot: [38, 50] },
      { role: "PD", spot: [84, 33] },
      { role: "PE", spot: [16, 33] },
      { role: "ATA", spot: [50, 16] },
    ],
  },
  {
    id: 12,
    name: "3-4-1-2",
    slots: [
      GOL,
      ...back3,
      { role: "LD", spot: [89, 50] },
      { role: "LE", spot: [11, 50] },
      { role: "VOL", spot: [62, 56] },
      { role: "MC", spot: [38, 56] },
      { role: "MEI", spot: [50, 37] },
      ...twoUp,
    ],
  },
  {
    id: 13,
    name: "4-3-2-1",
    nick: "Árvore de Natal",
    slots: [
      GOL,
      ...back4,
      { role: "VOL", spot: [50, 60] },
      { role: "MC", spot: [72, 52] },
      { role: "MC", spot: [28, 52] },
      { role: "MEI", spot: [64, 32] },
      { role: "MEI", spot: [36, 32] },
      { role: "ATA", spot: [50, 14] },
    ],
  },
];


// ─── encaixe ─────────────────────────────────────────────────────────────

/** Quanto do overall o jogador rende em cada função (1 = posição dele). */
const FIT: Record<Posicao, Partial<Record<Posicao, number>>> = {
  GOL: {},
  ZAG: { VOL: 0.85, LD: 0.8, LE: 0.8 },
  LD: { LE: 0.9, PD: 0.82, ZAG: 0.8, VOL: 0.72, PE: 0.75 },
  LE: { LD: 0.9, PE: 0.82, ZAG: 0.8, VOL: 0.72, PD: 0.75 },
  VOL: { MC: 0.9, ZAG: 0.82, MEI: 0.78, LD: 0.72, LE: 0.72 },
  MC: { VOL: 0.9, MEI: 0.9, PD: 0.75, PE: 0.75, ATA: 0.7 },
  MEI: { MC: 0.9, ATA: 0.82, PD: 0.82, PE: 0.82, VOL: 0.75 },
  PD: { PE: 0.9, ATA: 0.85, MEI: 0.8, LD: 0.75, MC: 0.72 },
  PE: { PD: 0.9, ATA: 0.85, MEI: 0.8, LE: 0.75, MC: 0.72 },
  ATA: { PD: 0.85, PE: 0.85, MEI: 0.8, MC: 0.65 },
};

export function encaixe(player: Posicao, role: Posicao): number {
  if (player === role) return 1;
  if (player === "GOL" || role === "GOL") return 0.3; // goleiro na linha / jogador no gol
  return FIT[player][role] ?? 0.6;
}

/** Encaixe do jogador na vaga (posição aproximada: sem perda dentro do próprio setor). */
export function encaixeDo(j: Jogador, role: Posicao): number {
  if (j.exata === false && j.posicao !== "GOL" && role !== "GOL" && SETOR[j.posicao] === SETOR[role]) return 1;
  return encaixe(j.posicao, role);
}

/** Nota que o jogador rende na vaga. */
export function efetivo(j: Jogador, role: Posicao): number {
  return Math.round(j.geral * encaixeDo(j, role));
}

/** Cor do encaixe: verde (posição), amarelo (adaptado), vermelho (improvisado). */
export function nivelEncaixe(j: Jogador, role: Posicao): "ok" | "adaptado" | "ruim" {
  const f = encaixeDo(j, role);
  return f >= 1 ? "ok" : f >= 0.8 ? "adaptado" : "ruim";
}

const SETOR: Record<Posicao, "def" | "mei" | "ata"> = { GOL: "def", ZAG: "def", LD: "def", LE: "def", VOL: "mei", MC: "mei", MEI: "mei", PD: "ata", PE: "ata", ATA: "ata" };

export type ForcaSetores = { def: number; mei: number; ata: number; geral: number };

/** Força média por setor, com o desconto de quem joga fora de posição. */
export function forcaDaEscalacao(f: Formacao, xi: (Jogador | undefined)[]): ForcaSetores {
  const acc = { def: [] as number[], mei: [] as number[], ata: [] as number[] };
  f.slots.forEach((s, i) => {
    const j = xi[i];
    acc[SETOR[s.role]].push(j ? efetivo(j, s.role) : 30); // vaga vazia rende como reserva fraco
  });
  const med = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
  return { def: med(acc.def), mei: med(acc.mei), ata: med(acc.ata), geral: med([...acc.def, ...acc.mei, ...acc.ata]) };
}

/** Escalação automática: vagas mais difíceis primeiro (goleiro, depois as de menos candidatos). Devolve ids. */
export function escalarAutomatico(f: Formacao, elenco: Jogador[]): number[] {
  const usados = new Set<number>();
  const out: number[] = Array(f.slots.length).fill(0);
  const ordem = f.slots
    .map((s, i) => ({ i, role: s.role, naturais: elenco.filter((j) => j.posicao === s.role).length }))
    .sort((a, b) => (a.role === "GOL" ? -1 : b.role === "GOL" ? 1 : a.naturais - b.naturais));
  for (const { i, role } of ordem) {
    let melhor: Jogador | undefined;
    for (const j of elenco) if (!usados.has(j.id) && (!melhor || efetivo(j, role) > efetivo(melhor, role) || (efetivo(j, role) === efetivo(melhor, role) && j.id < melhor.id))) melhor = j;
    if (melhor) {
      out[i] = melhor.id;
      usados.add(melhor.id);
    }
  }
  return out;
}

/** A formação em que o elenco rende mais com a escalação automática (usada por todos os times). */
export function melhorFormacao(elenco: Jogador[]): { formacao: number; xi: number[]; forca: number } {
  const porId = new Map(elenco.map((j) => [j.id, j]));
  let melhor = { formacao: 0, xi: [] as number[], forca: -1 };
  for (const f of FORMACOES) {
    const xi = escalarAutomatico(f, elenco);
    const forca = forcaDaEscalacao(f, xi.map((id) => porId.get(id))).geral;
    if (forca > melhor.forca) melhor = { formacao: f.id, xi, forca };
  }
  return melhor;
}

// ─── tática ──────────────────────────────────────────────────────────────

export const POSTURAS = [
  { label: "Retranca", hint: "Todo mundo atrás. Sofre pouco, ataca quase nada." },
  { label: "Defensiva", hint: "Prioriza a defesa e sai com cuidado." },
  { label: "Equilibrada", hint: "Nem lá, nem cá. O padrão." },
  { label: "Ofensiva", hint: "Sobe a marcação e arrisca mais." },
  { label: "Tudo pra frente", hint: "Pressão total. Bom para buscar o resultado, perigoso no contra-ataque." },
] as const;

export const MARCACOES = [
  { label: "Leve", hint: "Poupa energia e evita cartões." },
  { label: "Normal", hint: "Marcação padrão." },
  { label: "Pressão", hint: "Rouba mais bolas, cansa mais e leva mais cartões." },
] as const;

export const RITMOS = [
  { label: "Cadenciado", hint: "Toca a bola com calma: menos ataques, finalizações melhores e menos cansaço. Rende com meio-campo de passe bom." },
  { label: "Normal", hint: "Ritmo padrão." },
  { label: "Acelerado", hint: "Verticaliza tudo: mais ataques, mas chuta pior e cansa mais. Rende com time rápido e forte." },
] as const;

export type Escalacao = { formacao: number; xi: number[]; postura: number; marcacao: number; ritmo: number };

export const ESCALACAO_PADRAO = { formacao: 0, postura: 2, marcacao: 1, ritmo: 1 } as const;

/**
 * Escalação válida para o elenco de agora: completa vagas de quem saiu (vendido, dispensado) com a escalação
 * automática, e usa a automática inteira se não houver escalação salva.
 */
export function escalacaoValida(salva: Escalacao | undefined, elenco: Jogador[]): Escalacao {
  const base: Escalacao = salva ?? { ...ESCALACAO_PADRAO, ...melhorFormacao(elenco) };
  const f = FORMACOES[base.formacao] ?? FORMACOES[0];
  const ids = new Set(elenco.map((j) => j.id));
  const vistos = new Set<number>();
  const xi = f.slots.map((_, i) => {
    const id = base.xi[i];
    if (id && ids.has(id) && !vistos.has(id)) {
      vistos.add(id);
      return id;
    }
    return 0;
  });
  if (xi.some((id) => !id)) {
    // preenche cada vaga vazia com o melhor disponível para ela
    f.slots.forEach((s, i) => {
      if (xi[i]) return;
      const livres = elenco.filter((j) => !vistos.has(j.id));
      const melhor = livres.sort((a, b) => efetivo(b, s.role) - efetivo(a, s.role) || a.id - b.id)[0];
      if (melhor) {
        xi[i] = melhor.id;
        vistos.add(melhor.id);
      }
    });
  }
  return { formacao: f.id, xi, postura: base.postura, marcacao: base.marcacao, ritmo: base.ritmo };
}

/** Efeito da tática na simulação: quanto o time ataca (gols a favor) e quanto se expõe (gols contra). */
export function efeitoTatico(e: Pick<Escalacao, "postura" | "marcacao" | "ritmo">): { ataque: number; exposicao: number } {
  const postura = [
    [0.75, 0.72],
    [0.88, 0.86],
    [1, 1],
    [1.12, 1.12],
    [1.25, 1.3],
  ][e.postura] ?? [1, 1];
  const marcacao = [
    [0.98, 1.05],
    [1, 1],
    [1.04, 0.95],
  ][e.marcacao] ?? [1, 1];
  const ritmo = [0.92, 1, 1.08][e.ritmo] ?? 1;
  return { ataque: postura[0] * marcacao[0] * ritmo, exposicao: postura[1] * marcacao[1] * ritmo };
}
