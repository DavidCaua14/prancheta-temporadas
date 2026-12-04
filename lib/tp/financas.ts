/**
 * Finanças do seu clube (spec, seção 10.4): livro-caixa da temporada, derivado do jogo.
 * O save guarda só o saldo no começo do livro (início da temporada, ou do emprego, se trocou de clube no meio dela);
 * o resto sai dos jogos, das decisões (com o dia) e da semente.
 *
 * Receitas: bilheteria (jogos em casa), TV (pela série), patrocínio e sócios (pelo tamanho do clube), premiações
 * (fases vencidas, títulos, colocação, acesso) e vendas. Despesas: salários do elenco e do técnico, estrutura
 * (CT, funcionários) e compras. Mensalidades e salários caem no último dia de cada mês.
 */
import type { Clube } from "@/lib/tp/data/pacote";
import { hash32, rng } from "@/lib/tp/rng";
import { cargoAtual, paraDia, type Dia, type Save } from "@/lib/tp/save/formato";
import type { EstadoCompeticao } from "@/lib/tp/temporada/motor";
import type { Liga } from "@/lib/tp/temporada/mundo";
import { ACAO, ehVenda } from "@/lib/tp/temporada/elencos";
import { carreiraDe } from "@/lib/tp/emprego";
import { NIVEIS_BASE, baseDe } from "@/lib/tp/base";
import { ESTADIO, LUGARES_POR_NIVEL, PUBLICO_POR_NIVEL, SETORES, ganho, manutencao } from "@/lib/tp/estrutura";
import { reais, salario } from "@/lib/tp/mercado";

/** Dinheiro com sinal (o saldo pode ser negativo). */
export const dinheiro = (v: number) => (v < 0 ? `−${reais(-v)}` : reais(v));

export type TipoLancamento = "bilheteria" | "tv" | "patrocinio" | "socios" | "premio" | "venda" | "salarios" | "tecnico" | "estrutura" | "base" | "compra" | "obras";
export type Lancamento = { dia: Dia; tipo: TipoLancamento; valor: number; texto: string };

export const NOME_LANCAMENTO: Record<TipoLancamento, string> = {
  bilheteria: "Bilheteria",
  tv: "Direitos de TV",
  patrocinio: "Patrocínio",
  socios: "Sócios-torcedores",
  premio: "Premiações",
  venda: "Venda de jogadores",
  salarios: "Salários do elenco",
  tecnico: "Salário do técnico",
  estrutura: "CT e funcionários",
  base: "Categorias de base",
  compra: "Compra de jogadores",
  obras: "Obras",
};

const arred = (v: number, passo = 1000) => Math.round(v / passo) * passo;

/** Tamanho financeiro do clube: a folha que um clube dessa reputação costuma bancar por mês. */
export const potencial = (rep: number) => 480_000 * Math.pow(1.0437, rep - 20);

/** TV por mês, pela série em que o clube joga (fora das séries: só o estadual paga, pouco). */
const TV: Record<number, number> = { 1: 1_200_000, 2: 450_000, 3: 150_000, 4: 80_000 };

/** Receitas fixas do mês. */
export function mensalidades(c: Clube, tier: number | undefined): { tv: number; patrocinio: number; socios: number } {
  const p = potencial(c.reputacao);
  return { tv: TV[tier ?? 0] ?? 20_000, patrocinio: arred(p * 0.5), socios: arred(p * 0.25) };
}

/** CT, funcionários, viagens: uma parte das receitas fixas. */
const estrutura = (c: Clube) => arred(potencial(c.reputacao) * 0.08);

/** Custo mensal das categorias de base pelo investimento escolhido. */
export const custoBase = (save: Save, c: Clube) => arred(potencial(c.reputacao) * (NIVEIS_BASE[baseDe(save).invest]?.custo ?? 0.02));

/** Saldo de um clube que o técnico acaba de assumir (pela semente: alguns chegam com dívida). */
export function saldoInicial(c: Clube, semente: number, ano: number): number {
  const r = rng(hash32(`${semente}:caixa:${c.id}:${ano}`));
  const x = r();
  const meses = x < 0.12 ? -1 + r() : 0.5 + r() * 3;
  return arred(potencial(c.reputacao) * meses, 10_000);
}

