/**
 * Carreira do técnico durante a temporada (spec, seções 10.1 e 10.3, Fase 5):
 * licenças, contrato, confiança da diretoria ao vivo, sondagens e propostas de emprego,
 * negociação, troca de clube no meio da temporada e demissão.
 *
 * Tudo é derivado do save + semente: o save guarda só as respostas do técnico (bloco "carreira").
 */
import type { Clube } from "@/lib/tp/data/pacote";
import { hash32, rng } from "@/lib/tp/rng";
import { MARCO, cargoAtual, paraDia, type Dia, type Passagem, type Save } from "@/lib/tp/save/formato";
import type { EstadoCompeticao } from "@/lib/tp/temporada/motor";
import type { Liga } from "@/lib/tp/temporada/mundo";
import { objetivo } from "@/lib/tp/temporada/virada";
import { saldoInicial } from "@/lib/tp/financas";

// ─── licenças ────────────────────────────────────────────────────────────

export const LICENCAS = [
  { nome: "Licença Básica", curta: "Básica", dias: 0, rep: 0, texto: "Clubes até a Série C." },
  { nome: "Licença A", curta: "A", dias: 90, rep: 20, texto: "Libera clubes do porte da Série B." },
  { nome: "Licença Pro", curta: "Pro", dias: 150, rep: 40, texto: "Libera os grandes da Série A." },
] as const;

/** Licença que o clube exige do técnico, pelo tamanho dele. */
export const licencaExigida = (c: Pick<Clube, "reputacao">) => (c.reputacao >= 60 ? 2 : c.reputacao >= 40 ? 1 : 0);

/** Durante o curso o técnico se divide: o time rende um pouco menos. */
export const PENALIDADE_CURSO = 0.02;

// ─── contrato ────────────────────────────────────────────────────────────

/** Salário mensal do técnico (R$), pelo tamanho do clube e pela reputação dele. */
export function salarioTecnico(c: Pick<Clube, "reputacao">, rep: number): number {
  const v = 8_000 * Math.pow(1.065, Math.max(0, c.reputacao - 18)) * (0.8 + rep / 250);
  const passo = v >= 100_000 ? 5_000 : 500;
  return Math.round(v / passo) * passo;
}

/** r: 0 negociando, 1 aceita, 2 recusada, 3 retirada pelo clube, 4 assinou depois de ser demitido. */
export type RespostaOferta = { clube: number; dia: Dia; r: number; tent: number; salario: number; anos: number };

export type CarreiraSave = {
  licenca: number; // 0 Básica, 1 A, 2 Pro
  curso?: { nivel: number; fim: Dia };
  /** Contrato atual: último ano e salário mensal. */
  ate: number;
  salario: number;
  /** Respostas a propostas de emprego desta temporada. */
  ofertas: RespostaOferta[];
  /** Índice em `decisoes` a partir do qual as decisões são do emprego atual (troca no meio da temporada). */
  desde: number;
};

/** Bloco da carreira (saves antigos não têm: o contrato vence no fim da temporada e a licença é a do clube atual). */
export function carreiraDe(save: Save, clubes: Map<number, Clube>): CarreiraSave {
  if (save.carreira) return save.carreira;
  const clube = clubes.get(cargoAtual(save)?.clube ?? -1);
  return { licenca: clube ? licencaExigida(clube) : 0, ate: save.temporada, salario: clube ? salarioTecnico(clube, save.tecnico.reputacao) : 0, ofertas: [], desde: 0 };
}

/** Licença valendo em `dia` (curso concluído conta). */
export function licencaEm(cs: CarreiraSave, dia: Dia): number {
  return cs.curso && cs.curso.fim <= dia ? Math.max(cs.licenca, cs.curso.nivel) : cs.licenca;
}

export const emCurso = (cs: CarreiraSave | undefined, dia: Dia) => Boolean(cs?.curso && cs.curso.fim > dia);

