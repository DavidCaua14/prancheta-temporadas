import type { Avatar } from "@/lib/tp/tecnico";

/**
 * Save, formato 1 (spec, seção 7). Guarda só o que não dá para recalcular a partir
 * do pacote de dados + semente. Blocos novos entram nas próximas fases (jogadores,
 * temporada, seu clube, histórico), cada um com sua etiqueta no arquivo binário.
 */
export const FORMATO = 19; // 19: treino médio da temporada (evolução) · 18: empréstimos, venda forçada, vendas para o exterior · 17: estatísticas (gols, assistências, notas; temporadas fechadas) · 16: obras (CT, departamento médico, estádio) · 15: tática estendida (passe, linha, jogo, capitão, batedores), táticas A/B/C · 14: base (investimento, jogos por temporada), entradas do banco · 13: finanças (saldo do clube, dia das decisões) · 12: licenças, contrato do técnico, propostas de emprego · 11: contratos, renovação, olheiros, promessas · 10: condição, lesões, suspensões, moral e treino · 9: vagas nas copas · 2: sai o "passado" do técnico · 3: placares · 4: divisões, histórico, diretoria · 5: decisões do elenco · 6: vendas · 7: escalação · 8: partida em andamento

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

/** Uma temporada no histórico da carreira (~10 bytes no arquivo). */
export type Passagem = {
  ano: number;
  clube: number;
  comp: string; // competição principal em que o clube jogou
  pos: number; // colocação na fase de pontos (ou no grupo, na Série D)
  fase: number; // até onde chegou no mata-mata: 0 = não jogou mata-mata, 1 = 2ª fase... (ver virada.ts)
  marcos: number; // bits: 1 título, 2 acesso, 4 queda, 8 objetivo cumprido, 16 demitido, 32 saiu no meio da temporada
  rep: number; // reputação do técnico no fim da temporada
};

export const MARCO = { titulo: 1, acesso: 2, queda: 4, cumpriu: 8, demitido: 16, saiu: 32 } as const;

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
  /** Clubes de cada série nesta temporada (ausente = os do pacote, na 1ª temporada). */
  divisoes?: Record<string, number[]>;
  /** Vagas brasileiras nas copas desta temporada, vindas da anterior ("lib:3" = fase de grupos da Libertadores...). */
  vagas?: Record<string, number[]>;
  historico: Passagem[];
  /** Confiança da diretoria no técnico, 0–100. */
  confianca: number;
  /** Decisões do técnico sobre jogadores (promover, dispensar, contratar, pôr à venda, vender, recusar proposta), em ordem. */
  decisoes: { id: number; ano: number; acao: number; valor?: number; salario?: number; clube?: number; anos?: number; promessa?: number; dia?: number; para?: number }[];
  /** Escalação e tática do seu clube (ausente = automática). */
  escalacao?: import("@/lib/tp/tatica").Escalacao;
  /** Táticas salvas A/B/C (ausente = só a escalação atual). `ativa` é a que está em `escalacao`. */
  taticas?: { ativa: number; planos: (import("@/lib/tp/tatica").Escalacao | null)[] };
  /** Condição, lesões, suspensões, moral e treino do seu clube (ausente = todos inteiros, treino normal). */
  fisico?: import("@/lib/tp/fisico").Fisico;
  /** Investimento na base e jogos de cada jogador do seu clube nas temporadas encerradas (base.ts). */
  base?: import("@/lib/tp/base").BaseSave;
  /** Saldo do seu clube no começo do livro-caixa atual (temporada, ou emprego se trocou no meio dela). Ver financas.ts. */
  caixa?: number;
  /** Licença, contrato do técnico e respostas a propostas de emprego (ausente = save antigo: ver emprego.ts). */
  carreira?: import("@/lib/tp/emprego").CarreiraSave;
  /** Estatísticas da temporada: jogos ao vivo, gols por competição e a linha de cada jogador seu (estatisticas.ts). */
  estat?: import("@/lib/tp/estatisticas").EstatSave;
  /** Estatísticas das temporadas fechadas: jogadores do seu clube e a maior goleada. */
  estatAnos?: import("@/lib/tp/estatisticas").AnoEstat[];
  /** Obras de estrutura (CT, departamento médico, estádio), de todos os clubes que o técnico dirigiu (estrutura.ts). */
  obras?: import("@/lib/tp/estrutura").Obra[];
  /** Partida ao vivo em andamento: com o motor determinístico, isto basta para voltar ao mesmo lance. */
  partida?: PartidaSalva;
};

/** Mudança feita pelo técnico durante a partida (mesmo formato do motor: lib/tp/sim/engine.ts, `Change`). */
export type MudancaSalva =
  | { minute: number; team: 0 | 1; kind: "tactic"; posture?: number; marking?: number; passing?: number; line?: number; width?: number; tempo?: number }
  | { minute: number; team: 0 | 1; kind: "sub"; out: number; in: number };

export type PartidaSalva = {
  comp: string; // competição
  jogo: number; // índice do jogo nela
  tick: number; // minuto em que o técnico parou
  segundoTempo: boolean; // já passou do intervalo
  mudancas: MudancaSalva[];
};

export const CONFIANCA_INICIAL = 60;

const BASE = Date.UTC(2000, 0, 1);
export const paraDia = (ano: number, mes: number, d: number): Dia => Math.round((Date.UTC(ano, mes - 1, d) - BASE) / 86400000);
export const deDia = (dia: Dia) => new Date(BASE + dia * 86400000);

export const cargoAtual = (s: Save) => s.cargos.find((c) => c.fim === 0) ?? null;