/** Saldo no começo do livro atual (save antigo: o do clube, pela semente). */
export function saldoDoLivro(save: Save, liga: Pick<Liga, "clubes">): number {
  if (save.caixa !== undefined) return save.caixa;
  const c = liga.clubes.get(cargoAtual(save)?.clube ?? -1);
  return c ? saldoInicial(c, save.semente, save.temporada) : 0;
}

/** Ingresso médio pela competição. */
function ingresso(e: EstadoCompeticao): number {
  const c = e.comp;
  if (c.categoria === "continental") return 45;
  if (c.categoria === "copa") return 28;
  if (c.categoria === "estadual") return 14;
  return ({ 1: 38, 2: 24, 3: 17, 4: 13 } as Record<number, number>)[c.tier ?? 4] ?? 13;
}

/** Prêmio pela k-ésima fase vencida no mata-mata (0 = primeira). */
function premioFase(e: EstadoCompeticao, k: number): number {
  const base = e.comp.categoria === "continental" ? 1_500_000 : e.comp.categoria === "copa" ? 700_000 : 150_000;
  return arred(base * Math.pow(1.6, k), 10_000);
}

function premioTitulo(e: EstadoCompeticao, c: Clube): number {
  const comp = e.comp;
  if (comp.id === "lib") return 60_000_000;
  if (comp.categoria === "continental") return 25_000_000;
  if (comp.categoria === "copa") return 30_000_000;
  if (comp.categoria === "estadual") return arred(2_000_000 * Math.max(0.2, c.reputacao / 40), 10_000);
  return ({ 1: 40_000_000, 2: 8_000_000, 3: 3_000_000, 4: 1_000_000 } as Record<number, number>)[comp.tier ?? 4] ?? 500_000;
}

/** Colocação final na série (pontos corridos) e acesso. */
function premioSerie(e: EstadoCompeticao, clube: number): number {
  const tier = e.comp.tier ?? 4;
  const pos = e.classificacao.findIndex((l) => l.clube === clube) + 1;
  const porPosicao = ({ 1: 1_200_000, 2: 200_000, 3: 60_000 } as Record<number, number>)[tier] ?? 0;
  const lugares = e.classificacao.length;
  const colocacao = pos ? (lugares + 1 - pos) * porPosicao : 0;
  const acesso = e.sobem.includes(clube) ? (({ 2: 5_000_000, 3: 2_000_000, 4: 800_000 } as Record<number, number>)[tier] ?? 0) : 0;
  return colocacao + acesso;
}

export type Livro = {
  inicio: Dia;
  saldoInicial: number;
  saldo: number;
  lancamentos: Lancamento[]; // em ordem de data
  receitas: Partial<Record<TipoLancamento, number>>;
  despesas: Partial<Record<TipoLancamento, number>>;
  /** Folha do elenco hoje e receitas fixas do mês (para a projeção e os limites do mercado). */
  folha: number;
  fixasMes: number;
};

/** Último dia de cada mês do ano. */
const fimDoMes = (ano: number, m: number) => paraDia(m === 12 ? ano + 1 : ano, m === 12 ? 1 : m + 1, 1) - 1;