/** Próximo curso disponível (ou o motivo de não poder fazer). */
export function proximoCurso(cs: CarreiraSave, rep: number, dia: Dia): { nivel: number; ok: boolean; motivo?: string } | null {
  if (emCurso(cs, dia)) return null;
  const nivel = licencaEm(cs, dia) + 1;
  const l = LICENCAS[nivel];
  if (!l) return null;
  if (rep < l.rep) return { nivel, ok: false, motivo: `Precisa de reputação ${l.rep}.` };
  return { nivel, ok: true };
}

// ─── confiança da diretoria ao vivo ──────────────────────────────────────

export type Desempenho = { jogos: number; pontos: number; ppg: number; alvo: number; confianca: number };

/** Pontos por jogo esperados pela diretoria, pelo objetivo. */
const ALVO = [1.05, 1.4, 1.75];

/**
 * Como o técnico vai no emprego atual até `ate`: pontos por jogo na competição principal desde que chegou,
 * comparados ao que o objetivo pede. Vira a confiança da diretoria "de hoje".
 */
export function desempenho(save: Save, liga: Liga, es: EstadoCompeticao[], ate: Dia = save.dia): Desempenho | null {
  const cargo = cargoAtual(save);
  if (!cargo) return null;
  const clube = liga.clubes.get(cargo.clube);
  const compId = liga.divisaoDe.get(cargo.clube);
  const e = es.find((x) => x.comp.id === compId);
  if (!clube || !compId || !e) return null;
  let jogos = 0;
  let pontos = 0;
  e.jogos.forEach((j) => {
    const p = e.placares[j.i];
    if (!p || j.data > ate || j.data < cargo.inicio || (j.casa !== clube.id && j.fora !== clube.id)) return;
    const [a, b] = j.casa === clube.id ? p : [p[1], p[0]];
    jogos++;
    pontos += a > b ? 3 : a === b ? 1 : 0;
  });
  const alvo = ALVO[objetivo(clube, compId, liga).nivel];
  const ppg = jogos ? pontos / jogos : alvo;
  const confianca = Math.max(0, Math.min(100, Math.round(save.confianca + (ppg - alvo) * 45 * Math.min(1, jogos / 10))));
  return { jogos, pontos, ppg, alvo, confianca };
}

// ─── sondagens, propostas e demissão ─────────────────────────────────────

/** Dias em que a diretoria e o mercado de técnicos se mexem: de 1º de março a meados de novembro, a cada 3 semanas. */
export function pontosDeControle(ano: number): Dia[] {
  const out: Dia[] = [];
  for (let d = paraDia(ano, 3, 1); d <= paraDia(ano, 11, 15); d += 21) out.push(d);
  return out;
}

/** Ninguém sonda nem demite um técnico recém-chegado. */
const CARENCIA = 45;
const MAX_OFERTAS = 2;
const SONDAGEM_ATE_PROPOSTA = 4;
const PRAZO = 14;

export type EstadoOferta = "sondagem" | "aberta" | "aceita" | "recusada" | "retirada" | "expirada";

export type Oferta = {
  clube: Clube;
  dia: Dia; // sondagem
  proposta: Dia;
  expira: Dia;
  salario: number;
  anos: number;
  estado: EstadoOferta;
  tent: number;
};

export type Demissao = { dia: Dia; propostas: number[] };

type Analise = { ofertas: Oferta[]; demissao: Demissao | null };

/** Clubes das séries nacionais (os que contratam técnico no jogo). */
const nacionais = (liga: Liga) => [...liga.clubes.values()].filter((c) => liga.divisaoDe.has(c.id));

