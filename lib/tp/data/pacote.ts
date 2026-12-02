/**
 * Pacote de dados (spec, seção 8.5): arquivos estáticos em public/tp/data/<pacote>@<versão>/.
 * Nunca no banco. O navegador guarda em cache (e o service worker, quando existir).
 */

import type { Posicao } from "./rate";

export const PACOTE_ATUAL = { id: "real", versao: 2 } as const;

export type Competicao = {
  id: string;
  country: string;
  type: "league" | "cup";
  tier?: number;
  name: string;
  teams?: number;
  format?: string;
  groups?: number;
  teamsPerGroup?: number;
  groupLegs?: number;
  advancePerGroup?: number;
  knockoutLegs?: number;
  promote?: number;
  relegate?: number;
  legs?: number;
  start?: string; // "MM-DD"
  end?: string;
  groupsList?: number[][]; // grupos reais (ids dos clubes)
  /** nacional (séries), estadual, copa (Copa do Brasil) ou continental. Sem isso: série se tiver tier. */
  categoria?: "nacional" | "estadual" | "copa" | "continental";
  uf?: string;
  nomeCompleto?: string;
  /** Estaduais: clubes inscritos. */
  participantes?: number[];
  /** Copas: quem entra em cada fase (índice da fase → clubes). */
  entradas?: Record<string, number[]>;
};

/** Séries nacionais (as que têm acesso e queda). */
export const ehNacional = (c: Competicao) => (c.categoria ? c.categoria === "nacional" : c.type === "league" && !!c.tier);
/** Clube brasileiro? (estrangeiros têm o código do país, de 3 letras, no lugar da UF) */
export const ehBrasileiro = (c: { uf: string }) => c.uf.length === 2;

export type IndicePacote = {
  id: string;
  version: number;
  season: number;
  countries: { id: string; name: string; file: string }[];
  competitions: Competicao[];
};

/** Linha de clube no <pais>.json: [id, nome, sigla, competição, cor1, cor2, capacidade, reputação, uf, cidade, estádio, escudo]. */
type LinhaClube = [number, string, string, string, string, string, number, number, string, string, string, string];

export type Clube = {
  id: number;
  nome: string;
  sigla: string;
  competicao: string;
  cor1: string;
  cor2: string;
  capacidade: number;
  reputacao: number;
  uf: string;
  cidade: string;
  estadio: string;
  escudo: string; // nome do arquivo em /crests ("" = escudo gerado pelas cores)
};

const base = (p: { id: string; versao: number }) => `/tp/data/${p.id}@${p.versao}`;
const cache = new Map<string, Promise<unknown>>();

function buscar<T>(url: string): Promise<T> {
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url).then((r) => {
        if (!r.ok) throw new Error(`dados não encontrados: ${url}`);
        return r.json();
      }),
    );
  }
  return cache.get(url) as Promise<T>;
}

export const carregarIndice = (p: { id: string; versao: number } = PACOTE_ATUAL) => buscar<IndicePacote>(`${base(p)}/index.json`);

export async function carregarClubes(pais: string, p: { id: string; versao: number } = PACOTE_ATUAL): Promise<Clube[]> {
  const j = await buscar<{ clubs: LinhaClube[] }>(`${base(p)}/${pais}.json`);
  return j.clubs.map(([id, nome, sigla, competicao, cor1, cor2, capacidade, reputacao, uf, cidade, estadio, escudo]) => ({
    id,
    nome,
    sigla,
    competicao,
    cor1,
    cor2,
    capacidade,
    reputacao,
    uf,
    cidade,
    estadio,
    escudo,
  }));
}

/** Linha de jogador no <pais>.json: [id, clube, nome, nascimento, posição, pé, nacionalidade, geral, potencial, número]. */
type LinhaJogador = [number, number, string, string, string, string, string, number, number, number, number?];

export type Jogador = {
  id: number;
  clube: number;
  nome: string;
  nascimento: string; // AAAA-MM-DD, AAAA ou ""
  posicao: Posicao;
  pe: string;
  nacionalidade: string;
  geral: number;
  potencial: number;
  numero: number;
  /** false = só sabemos o setor (defensor/meia/atacante): joga em qualquer vaga do setor sem perder rendimento. */
  exata?: boolean;
  /** Quanto a nota geral mudou desde a temporada anterior (só depois da 1ª temporada). */
  variacao?: number;
};

export async function carregarJogadores(pais: string, p: { id: string; versao: number } = PACOTE_ATUAL): Promise<Jogador[]> {
  const j = await buscar<{ players?: LinhaJogador[] }>(`${base(p)}/${pais}.json`);
  return (j.players ?? []).map(([id, clube, nome, nascimento, posicao, pe, nacionalidade, geral, potencial, numero, exata]) => ({
    id,
    clube,
    nome,
    nascimento,
    posicao: posicao as Posicao,
    pe,
    nacionalidade,
    geral,
    potencial,
    numero,
    ...(exata === 0 ? { exata: false } : {}),
  }));
}
