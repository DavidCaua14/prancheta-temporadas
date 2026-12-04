/**
 * Virada de temporada (spec, seções 10.2 e 10.3): objetivo da diretoria, balanço, reputação,
 * confiança/demissão, propostas e a nova temporada (acessos e quedas aplicados).
 * Tudo determinístico pela semente da carreira.
 */
import { fecharAnoEstat } from "@/lib/tp/estatisticas";
import { ehBrasileiro, ehNacional, type Clube, type Competicao } from "@/lib/tp/data/pacote";
import { hash32, rng } from "@/lib/tp/rng";
import { carreiraDe, licencaEm, licencaExigida, salarioTecnico } from "@/lib/tp/emprego";
import { livroCaixa, saldoInicial } from "@/lib/tp/financas";
import { fecharAnoDaBase } from "@/lib/tp/base";
import { MARCO, cargoAtual, paraDia, type Passagem, type Save } from "@/lib/tp/save/formato";
import type { EstadoCompeticao } from "./motor";
import type { Liga } from "./mundo";
import { naFase } from "@/lib/competicoes";

// ─── objetivo da diretoria ───────────────────────────────────────────────

export type Objetivo = { nivel: 0 | 1 | 2; texto: string };

const ORDEM_MATA = ["2ª fase", "3ª fase", "4ª fase", "Quartas de final", "Semifinal", "Final"];

function ordemDasSeries(comps: Map<string, Competicao>): Competicao[] {
  return [...comps.values()].filter(ehNacional).sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0));
}

/** Objetivo pelo tamanho do clube dentro da série em que ele está. */
export function objetivo(clube: Clube, compId: string, liga: Pick<Liga, "comps" | "divisoes" | "clubes">): Objetivo {
  const comp = liga.comps.get(compId);
  if (!comp) return { nivel: 1, texto: "Fazer boa campanha" };
  const ordem = ordemDasSeries(liga.comps);
  const acima = ordem[ordem.indexOf(comp) - 1];
  let nivel: 0 | 1 | 2;
  if (comp.format === "groups+knockout") {
    nivel = clube.reputacao >= 27 ? 2 : clube.reputacao >= 22 ? 1 : 0;
  } else {
    const ids = [...(liga.divisoes[compId] ?? [])].sort((a, b) => (liga.clubes.get(b)?.reputacao ?? 0) - (liga.clubes.get(a)?.reputacao ?? 0) || a - b);
    const frac = ids.indexOf(clube.id) / Math.max(1, ids.length);
    nivel = frac < 0.2 ? 2 : frac < 0.6 ? 1 : 0;
  }
  if (!acima) return { nivel, texto: ["Não cair", "Terminar na metade de cima", "Brigar pelo título"][nivel] };
  if (comp.format === "groups+knockout") return { nivel, texto: ["Fazer boa campanha nos grupos", "Passar da fase de grupos", `Subir para a ${acima.name}`][nivel] };
  if (comp.format === "round-robin+groups") return { nivel, texto: ["Não cair", "Passar para a segunda fase", `Subir para a ${acima.name}`][nivel] };
  return { nivel, texto: ["Não cair", "Brigar pelo acesso", `Subir para a ${acima.name}`][nivel] };
}

// ─── balanço ─────────────────────────────────────────────────────────────

export type Balanco = {
  comp: Competicao;
  objetivo: Objetivo;
  cumpriu: boolean;
  colocacao: string;
  pos: number;
  fase: number;
  titulo: boolean;
  acesso: boolean;
  queda: boolean;
  repAntes: number;
  repDepois: number;
  confiancaAntes: number;
  confiancaDepois: number;
  demitido: boolean;
  aviso: boolean;
  propostas: number[]; // ids de clubes interessados
  /** Outros títulos da temporada (estadual, Copa do Brasil, continentais). */
  conquistas: string[];
  /** Último ano do contrato atual do técnico. */
  contratoAte: number;
  /** Renovação oferecida pela diretoria (null: o contrato continua, ou foi demitido). */
  renovacao: Termos | null;
  /** Salário e duração de cada proposta. */
  termos: Record<number, Termos>;
};

export type Termos = { salario: number; anos: number };

const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(v)));
const PESO_SERIE: Record<number, number> = { 1: 4, 2: 3, 3: 2, 4: 1 };