/** Tudo o que aconteceu com o emprego do técnico nesta temporada até hoje (puro: mesma entrada, mesmo resultado). */
export function analisar(save: Save, liga: Liga, es: EstadoCompeticao[]): Analise {
  const cargo = cargoAtual(save);
  const out: Analise = { ofertas: [], demissao: null };
  if (!cargo) return out;
  const atual = liga.clubes.get(cargo.clube);
  if (!atual) return out;
  const cs = carreiraDe(save, liga.clubes);
  const hoje = save.dia;
  const anteriores = cs.ofertas.filter((o) => o.dia < cargo.inicio && o.r !== 4).length;
  const todos = nacionais(liga);

  for (const p of pontosDeControle(save.temporada)) {
    if (p > hoje) break;
    if (p < cargo.inicio + CARENCIA) continue;
    const d = desempenho(save, liga, es, p);
    if (!d) break;
    const r = rng(hash32(`${save.semente}:emprego:${cargo.clube}:${p}`));

    // demissão: confiança no chão depois de uns jogos
    if (d.jogos >= 8 && d.confianca < 15) {
      out.demissao = { dia: p, propostas: propostasDeDemitido(todos, atual, save.tecnico.reputacao, licencaEm(cs, p), r) };
      break;
    }

    // proposta: técnico bem acima do esperado chama a atenção de clubes maiores que trocaram de técnico
    if (anteriores + out.ofertas.length >= MAX_OFERTAS || d.jogos < 6 || d.ppg - d.alvo < 0.25 || r() >= 0.2) continue;
    const lic = licencaEm(cs, p);
    const teto = Math.max(atual.reputacao + 12, save.tecnico.reputacao + 25);
    const candidatos = todos
      // fora quem já fez proposta antes (respostas guardadas de pontos anteriores e as desta temporada)
      .filter((c) => c.id !== atual.id && !cs.ofertas.some((o) => o.clube === c.id && o.dia < p) && !out.ofertas.some((o) => o.clube.id === c.id))
      .filter((c) => c.reputacao > atual.reputacao && c.reputacao <= teto && licencaExigida(c) <= lic)
      .sort((a, b) => a.id - b.id);
    if (!candidatos.length) continue;
    const clube = candidatos[Math.floor(r() * candidatos.length)];
    const base = { salario: salarioTecnico(clube, save.tecnico.reputacao), anos: 1 + Math.floor(r() * 3) };
    const resp = cs.ofertas.find((o) => o.clube === clube.id && o.dia === p);
    const proposta = p + SONDAGEM_ATE_PROPOSTA;
    const expira = proposta + PRAZO;
    const estado: EstadoOferta = resp?.r === 1 ? "aceita" : resp?.r === 2 ? "recusada" : resp?.r === 3 ? "retirada" : hoje < proposta ? "sondagem" : hoje <= expira ? "aberta" : "expirada";
    out.ofertas.push({ clube, dia: p, proposta, expira, salario: resp?.salario ?? base.salario, anos: resp?.anos ?? base.anos, estado, tent: resp?.tent ?? 0 });
  }
  return out;
}

/** Demitido recebe propostas de clubes do mesmo tamanho ou menores. */
function propostasDeDemitido(todos: Clube[], atual: Clube, rep: number, lic: number, r: () => number): number[] {
  let pool = todos.filter((c) => c.id !== atual.id && c.reputacao <= atual.reputacao && c.reputacao >= Math.min(atual.reputacao, rep + 10) - 18 && licencaExigida(c) <= lic);
  if (pool.length < 3) pool = [...todos].filter((c) => c.id !== atual.id).sort((a, b) => a.reputacao - b.reputacao || a.id - b.id).slice(0, 12);
  pool.sort((a, b) => a.id - b.id);
  const out: number[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0].id);
  return out.sort((a, b) => b - a);
}

/** Proposta respondível agora (no máximo uma por vez). */
export const ofertaAberta = (a: Analise) => a.ofertas.find((o) => o.estado === "aberta") ?? null;

// ─── negociação ──────────────────────────────────────────────────────────

export type Pedido = { salario: number; anos: number };
export type RespostaNegociacao = { r: "aceito" | "contra" | "retirada"; salario: number; anos: number };

