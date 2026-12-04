import type { Clube, Competicao } from "@/lib/tp/data/pacote";
import { PACOTE_ATUAL } from "@/lib/tp/data/pacote";
import { comecarObra, fisicoEm, motivoSemObra } from "@/lib/tp/estrutura";
import { novaSemente, rng, semente as sem } from "@/lib/tp/rng";
import { checksum, desempacotar, empacotar } from "@/lib/tp/save/codec";
import { ATRIBUTOS_TECNICO, CONFIANCA_INICIAL, FORMATO, cargoAtual, paraDia, type Save } from "@/lib/tp/save/formato";
import { chaveLocal, gravarLocal, lerLocal, type Resumo, type SaveLocal } from "@/lib/tp/save/local";
import { baixarArquivo, enviar, lerLinha } from "@/lib/tp/save/nuvem";
import { estados, proximoJogo, simularAte } from "@/lib/tp/temporada/motor";
import type { Liga } from "@/lib/tp/temporada/mundo";
import { aplicarVirada, balanco } from "@/lib/tp/temporada/virada";

import { LICENCAS, analisar, carreiraDe, negociar, proximoCurso, salarioTecnico, trocarDeClube, type Oferta, type Pedido } from "@/lib/tp/emprego";
import { REPUTACAO_INICIAL, type NovoTecnico } from "@/lib/tp/tecnico";
import { livroCaixa, saldoInicial } from "@/lib/tp/financas";
import { ACAO } from "@/lib/tp/temporada/elencos";
import { ehExterior } from "@/lib/tp/exterior";
import { MORAL_RECUSA_EXTERIOR, vendaForcada } from "@/lib/tp/vendas";
import { baseDe } from "@/lib/tp/base";

/** Atributos iniciais do técnico (1–20): modestos, pela semente e pelo estilo. Sobem com a carreira. */
function atributosIniciais(seed: number, t: NovoTecnico): number[] {
  const r = rng(sem(seed, "tecnico:atributos"));
  const base = 5;
  return ATRIBUTOS_TECNICO.map((nome) => {
    let v = base + Math.floor(r() * 5) - 1;
    if (nome === "Tática" && t.estilo !== 1) v += 1;
    if (nome === "Motivação" && t.estilo === 0) v += 1;
    if (nome === "Disciplina" && t.estilo === 2) v += 1;
    if (nome === "Adaptação" && t.estilo === 1) v += 1;
    return Math.max(1, Math.min(20, v));
  });
}

export function novaCarreira(t: NovoTecnico, clube: Clube, temporada: number): Save {
  const seed = novaSemente();
  const dia = paraDia(temporada, 1, 10); // pré-temporada
  return {
    formato: FORMATO,
    pacote: { ...PACOTE_ATUAL },
    semente: seed,
    temporada,
    dia,
    tecnico: { ...t, reputacao: REPUTACAO_INICIAL, atributos: atributosIniciais(seed, t) },
    cargos: [{ clube: clube.id, inicio: dia, fim: 0, titulos: 0 }],
    resultados: {},
    historico: [],
    confianca: CONFIANCA_INICIAL,
    decisoes: [],
    // primeiro contrato: duas temporadas, licença básica
    carreira: { licenca: 0, ate: temporada + 1, salario: salarioTecnico(clube, REPUTACAO_INICIAL), ofertas: [], desde: 0 },
    caixa: saldoInicial(clube, seed, temporada),
  };
}

export function resumir(s: Save, clubes: Map<number, Clube>, comps: Map<string, Competicao>, divisaoDe?: Map<number, string>): Resumo {
  const cargo = cargoAtual(s);
  const clube = cargo ? clubes.get(cargo.clube) : undefined;
  const comp = clube ? (divisaoDe?.get(clube.id) ?? clube.competicao) : "";
  return {
    c: (clube?.nome ?? "Sem clube").slice(0, 32),
    l: (comps.get(comp)?.name ?? "").slice(0, 24),
    s: s.temporada,
    r: s.tecnico.reputacao,
    t: s.cargos.reduce((n, c) => n + c.titulos, 0),
  };
}

export type EstadoNuvem = "sincronizado" | "pendente" | "conflito" | "sem-conexao";