export function balanco(save: Save, liga: Liga, es: EstadoCompeticao[]): Balanco | null {
  const cargo = cargoAtual(save);
  if (!cargo) return null;
  const clube = liga.clubes.get(cargo.clube)!;
  const compId = liga.divisaoDe.get(clube.id)!;
  const e = es.find((x) => x.comp.id === compId)!;
  const comp = e.comp;
  const obj = objetivo(clube, compId, liga);

  // colocação: tabela de pontos corridos, ou a do grupo (Série D)
  const grupo = comp.format === "groups+knockout" ? e.tabelas.find((t) => t.linhas.some((l) => l.clube === clube.id)) : undefined;
  const linhas = grupo ? grupo.linhas : e.classificacao;
  const pos = linhas.findIndex((l) => l.clube === clube.id) + 1;
  const meus = e.confrontos.filter((x) => x.a === clube.id || x.b === clube.id).filter((x) => ORDEM_MATA.includes(x.fase) || x.fase === "Final");
  const ultimo = meus[meus.length - 1];
  const fase = ultimo ? ORDEM_MATA.indexOf(ultimo.fase) + 1 : 0;
  const titulo = e.campeao === clube.id;
  const acesso = e.sobem.includes(clube.id);
  const queda = e.descem.includes(clube.id);

  let colocacao: string;
  if (titulo) colocacao = `Campeão da ${comp.name}`;
  else if (comp.format === "groups+knockout") colocacao = ultimo ? (/^final/i.test(ultimo.fase) ? "Vice-campeão" : `Eliminado ${naFase(ultimo.fase)}`) : `${pos}º no ${grupo?.nome ?? "grupo"}`;
  else if (comp.format === "round-robin+groups") colocacao = ultimo ? "Vice-campeão" : `${pos}º na primeira fase`;
  else colocacao = `${pos}º lugar`;
  if (acesso && !titulo) colocacao += " · acesso";
  if (queda) colocacao += " · rebaixado";

  // objetivo cumprido?
  let cumpriu: boolean;
  if (obj.nivel === 2 && comp.tier !== 1) cumpriu = acesso || titulo;
  else if (comp.format === "groups+knockout") cumpriu = obj.nivel === 1 ? pos <= 4 : pos <= 5;
  else if (comp.format === "round-robin+groups") cumpriu = obj.nivel === 1 ? pos <= 8 : !queda;
  else if (comp.tier === 1) cumpriu = obj.nivel === 2 ? pos <= 4 : obj.nivel === 1 ? pos <= 10 : !queda;
  else cumpriu = obj.nivel === 1 ? pos <= 8 : !queda;

  // títulos fora da série: estadual, Copa do Brasil, Libertadores, Sul-Americana
  const outras = es.filter((x) => !ehNacional(x.comp) && x.campeao === clube.id).map((x) => x.comp);
  const bonus = outras.reduce((t, c) => t + (c.categoria === "estadual" ? 3 : c.id === "lib" ? 14 : c.categoria === "continental" ? 9 : 8), 0);

  const w = PESO_SERIE[comp.tier ?? 4] ?? 1;
  const repAntes = save.tecnico.reputacao;
  const confiancaAntes = save.confianca;
  let delta = cumpriu ? 4 + 2 * w : -4;
  if (titulo) delta += 5 * w;
  delta += bonus;
  if (acesso) delta += 7;
  if (queda) delta -= 6;
  const confiancaDepois = lim(confiancaAntes + (cumpriu ? 15 + (titulo ? 10 : 0) : -25) + 5 * outras.length, 0, 100);
  const demitido = !cumpriu && confiancaDepois < 30;
  if (demitido) delta -= 4;
  const repDepois = lim(repAntes + delta, 0, 100);
  const cs = carreiraDe(save, liga.clubes);
  const lic = licencaEm(cs, paraDia(save.temporada, 12, 31));
  const ofertas = propostas(save, liga, clube, repDepois, cumpriu, demitido, lic);
  const rt = rng(hash32(`${save.semente}:termos:${save.temporada}`));
  const termos = Object.fromEntries(ofertas.map((id) => [id, { salario: salarioTecnico(liga.clubes.get(id)!, repDepois), anos: 1 + Math.floor(rt() * 3) }]));
  // contrato vencendo: a diretoria que gostou oferece renovar (com aumento se cumpriu); senão, ele segue até o fim
  const renovacao = demitido || cs.ate > save.temporada ? null : { salario: Math.max(cs.salario, salarioTecnico(clube, repDepois)), anos: cumpriu ? 2 : 1 };

  return {
    comp,
    objetivo: obj,
    cumpriu,
    colocacao,
    pos,
    fase,
    titulo,
    acesso,
    queda,
    repAntes,
    repDepois,
    confiancaAntes,
    confiancaDepois,
    demitido,
    aviso: !cumpriu && !demitido,
    propostas: ofertas,
    conquistas: outras.map((c) => c.nomeCompleto?.replace(/ \d{4}$/, "") ?? c.name),
    contratoAte: cs.ate,
    renovacao,
    termos,
  };
}

