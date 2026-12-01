import type { Avatar } from "@/lib/tp/tecnico";

/**
 * Save, formato 1 (spec, seção 7). Guarda só o que não dá para recalcular a partir
 * do pacote de dados + semente. Blocos novos entram nas próximas fases (jogadores,
 * temporada, seu clube, histórico), cada um com sua etiqueta no arquivo binário.
 */
export const FORMATO = 3; // 2: sai o "passado" do técnico · 3: placares da temporada

/** Datas do jogo: dias desde 01/01/2000 (cabe em 2 bytes até 2179). */
export type Dia = number;

export type Cargo = {
  clube: number; // id numérico do clube no pacote
  inicio: Dia;
  fim: Dia; // 0 = cargo atual
  titulos: number;
};

/** Atributos do técnico, 1–20 (seção 10.1). */
export const ATRIBUTOS_TECNICO = ["Tática", "Motivação", "Jovens", "Disciplina", "Adaptação", "Mercado", "Negociação"] as const;

export type TecnicoSave = {
  nome: string;
  nacionalidade: string; // ISO de 2 letras
  idade: number;
  estilo: number;
  reputacao: number; // 0–100
  avatar: Avatar;
  atributos: number[]; // na ordem de ATRIBUTOS_TECNICO
};

export type Save = {
  formato: number;
  pacote: { id: string; versao: number };
  semente: number;
  temporada: number;
  dia: Dia;
  tecnico: TecnicoSave;
  cargos: Cargo[]; // o último com fim = 0 é o emprego atual
  /** Placares da temporada atual por competição: 1 byte por jogo (casa << 4 | fora), na ordem dos jogos. */
  resultados: Record<string, Uint8Array>;
};

const BASE = Date.UTC(2000, 0, 1);
export const paraDia = (ano: number, mes: number, d: number): Dia => Math.round((Date.UTC(ano, mes - 1, d) - BASE) / 86400000);
export const deDia = (dia: Dia) => new Date(BASE + dia * 86400000);

export const cargoAtual = (s: Save) => s.cargos.find((c) => c.fim === 0) ?? null;