export class SaveDesatualizado extends Error {
  constructor() {
    super("A carreira mudou em outra tela. Recarregando com a versão mais nova.");
    this.name = "SaveDesatualizado";
  }
}

/** O save gravado no aparelho está à frente do que se quer gravar? (temporada, dia, decisões e placares) */
async function maisAdiantado(arquivo: Uint8Array, novo: Save): Promise<boolean> {
  let velho: Save;
  try {
    velho = await desempacotar(arquivo);
  } catch {
    return false;
  }
  if (velho.temporada !== novo.temporada) return velho.temporada > novo.temporada;
  if (velho.dia !== novo.dia) return velho.dia > novo.dia;
  if (velho.decisoes.length > novo.decisoes.length) return true;
  const jogos = (x: Save) => Object.values(x.resultados).reduce((t, r) => t + r.length, 0);
  return jogos(velho) > jogos(novo);
}

/** Salva no aparelho e tenta copiar para a nuvem. O jogo nunca espera a nuvem para seguir. */
export async function salvar(uid: string, s: Save, resumo: Resumo, agora = false): Promise<{ local: SaveLocal; nuvem: EstadoNuvem }> {
  const anterior = await lerLocal(uid);
  // trava contra tela desatualizada: nunca grava por cima de um save mais adiantado (outra aba, tela velha)
  if (anterior && (await maisAdiantado(anterior.arquivo, s))) {
    if (typeof window !== "undefined") window.location.reload();
    throw new SaveDesatualizado();
  }
  const { arquivo, checksum: ck, bytes } = await empacotar(s);
  const local: SaveLocal = { chave: chaveLocal(uid), slot: 0, arquivo, checksum: ck, bytes, resumo, atualizado: Date.now(), nuvem: anterior?.nuvem ?? null, usuario: uid };
  await gravarLocal(local);
  return { local, nuvem: await sincronizar(uid, local, agora) };
}

/** Envios para a nuvem: no máximo 1 a cada 3 minutos (spec, R4), salvo nos checkpoints (`agora`). */
export const INTERVALO_NUVEM_MS = 3 * 60 * 1000;
const chaveEnvio = (uid: string) => `tp:ultimo-envio:${uid}`;

function podeEnviar(uid: string): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(chaveEnvio(uid)) ?? 0) >= INTERVALO_NUVEM_MS;
  } catch {
    return true;
  }
}

export async function sincronizar(uid: string, local: SaveLocal, agora = false): Promise<EstadoNuvem> {
  if (local.nuvem?.checksum === local.checksum) return "sincronizado";
  if (!agora && !podeEnviar(uid)) return "pendente"; // salvo no aparelho; sobe no próximo checkpoint
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "sem-conexao"; // sobe quando a internet voltar
  try {
    localStorage.setItem(chaveEnvio(uid), String(Date.now()));
  } catch {}
  // rede travada não pode prender o jogo: depois de 10 s, fica para o próximo envio
  const r = await Promise.race([enviar(uid, local), new Promise<{ erro: string }>((ok) => setTimeout(() => ok({ erro: "tempo esgotado" }), 10000))]);
  if ("ok" in r) {
    await gravarLocal({ ...local, nuvem: { versao: r.versao, checksum: local.checksum } });
    return "sincronizado";
  }
  if ("conflito" in r) return "conflito";
  return typeof navigator !== "undefined" && !navigator.onLine ? "sem-conexao" : "pendente";
}

export type Carregada = { save: Save; local: SaveLocal; nuvem: EstadoNuvem } | null;

/**
 * Abre a carreira da conta: aparelho primeiro; se não houver (ou a nuvem for mais nova
 * e o aparelho não tiver mudanças), baixa da nuvem. Conflito real é devolvido para a tela decidir.
 */