/** Clubes interessados (só os que a licença do técnico permite): quem vai bem recebe propostas de clubes maiores; demitido, de clubes do tamanho da reputação. */
function propostas(save: Save, liga: Liga, atual: Clube, rep: number, cumpriu: boolean, demitido: boolean, lic: number): number[] {
  const r = rng(hash32(`${save.semente}:propostas:${save.temporada}`));
  // clubes grandes exigem licença (Pro para a Série A, A para o porte da Série B)
  const todos = [...liga.clubes.values()].filter((c) => c.id !== atual.id && liga.divisaoDe.has(c.id) && licencaExigida(c) <= lic);
  let candidatos: Clube[];
  if (demitido) {
    candidatos = todos.filter((c) => c.reputacao <= rep + 12).sort((a, b) => b.reputacao - a.reputacao || a.id - b.id);
    if (candidatos.length < 3) candidatos = [...todos].sort((a, b) => a.reputacao - b.reputacao || a.id - b.id).slice(0, 12);
    candidatos = candidatos.slice(0, 15);
  } else if (cumpriu) {
    candidatos = todos
      .filter((c) => c.reputacao > atual.reputacao && c.reputacao <= rep + 22)
      .sort((a, b) => b.reputacao - a.reputacao || a.id - b.id)
      .slice(0, 10);
  } else return [];
  const escolhidos: number[] = [];
  const pool = [...candidatos];
  while (escolhidos.length < 3 && pool.length) escolhidos.push(pool.splice(Math.floor(r() * pool.length), 1)[0].id);
  return escolhidos.sort((a, b) => (liga.clubes.get(b)?.reputacao ?? 0) - (liga.clubes.get(a)?.reputacao ?? 0));
}

// ─── nova temporada ──────────────────────────────────────────────────────

/** Clubes de cada série no ano seguinte: acessos e quedas aplicados. */
export function proximasDivisoes(liga: Liga, es: EstadoCompeticao[]): Record<string, number[]> {
  const ordem = ordemDasSeries(liga.comps);
  const por = new Map(es.map((e) => [e.comp.id, e]));
  const out: Record<string, number[]> = {};
  ordem.forEach((c, k) => {
    const e = por.get(c.id)!;
    const acima = ordem[k - 1] ? por.get(ordem[k - 1].id) : undefined;
    const abaixo = ordem[k + 1] ? por.get(ordem[k + 1].id) : undefined;
    const sai = new Set([...(acima ? e.sobem : []), ...(abaixo ? e.descem : [])]);
    const ids = (liga.divisoes[c.id] ?? []).filter((id) => !sai.has(id));
    if (acima) ids.push(...acima.descem);
    if (abaixo) ids.push(...abaixo.sobem);
    out[c.id] = [...new Set(ids)].sort((a, b) => a - b);
  });
  return out;
}