/** Livro-caixa do seu clube na temporada, até `ate` (inclusive). */
export function livroCaixa(save: Save, liga: Liga, es: EstadoCompeticao[], ate: Dia = save.dia): Livro | null {
  const cargo = cargoAtual(save);
  const clube = cargo ? liga.clubes.get(cargo.clube) : undefined;
  if (!cargo || !clube) return null;
  const ano = save.temporada;
  const inicio = Math.max(paraDia(ano, 1, 1), cargo.inicio);
  const meu = clube.id;
  const out: Lancamento[] = [];
  const add = (dia: Dia, tipo: TipoLancamento, valor: number, texto: string) => {
    if (dia >= inicio && dia <= ate && valor) out.push({ dia, tipo, valor: Math.round(valor), texto });
  };

  // ─── decisões do emprego atual: compras, vendas e mudanças de folha (com o dia) ───
  const desde = save.carreira?.desde ?? 0;
  const doAno = save.decisoes.map((d, i) => ({ d, i })).filter(({ d, i }) => d.ano === ano && i >= desde);
  const porId = new Map(liga.todos.map((j) => [j.id, j]));
  const salarioAntes = new Map<number, number>();
  for (const d of save.decisoes.filter((x, i) => x.ano < ano || i < desde)) if ((d.acao === ACAO.contratar || d.acao === ACAO.renovar) && d.salario) salarioAntes.set(d.id, d.salario);
  const salarioDe = (id: number) => salarioAntes.get(id) ?? salario(porId.get(id)?.geral ?? 40);
  const mudancas: { dia: Dia; delta: number }[] = [];
  for (const { d } of doAno) {
    const dia = Math.max(inicio, d.dia ?? inicio);
    const nome = porId.get(d.id)?.nome ?? "jogador";
    if (d.acao === ACAO.contratar) {
      add(dia, "compra", -(d.valor ?? 0), `Compra de ${nome}`);
      mudancas.push({ dia, delta: d.salario ?? 0 });
      salarioAntes.set(d.id, d.salario ?? 0);
    } else if (ehVenda(d.acao)) {
      add(dia, "venda", d.valor ?? 0, d.acao === ACAO.vendaForcada ? `Venda forçada de ${nome}` : `Venda de ${nome}`);
      mudancas.push({ dia, delta: -salarioDe(d.id) });
    } else if (d.acao === ACAO.pegarEmprestado) {
      add(dia, "compra", -(d.valor ?? 0), `Empréstimo de ${nome} (até dezembro)`);
      mudancas.push({ dia, delta: d.salario ?? 0 });
      salarioAntes.set(d.id, d.salario ?? 0);
    } else if (d.acao === ACAO.ceder) {
      // o clube que recebe paga o salário enquanto ele estiver lá
      mudancas.push({ dia, delta: -salarioDe(d.id) });
    } else if (d.acao === ACAO.dispensar) {
      mudancas.push({ dia, delta: -salarioDe(d.id) });
    } else if (d.acao === ACAO.renovar && d.salario) {
      mudancas.push({ dia, delta: d.salario - salarioDe(d.id) });
      salarioAntes.set(d.id, d.salario);
    } else if (d.acao === ACAO.promover) {
      mudancas.push({ dia, delta: salarioDe(d.id) });
    }
  }
  const folhaEm = (dia: Dia) => liga.financas.folhaInicial + mudancas.filter((m) => m.dia <= dia).reduce((t, m) => t + m.delta, 0);

  // ─── mensalidades e salários (último dia de cada mês) ───
  const tier = liga.comps.get(liga.divisaoDe.get(meu) ?? "")?.tier;
  const fixas = mensalidades(clube, tier);
  const tecnico = carreiraDe(save, liga.clubes).salario;
  for (let m = 1; m <= 12; m++) {
    const dia = fimDoMes(ano, m);
    add(dia, "tv", fixas.tv, "Cota de TV do mês");
    add(dia, "patrocinio", fixas.patrocinio, "Patrocínio do mês");
    add(dia, "socios", fixas.socios, "Sócios-torcedores do mês");
    add(dia, "salarios", -Math.max(0, folhaEm(dia)), "Salários do elenco");
    add(dia, "tecnico", -tecnico, "Seu salário");
    add(dia, "estrutura", -(estrutura(clube) + manutencao(save, clube, dia)), "CT e funcionários");
    add(dia, "base", -custoBase(save, clube), "Categorias de base");
  }

  // ─── obras: pagas à vista no dia em que começam ───
  for (const o of save.obras ?? []) if (o.clube === meu) add(o.inicio, "obras", -o.custo, `Obra: ${SETORES[o.setor]?.nome.toLowerCase()} nível ${o.nivel}`);

  // ─── jogos: bilheteria em casa e premiações ───
  const meusJogos = es
    .flatMap((e) => e.jogos.map((j) => ({ e, j, p: e.placares[j.i] })))
    .filter((x) => x.p && (x.j.casa === meu || x.j.fora === meu))
    .sort((a, b) => a.j.data - b.j.data);
  meusJogos.forEach(({ e, j }, k) => {
    if (j.casa !== meu) return;
    // fase do time: vitórias nos 3 jogos anteriores enchem o estádio
    const vitorias = meusJogos.slice(Math.max(0, k - 3), k).filter((x) => (x.j.casa === meu ? x.p![0] > x.p![1] : x.p![1] > x.p![0])).length;
    const r = rng(hash32(`${save.semente}:publico:${e.comp.id}:${j.i}`))();
    const decisivo = j.chave ? 0.15 : 0;
    // estádio ampliado (níveis construídos): mais lugares e um pouco mais de público
    const amplia = ganho(save, meu, ESTADIO, j.data);
    const ocupacao = Math.max(0.1, Math.min(0.97, 0.15 + clube.reputacao / 260 + (vitorias - 1) * 0.06 + decisivo + r * 0.12 + amplia * PUBLICO_POR_NIVEL));
    const publico = Math.round(Math.max(3000, clube.capacidade) * (1 + amplia * LUGARES_POR_NIVEL) * ocupacao);
    add(j.data, "bilheteria", publico * ingresso(e), `${publico.toLocaleString("pt-BR")} torcedores · ${e.comp.name}`);
  });
  for (const e of es) {
    const ultimo = Math.max(0, ...e.jogos.map((j) => j.data));
    // fases vencidas no mata-mata
    const vencidos = e.confrontos
      .filter((cf) => cf.vencedor === meu)
      .map((cf) => ({ cf, dia: Math.max(...e.jogos.filter((g) => g.chave === cf.chave).map((g) => g.data)) }))
      .sort((a, b) => a.dia - b.dia);
    vencidos.forEach(({ cf, dia }, k) => add(dia, "premio", premioFase(e, k), `${e.comp.name}: passou da ${cf.fase.toLowerCase()}`));
    if (!e.fim) continue;
    if (e.campeao === meu) add(ultimo, "premio", premioTitulo(e, clube), `Título: ${e.comp.name}`);
    else if ((e.comp.categoria === "nacional" || (!e.comp.categoria && e.comp.tier)) && e.participantes.includes(meu)) add(ultimo, "premio", premioSerie(e, meu), `Campanha na ${e.comp.name}`);
  }

  out.sort((a, b) => a.dia - b.dia);
  const saldoIni = saldoDoLivro(save, liga);
  const receitas: Livro["receitas"] = {};
  const despesas: Livro["despesas"] = {};
  for (const l of out) {
    const alvo = l.valor >= 0 ? receitas : despesas;
    alvo[l.tipo] = (alvo[l.tipo] ?? 0) + l.valor;
  }
  return {
    inicio,
    saldoInicial: saldoIni,
    saldo: saldoIni + out.reduce((t, l) => t + l.valor, 0),
    lancamentos: out,
    receitas,
    despesas,
    folha: folhaEm(ate),
    fixasMes: fixas.tv + fixas.patrocinio + fixas.socios,
  };
}