export async function carregar(uid: string): Promise<Carregada> {
  const local = await lerLocal(uid);
  let linha = null;
  let online = true;
  try {
    // sem internet (ou rede travada), segue com o save do aparelho: o jogo abre offline
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Error("offline");
    linha = await Promise.race([lerLinha(), new Promise<never>((_, nao) => setTimeout(() => nao(new Error("tempo esgotado")), 6000))]);
  } catch {
    online = false;
  }

  const localMudou = local && local.nuvem?.checksum !== local.checksum;
  const nuvemMaisNova = linha && linha.checksum !== local?.checksum && linha.version > (local?.nuvem?.versao ?? 0);

  if (nuvemMaisNova && !localMudou) {
    const arquivo = await baixarArquivo(uid);
    if (checksum(arquivo) !== linha!.checksum) throw new Error("arquivo da nuvem não confere");
    const novo: SaveLocal = {
      chave: chaveLocal(uid),
      slot: 0,
      arquivo,
      checksum: linha!.checksum,
      bytes: arquivo.length,
      resumo: linha!.summary,
      atualizado: Date.now(),
      nuvem: { versao: linha!.version, checksum: linha!.checksum },
      usuario: uid,
    };
    await gravarLocal(novo);
    return { save: await desempacotar(arquivo), local: novo, nuvem: "sincronizado" };
  }
  if (!local) return null;
  const save = await desempacotar(local.arquivo);
  if (nuvemMaisNova && localMudou) return { save, local, nuvem: "conflito" };
  const nuvem = !online ? "sem-conexao" : await sincronizar(uid, local);
  return { save, local, nuvem };
}

/** Só diz se a conta tem carreira (aparelho ou nuvem), sem baixar nada grande. */
export async function temCarreira(uid: string): Promise<boolean> {
  if (await lerLocal(uid)) return true;
  return Boolean(await lerLinha());
}

/** Conflito: o jogador escolhe qual versão fica. */
export async function resolverConflito(uid: string, manter: "aparelho" | "nuvem"): Promise<Carregada> {
  const linha = await lerLinha();
  const local = await lerLocal(uid);
  if (!linha || !local) return carregar(uid);
  if (manter === "nuvem") {
    // marca o aparelho como "sem mudanças" para o carregar() baixar a versão da nuvem
    await gravarLocal({ ...local, checksum: "descartado", nuvem: { versao: 0, checksum: "descartado" } });
    return carregar(uid);
  }
  // fica o do aparelho: assume a versão da nuvem como base e envia por cima
  const base = { ...local, nuvem: { versao: linha.version, checksum: linha.checksum } };
  await gravarLocal(base);
  const nuvem = await sincronizar(uid, base);
  return { save: await desempacotar(base.arquivo), local: (await lerLocal(uid)) ?? base, nuvem };
}

/**
 * "Continuar": simula tudo até o próximo jogo do seu clube (inclusive), ou só `dias` dias. Se o seu clube não tem mais
 * jogos na temporada, simula até o fim dela. Salva no aparelho e tenta copiar para a nuvem.
 */
export async function avancar(uid: string, save: Save, liga: Liga, dias?: number): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  const es = estados(liga.mundo);
  const cargo = cargoAtual(save);
  const prox = cargo ? proximoJogo(es, cargo.clube) : null;
  let ate = prox ? prox.jogo.data : paraDia(save.temporada, 12, 31);
  // "Avançar N dias" (ex.: uma semana de mercado): para antes do próximo jogo, se ele estiver longe
  // (nunca passa por cima do dia do seu jogo: ele é jogado ao vivo ou pelo "Simular")
  if (dias !== undefined) ate = Math.min(prox ? prox.jogo.data - 1 : ate, save.dia + dias);
  const resultados = simularAte(liga.mundo, ate);
  let novo: Save = { ...save, dia: Math.max(save.dia, ate), resultados };
  liga.mundo.resultados = resultados;
  // fim da janela de julho com o caixa no vermelho: a diretoria vende para cobrir
  const fimJulho = paraDia(save.temporada, 7, 31);
  if (cargo && save.dia <= fimJulho && novo.dia > fimJulho) {
    const livro = livroCaixa(novo, liga, estados(liga.mundo), fimJulho);
    const vendas = livro ? vendaForcada(novo, liga, livro.saldo) : [];
    if (vendas.length) novo = { ...novo, decisoes: [...novo.decisoes, ...vendas.map((v) => ({ id: v.jogador.id, ano: save.temporada, acao: ACAO.vendaForcada, valor: v.valor, clube: v.comprador.id, dia: fimJulho }))] };
  }
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