/** Aplica a virada. `escolha` = id do clube cuja proposta foi aceita (null = fica no clube). */
export function aplicarVirada(save: Save, liga: Liga, es: EstadoCompeticao[], b: Balanco, escolha: number | null): Save {
  const cargoAntigo = cargoAtual(save);
  const ano = save.temporada + 1;
  const inicio = paraDia(ano, 1, 10);
  const muda = escolha !== null && escolha !== cargoAntigo?.clube;
  if (b.demitido && !muda) throw new Error("demitido precisa aceitar uma proposta");

  const cs = carreiraDe(save, liga.clubes);
  const termos = muda ? b.termos[escolha!] : (b.renovacao ?? { salario: cs.salario, anos: cs.ate - save.temporada });
  // sair com contrato em vigor custa um pouco de reputação (multa rescisória)
  const multa = muda && !b.demitido && cs.ate > save.temporada ? 1 : 0;
  const cargos = save.cargos.map((c) => (c === cargoAntigo ? { ...c, titulos: c.titulos + (b.titulo ? 1 : 0) + (b.conquistas?.length ?? 0), fim: muda ? save.dia : 0 } : c));
  if (muda) cargos.push({ clube: escolha!, inicio, fim: 0, titulos: 0 });

  const passagem: Passagem = {
    ano: save.temporada,
    clube: cargoAntigo?.clube ?? 0,
    comp: b.comp.id,
    pos: b.pos,
    fase: b.fase,
    marcos: (b.titulo ? MARCO.titulo : 0) | (b.acesso ? MARCO.acesso : 0) | (b.queda ? MARCO.queda : 0) | (b.cumpriu ? MARCO.cumpriu : 0) | (b.demitido ? MARCO.demitido : 0),
    rep: b.repDepois,
  };

  // o técnico evolui um pouco a cada temporada (mais quando cumpre o objetivo)
  const r = rng(hash32(`${save.semente}:evolucao:${save.temporada}`));
  const atributos = [...save.tecnico.atributos];
  for (let k = 0; k < (b.cumpriu ? 2 : 1); k++) {
    const i = Math.floor(r() * atributos.length);
    atributos[i] = Math.min(20, atributos[i] + 1);
  }

  return {
    ...save,
    temporada: ano,
    dia: inicio,
    resultados: {},
    divisoes: proximasDivisoes(liga, es),
    vagas: proximasVagas(liga, es),
    // pré-temporada: todo mundo inteiro, cartões zerados, moral de volta ao normal (o treino escolhido continua)
    fisico: { dia: inicio, moral: 60, treino: muda ? 1 : (save.fisico?.treino ?? 1), jogadores: {} },
    cargos,
    historico: [...save.historico, passagem],
    confianca: muda ? 60 : b.confiancaDepois,
    tecnico: { ...save.tecnico, idade: save.tecnico.idade + 1, reputacao: Math.max(0, b.repDepois - multa), atributos },
    // base: guarda investimento, treino e jogos da temporada (a evolução e a próxima turma dependem disso)
    base: fecharAnoDaBase(save),
    // estatísticas: a temporada fechada vai para o arquivo; a nova começa do zero
    estat: undefined,
    estatAnos: fecharAnoEstat(save, es),
    // caixa: quem fica leva o saldo de 31/dez; clube novo começa com o caixa dele
    caixa: muda ? saldoInicial(liga.clubes.get(escolha!)!, save.semente, ano) : (livroCaixa(save, liga, es, paraDia(save.temporada, 12, 31))?.saldo ?? save.caixa),
    carreira: {
      licenca: licencaEm(cs, inicio),
      ...(cs.curso && cs.curso.fim > inicio ? { curso: cs.curso } : {}),
      ate: muda || b.renovacao ? save.temporada + Math.max(1, termos?.anos ?? 1) : cs.ate,
      salario: termos?.salario ?? cs.salario,
      ofertas: [],
      desde: 0,
    },
  };
}

/**
 * Vagas brasileiras nas copas sul-americanas do ano seguinte (as estrangeiras continuam as do pacote):
 * campeões da Libertadores, Copa do Brasil e Sul-Americana, depois a tabela da Série A.
 * 6 na fase de grupos e 2 na 2ª fase da Libertadores; os 6 seguintes na Sul-Americana.
 */
export function proximasVagas(liga: Liga, es: EstadoCompeticao[]): Record<string, number[]> | undefined {
  const por = (id: string) => es.find((e) => e.comp.id === id);
  const topo = ordemDasSeries(liga.comps)[0];
  const a = topo ? por(topo.id) : undefined;
  if (!por("lib") || !a) return undefined;
  const fila: number[] = [];
  const add = (id?: number) => {
    if (id && ehBrasileiro(liga.clubes.get(id) ?? { uf: "" }) && !fila.includes(id)) fila.push(id);
  };
  add(por("lib")?.campeao);
  add(por("cdb")?.campeao);
  add(por("sula")?.campeao);
  for (const l of a.classificacao) add(l.clube);
  return { "lib:3": fila.slice(0, 6), "lib:1": fila.slice(6, 8), "sula:1": fila.slice(8, 14) };
}