/** Saldo previsto em 31/dez: o de hoje + mensalidades − salários dos meses que faltam (sem bilheteria nem prêmios). */
export function projecao(save: Save, liga: Liga, l: Livro): number {
  const clube = liga.clubes.get(cargoAtual(save)?.clube ?? -1);
  if (!clube) return l.saldo;
  let meses = 0;
  for (let m = 1; m <= 12; m++) if (fimDoMes(save.temporada, m) > save.dia) meses++;
  const tecnico = carreiraDe(save, liga.clubes).salario;
  return l.saldo + meses * (l.fixasMes - l.folha - tecnico - estrutura(clube) - manutencao(save, clube, save.dia) - custoBase(save, clube));
}

/** O que dá para gastar agora: a verba da temporada, mas nunca mais do que há em caixa; no vermelho, a folha não cresce. */
export function limites(liga: Liga, l: Livro | null): { verbaLivre: number; folhaLivre: number; vermelho: boolean } {
  const f = liga.financas;
  const vermelho = (l?.saldo ?? 0) < 0;
  const verbaLivre = Math.max(0, Math.min(f.verba - f.gasto, l ? l.saldo : Infinity));
  // no vermelho, só repõe salário de quem saiu (a folha não passa da do começo da temporada)
  const folhaLivre = vermelho ? Math.min(f.tetoFolha, f.folhaInicial) - f.folhaAtual : f.tetoFolha - f.folhaAtual;
  return { verbaLivre, folhaLivre, vermelho };
}

/** Verba de transferências que a diretoria libera na temporada: metade do caixa + uma parte das receitas fixas. */
export function verbaDaTemporada(save: Save, clubes: Map<number, Clube>, divisaoDe: Map<number, string>, comps: { id: string; tier?: number }[]): number | undefined {
  const c = clubes.get(cargoAtual(save)?.clube ?? -1);
  if (!c) return undefined;
  const tier = comps.find((x) => x.id === divisaoDe.get(c.id))?.tier;
  const f = mensalidades(c, tier);
  return Math.max(0, arred(Math.max(0, saldoDoLivro(save, { clubes })) * 0.5 + 12 * (f.tv + f.patrocinio + f.socios) * 0.06, 10_000));
}