/** Fim de temporada: aplica a virada (com a proposta aceita, ou null para ficar) e salva. */
export async function virar(uid: string, save: Save, liga: Liga, escolha: number | null): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  const es = estados({ ...liga.mundo, resultados: save.resultados });
  const b = balanco(save, liga, es);
  if (!b) throw new Error("sem cargo");
  const novo = aplicarVirada(save, liga, es, b, escolha);
  const comps = liga.comps;
  const divisaoDe = new Map<number, string>();
  for (const [comp, ids] of Object.entries(novo.divisoes ?? {})) for (const id of ids) divisaoDe.set(id, comp);
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, comps, divisaoDe), true); // fim de temporada: checkpoint
  return { save: novo, ...r };
}

/** Decisão sobre um jogador (promover, dispensar, pôr/tirar à venda, vender, recusar proposta). Fica no save. */
export async function decidir(
  uid: string,
  save: Save,
  liga: Liga,
  id: number,
  acao: number,
  extra: { valor?: number; clube?: number } = {},
  { semCastigo = false }: { semCastigo?: boolean } = {},
): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  exigirSemPartida(save);
  let novo: Save = { ...save, decisoes: [...save.decisoes, { id, ano: save.temporada, acao, ...extra, dia: save.dia }] };
  // recusar proposta do exterior: o jogador (e o vestiário) ficam chateados (não quando foi o comprador que desistiu)
  if (acao === ACAO.recusarProposta && ehExterior(extra.clube) && !semCastigo) {
    const f = fisicoEm(save, liga.clubes, save.dia);
    novo = { ...novo, fisico: { ...f, moral: Math.max(20, f.moral - MORAL_RECUSA_EXTERIOR) } };
  }
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

/** Fecha uma contratação: valor pago ao clube (0 se livre) e salário acertado com o jogador. */
export async function contratar(
  uid: string,
  save: Save,
  liga: Liga,
  id: number,
  valor: number,
  salario: number,
  anos = 3,
  promessa = false,
): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  exigirSemPartida(save);
  // promessa de titular: começa a contar a partir de agora
  let fisico = save.fisico;
  if (promessa) {
    const f = fisicoEm(save, liga.clubes, save.dia);
    const e = f.jogadores[id] ?? { cond: 100 };
    fisico = { ...f, jogadores: { ...f.jogadores, [id]: { ...e, prom: [f.partidas ?? 0, e.tit ?? 0, 0] } } };
  }
  const novo: Save = { ...save, ...(fisico ? { fisico } : {}), decisoes: [...save.decisoes, { id, ano: save.temporada, acao: 2, valor, salario, anos, ...(promessa ? { promessa: 1 } : {}), dia: save.dia }] };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

/** Empréstimo de um jogador de outro clube até dezembro: taxa paga agora, salário todo por sua conta. */
export async function pegarEmprestado(uid: string, save: Save, liga: Liga, id: number, dono: number, taxa: number, salario: number): Promise<Salvo> {
  exigirSemPartida(save);
  const meu = cargoAtual(save)?.clube;
  if (!meu) throw new Error("sem clube");
  const novo: Save = { ...save, decisoes: [...save.decisoes, { id, ano: save.temporada, acao: ACAO.pegarEmprestado, valor: taxa, salario, clube: dono, para: meu, dia: save.dia }] };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

/** Empresta o seu jogador até dezembro a um clube onde ele joga sempre. */
export async function ceder(uid: string, save: Save, liga: Liga, id: number, destino: number): Promise<Salvo> {
  exigirSemPartida(save);
  const meu = cargoAtual(save)?.clube;
  if (!meu) throw new Error("sem clube");
  const novo: Save = { ...save, decisoes: [...save.decisoes, { id, ano: save.temporada, acao: ACAO.ceder, clube: destino, para: meu, dia: save.dia }] };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

/** Checkpoint (sair da página, fim de temporada): envia o save do aparelho se ele mudou. */
export async function enviarAgora(uid: string): Promise<EstadoNuvem | null> {
  const local = await lerLocal(uid);
  return local ? sincronizar(uid, local, true) : null;
}

/** Salva escalação e tática do seu clube (e, se vier, as táticas A/B/C). */
export async function salvarEscalacao(uid: string, save: Save, liga: Liga, escalacao: NonNullable<Save["escalacao"]>, taticas?: Save["taticas"]): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  exigirSemPartida(save);
  const novo: Save = { ...save, escalacao, ...(taticas ? { taticas } : {}) };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

/**
 * Antes da partida ao vivo: simula todas as séries até a véspera do jogo do seu clube.
 * Devolve o save atualizado (ou o mesmo, se já está na véspera).
 */
export async function prepararPartida(uid: string, save: Save, liga: Liga, dataDoJogo: number): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem } | null> {
  const vespera = dataDoJogo - 1;
  if (save.dia >= vespera) return null;
  const resultados = simularAte({ ...liga.mundo, resultados: save.resultados }, vespera);
  const novo: Save = { ...save, dia: vespera, resultados };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

/** Fim da partida ao vivo: grava o placar dela e simula os outros jogos do mesmo dia. */
export async function registrarPartida(
  uid: string,
  save: Save,
  liga: Liga,
  compId: string,
  indice: number,
  dataDoJogo: number,
  placar: [number, number],
  fisico?: Save["fisico"],
  estat?: Save["estat"],
): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  const ctx = new Map(liga.mundo.ctx);
  const c = ctx.get(compId)!;
  ctx.set(compId, { ...c, fixos: new Map([[indice, [Math.min(15, placar[0]), Math.min(15, placar[1])] as [number, number]]]) });
  const resultados = simularAte({ ...liga.mundo, ctx, resultados: save.resultados }, dataDoJogo);
  const novo: Save = { ...save, dia: Math.max(save.dia, dataDoJogo), resultados, partida: undefined, ...(fisico ? { fisico } : {}), ...(estat ? { estat } : {}) };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe), true); // fim de jogo: checkpoint da nuvem
  return { save: novo, ...r };
}