/**
 * O clube aceita até um teto (que depende da semente e do atributo Negociação do técnico).
 * Pedir outro prazo deixa o clube mais duro no salário. Duas contrapropostas e ele desiste.
 */
export function negociar(save: Save, o: Oferta, pedido: Pedido): RespostaNegociacao {
  const neg = save.tecnico.atributos[6] ?? 5;
  const r = rng(hash32(`${save.semente}:negocia:${o.clube.id}:${o.dia}`));
  const base = salarioTecnico(o.clube, save.tecnico.reputacao);
  let teto = base * (1.1 + Math.max(0, neg - 5) * 0.015 + r() * 0.12);
  if (pedido.anos !== o.anos) teto *= 0.95;
  if (pedido.salario <= teto) return { r: "aceito", salario: pedido.salario, anos: pedido.anos };
  if (o.tent + 1 >= 3) return { r: "retirada", salario: o.salario, anos: o.anos };
  const passo = teto >= 100_000 ? 5_000 : 500;
  return { r: "contra", salario: Math.max(o.salario, Math.floor(teto / passo) * passo), anos: pedido.anos };
}

// ─── troca de clube no meio da temporada ─────────────────────────────────

/**
 * Assina com outro clube no meio da temporada (proposta aceita, ou escolha depois da demissão).
 * Quem sai no meio do contrato paga multa na reputação; demitido perde mais.
 */
export function trocarDeClube(save: Save, liga: Liga, es: EstadoCompeticao[], novo: number, termos: Pedido, motivo: "proposta" | "demissao", resp?: RespostaOferta): Save {
  const cargo = cargoAtual(save);
  if (!cargo || cargo.clube === novo) throw new Error("troca inválida");
  if (save.partida) throw new Error("partida em andamento");
  const cs = carreiraDe(save, liga.clubes);
  const hoje = save.dia;
  const antigo = cargo.clube;

  // passagem parcial no histórico (posição de agora na competição principal)
  const compId = liga.divisaoDe.get(antigo) ?? "";
  const e = es.find((x) => x.comp.id === compId);
  const linhas = e?.tabelas.find((t) => t.linhas.some((l) => l.clube === antigo))?.linhas ?? e?.classificacao ?? [];
  const multa = motivo === "demissao" ? 5 : cs.ate > save.temporada ? 2 : 1;
  const rep = Math.max(0, save.tecnico.reputacao - multa);
  const passagem: Passagem = { ano: save.temporada, clube: antigo, comp: compId, pos: Math.max(0, linhas.findIndex((l) => l.clube === antigo) + 1), fase: 0, marcos: motivo === "demissao" ? MARCO.demitido | MARCO.saiu : MARCO.saiu, rep };

  // contratações deste ano feitas no clube antigo continuam lá
  const decisoes = save.decisoes.map((d) => (d.ano === save.temporada && d.acao === 2 && !d.clube ? { ...d, clube: antigo } : d));
  const ofertas = [...cs.ofertas.filter((o) => !(resp && o.clube === resp.clube && o.dia === resp.dia)), ...(resp ? [resp] : [])];

  return {
    ...save,
    cargos: [...save.cargos.map((c) => (c === cargo ? { ...c, fim: hoje } : c)), { clube: novo, inicio: hoje, fim: 0, titulos: 0 }],
    historico: [...save.historico, passagem],
    decisoes,
    confianca: motivo === "demissao" ? 50 : 60,
    escalacao: undefined,
    taticas: undefined,
    partida: undefined,
    fisico: { dia: hoje, moral: 60, treino: save.fisico?.treino ?? 1, jogadores: {} },
    tecnico: { ...save.tecnico, reputacao: rep },
    carreira: { ...cs, ofertas, desde: decisoes.length, ate: save.temporada + termos.anos, salario: termos.salario },
    caixa: saldoInicial(liga.clubes.get(novo)!, save.semente, save.temporada),
  };
}
