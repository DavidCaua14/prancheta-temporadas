/**
 * Clubes do exterior que compram jogadores brasileiros na janela do meio do ano.
 * Não jogam no mundo do Temporadas: o jogador vendido para fora sai do jogo (como quem se aposenta).
 * Cada clube só se interessa por jogadores a partir de um nível mínimo (`minimo`).
 */
import type { Clube } from "@/lib/tp/data/pacote";

export const EXTERIOR_BASE = 990_000; // ids dos clubes do exterior (fora do pacote)

export type ClubeExterior = Clube & { pais: string; minimo: number };

// nome, sigla, país, cores, reputação, nível mínimo do jogador
const LISTA: [string, string, string, string, string, number, number][] = [
  ["Benfica", "BEN", "Portugal", "#E3001B", "#FFFFFF", 90, 72],
  ["Porto", "POR", "Portugal", "#00428C", "#FFFFFF", 90, 72],
  ["Sporting", "SCP", "Portugal", "#008057", "#FFFFFF", 88, 72],
  ["Ajax", "AJA", "Holanda", "#D2122E", "#FFFFFF", 88, 72],
  ["Lyon", "LYO", "França", "#1B3D8F", "#E30613", 88, 72],
  ["Al-Hilal", "HIL", "Arábia Saudita", "#1C4FA0", "#FFFFFF", 85, 66],
  ["Al-Nassr", "NAS", "Arábia Saudita", "#F7D117", "#1C3D8F", 85, 66],
  ["Braga", "BRA", "Portugal", "#D2122E", "#FFFFFF", 82, 66],
  ["Club Brugge", "BRU", "Bélgica", "#0B5EA8", "#000000", 82, 66],
  ["Shakhtar Donetsk", "SHA", "Ucrânia", "#F47920", "#000000", 82, 66],
  ["Vitória de Guimarães", "VSC", "Portugal", "#FFFFFF", "#000000", 74, 58],
  ["Kashima Antlers", "KAS", "Japão", "#B0123A", "#0B1F4B", 74, 58],
  ["Al-Ain", "AIN", "Emirados Árabes", "#6C2C91", "#FFFFFF", 74, 58],
  ["Ulsan HD", "ULS", "Coreia do Sul", "#1A4C9B", "#F5C518", 72, 58],
  ["Gil Vicente", "GIL", "Portugal", "#D2122E", "#1C3D8F", 64, 46],
  ["Moreirense", "MOR", "Portugal", "#00843D", "#FFFFFF", 62, 46],
  ["Buriram United", "BUR", "Tailândia", "#1C3D8F", "#F5C518", 62, 46],
  ["Bolívar", "BOL", "Bolívia", "#6FA8DC", "#FFFFFF", 64, 46],
];

export const CLUBES_EXTERIOR: ClubeExterior[] = LISTA.map(([nome, sigla, pais, cor1, cor2, reputacao, minimo], k) => ({
  id: EXTERIOR_BASE + k,
  nome,
  sigla,
  competicao: "",
  cor1,
  cor2,
  capacidade: 0,
  reputacao,
  uf: "",
  cidade: pais,
  estadio: "",
  escudo: "",
  pais,
  minimo,
}));

export const ehExterior = (id: number | undefined) => id !== undefined && id >= EXTERIOR_BASE;
export const clubeExterior = (id: number): ClubeExterior | undefined => CLUBES_EXTERIOR[id - EXTERIOR_BASE];

/** Clubes que se interessam por um jogador deste nível: a faixa mais alta que ele alcança. */
export function interessadosDeFora(geral: number): ClubeExterior[] {
  const faixa = Math.max(...CLUBES_EXTERIOR.filter((c) => c.minimo <= geral).map((c) => c.minimo), -1);
  return CLUBES_EXTERIOR.filter((c) => c.minimo === faixa);
}