/** Intensidade do treino do seu clube (0 leve, 1 normal, 2 forte). Vale a partir de hoje. */
export async function salvarTreino(uid: string, save: Save, liga: Liga, treino: number): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  const fisico = { ...fisicoEm(save, liga.clubes, save.dia), treino };
  const novo: Save = { ...save, fisico };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

/** Guarda a partida ao vivo em andamento (minuto, intervalo e mudanças do técnico). Só no aparelho com frequência. */
export async function salvarPartida(uid: string, save: Save, liga: Liga, partida: NonNullable<Save["partida"]>): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  const novo: Save = { ...save, partida };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

export class PartidaEmAndamento extends Error {
  constructor() {
    super("Termine a partida em andamento antes de mexer no elenco.");
  }
}

/** Com partida em andamento, o elenco e a escalação ficam travados (senão daria para mudar o jogo pela metade). */
function exigirSemPartida(save: Save) {
  if (save.partida) throw new PartidaEmAndamento();
}

/** Renova o contrato de um jogador do seu clube (novo salário, mais `anos` a partir desta temporada). */
export async function renovar(uid: string, save: Save, liga: Liga, id: number, salario: number, anos: number): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  exigirSemPartida(save);
  const novo: Save = { ...save, decisoes: [...save.decisoes, { id, ano: save.temporada, acao: 7, salario, anos, dia: save.dia }] };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

/** Manda o olheiro observar um jogador (relatório chega em 7 dias). */
export async function observar(uid: string, save: Save, liga: Liga, id: number): Promise<{ save: Save; local: SaveLocal; nuvem: EstadoNuvem }> {
  const novo: Save = { ...save, decisoes: [...save.decisoes, { id, ano: save.temporada, acao: 8, dia: save.dia }] };
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, liga.divisaoDe));
  return { save: novo, ...r };
}

type Salvo = { save: Save; local: SaveLocal; nuvem: EstadoNuvem };

async function gravar(uid: string, novo: Save, liga: Liga, agora = false): Promise<Salvo> {
  const divisaoDe = liga.divisaoDe;
  const r = await salvar(uid, novo, resumir(novo, liga.clubes, liga.comps, divisaoDe), agora);
  return { save: novo, ...r };
}

/**
 * Resposta a uma proposta de emprego aberta: aceitar (troca de clube na hora), recusar, ou pedir outros termos.
 * Negociando, o clube pode aceitar (troca na hora), fazer contraproposta ou desistir.
 */
export async function responderOferta(
  uid: string,
  save: Save,
  liga: Liga,
  o: Oferta,
  acao: "aceitar" | "recusar" | "negociar",
  pedido?: Pedido,
): Promise<Salvo & { negociacao?: "aceito" | "contra" | "retirada" }> {
  exigirSemPartida(save);
  const es = estados({ ...liga.mundo, resultados: save.resultados });
  const atual = analisar(save, liga, es).ofertas.find((x) => x.clube.id === o.clube.id && x.dia === o.dia);
  if (!atual || atual.estado !== "aberta") throw new Error("proposta não está mais aberta");
  const cs = carreiraDe(save, liga.clubes);
  const base = { clube: o.clube.id, dia: o.dia, tent: atual.tent, salario: atual.salario, anos: atual.anos };
  const semEsta = cs.ofertas.filter((x) => !(x.clube === o.clube.id && x.dia === o.dia));
  if (acao === "recusar") return gravar(uid, { ...save, carreira: { ...cs, ofertas: [...semEsta, { ...base, r: 2 }] } }, liga);
  if (acao === "aceitar") {
    const novo = trocarDeClube(save, liga, es, o.clube.id, { salario: atual.salario, anos: atual.anos }, "proposta", { ...base, r: 1 });
    return gravar(uid, novo, liga, true);
  }
  const n = negociar(save, atual, pedido ?? { salario: atual.salario, anos: atual.anos });
  if (n.r === "aceito") {
    const novo = trocarDeClube(save, liga, es, o.clube.id, { salario: n.salario, anos: n.anos }, "proposta", { ...base, r: 1, tent: atual.tent + 1, salario: n.salario, anos: n.anos });
    return { ...(await gravar(uid, novo, liga, true)), negociacao: "aceito" };
  }
  const resp = { ...base, r: n.r === "retirada" ? 3 : 0, tent: atual.tent + 1, salario: n.salario, anos: n.anos };
  return { ...(await gravar(uid, { ...save, carreira: { ...cs, ofertas: [...semEsta, resp] } }, liga)), negociacao: n.r };
}

/** Demitido no meio da temporada: assina com um dos clubes que fizeram proposta. */
export async function assinarDepoisDaDemissao(uid: string, save: Save, liga: Liga, clube: number): Promise<Salvo> {
  const es = estados({ ...liga.mundo, resultados: save.resultados });
  const d = analisar(save, liga, es).demissao;
  if (!d || !d.propostas.includes(clube)) throw new Error("sem demissão");
  const c = liga.clubes.get(clube)!;
  const termos = { salario: salarioTecnico(c, Math.max(0, save.tecnico.reputacao - 5)), anos: 1 };
  const novo = trocarDeClube(save, liga, es, clube, termos, "demissao", { clube, dia: d.dia, r: 4, tent: 0, ...termos });
  return gravar(uid, novo, liga, true);
}

/** Começa o curso da próxima licença (leva semanas; enquanto isso o time rende um pouco menos). */
export async function fazerCurso(uid: string, save: Save, liga: Liga): Promise<Salvo> {
  const cs = carreiraDe(save, liga.clubes);
  const p = proximoCurso(cs, save.tecnico.reputacao, save.dia);
  if (!p?.ok) throw new Error("curso indisponível");
  const licenca = Math.max(cs.licenca, cs.curso && cs.curso.fim <= save.dia ? cs.curso.nivel : 0);
  return gravar(uid, { ...save, carreira: { ...cs, licenca, curso: { nivel: p.nivel, fim: save.dia + LICENCAS[p.nivel].dias } } }, liga);
}

/** Investimento nas categorias de base (0 baixo, 1 médio, 2 alto): custa por mês e forma a turma do ano que vem. */
export async function salvarBase(uid: string, save: Save, liga: Liga, invest: number): Promise<Salvo> {
  const b = baseDe(save);
  return gravar(uid, { ...save, base: { ...b, invest } }, liga);
}

/** Começa uma obra (CT, departamento médico ou estádio) no seu clube: paga hoje, fica pronta em alguns dias. */
export async function iniciarObra(uid: string, save: Save, liga: Liga, setor: number, saldo: number): Promise<Salvo> {
  exigirSemPartida(save);
  const c = liga.clubes.get(cargoAtual(save)?.clube ?? -1);
  if (!c) throw new Error("sem clube");
  const motivo = motivoSemObra(save, c, setor, saldo);
  if (motivo) throw new Error(motivo);
  return gravar(uid, comecarObra(save, c, setor), liga, true);
}
