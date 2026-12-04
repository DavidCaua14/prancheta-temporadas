/**
 * Elencos ano a ano (spec, seções 10.7 e 10.8): evolução, chegada dos jovens da base, decisões do
 * técnico (promover/dispensar), dispensas automáticas dos outros clubes e aposentadoria (34+, base.ts).
 * Quem é dispensado vira jogador livre (clube 0) e continua no mundo; quem se aposenta sai.
 *
 * Tudo é recalculado a partir de pacote + semente + histórico + decisões do técnico (o save só guarda
 * as decisões).
 */
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { MOLDE, gerarNome } from "@/lib/tp/data/nomes";
import { valorDeMercado } from "@/lib/tp/mercado";
import { hash32, rng } from "@/lib/tp/rng";
import { paraDia, type Save } from "@/lib/tp/save/formato";
import { NOTA_MAX, anoNascimento, evoluirUmAno } from "./evolucao";
import { NIVEIS_BASE, baseDe, chanceAposentar, empurraoPorJogos, investQueFormou } from "@/lib/tp/base";
import { CT, EVOLUCAO_POR_NIVEL, ganho } from "@/lib/tp/estrutura";
import { ehExterior } from "@/lib/tp/exterior";

export const LIVRE = 0; // "clube" dos jogadores livres
export const APOSENTADO = -1; // pendurou as chuteiras (sai do mundo)
export const EXTERIOR = -2; // vendido para o exterior (sai do mundo)

/** Quem se aposentou no começo de cada temporada (vira notícia). clube: onde jogava. */
export type Aposentadoria = { id: number; nome: string; clube: number; geral: number; ano: number };
export const JOVENS_POR_ANO = 3; // jovens que cada clube recebe por temporada
export const JOVENS_SEU_CLUBE = 4; // o clube do técnico recebe um a mais, para ter escolha
export const LIMITE_ELENCO = 32; // elenco principal do seu clube
const LIMITE_IA = 32; // os outros clubes mantêm no máximo isso (ou o tamanho real inicial, se maior)

/**
 * Ações do técnico guardadas no save. Empréstimos valem até o fim da temporada: o jogador volta na virada.
 * - vendaForcada: a diretoria vendeu para pagar as contas (como vender).
 * - pegarEmprestado: `clube` = dono, `para` = seu clube; `valor` = taxa, `salario` = o que você paga.
 * - ceder: emprestar o seu jogador; `clube` = quem recebe, `para` = seu clube (para onde ele volta).
 */
export const ACAO = { promover: 0, dispensar: 1, contratar: 2, listar: 3, vender: 4, recusarProposta: 5, tirarDaVenda: 6, renovar: 7, observar: 8, vendaForcada: 9, pegarEmprestado: 10, ceder: 11 } as const;
export type Decisao = { id: number; ano: number; acao: number; valor?: number; salario?: number; clube?: number; anos?: number; promessa?: number; dia?: number; para?: number };
export const ehVenda = (acao: number) => acao === ACAO.vender || acao === ACAO.vendaForcada;

/** Empréstimo em andamento nesta temporada: `de` = dono, `para` = onde joga até dezembro. */
export type Emprestimo = { de: number; para: number };

/** contratoAte: último ano do contrato (vale até o fim daquela temporada). */
export type JogadorNoAno = Jogador & { base?: boolean; contratoAte?: number; emprestimo?: Emprestimo };

/** Transferência entre clubes da IA (vira notícia). janela 0 = janeiro, 1 = julho. */
export type Transferencia = { id: number; de: number; para: number; valor: number; ano: number; janela: 0 | 1 };

/** Contrato dos jogadores do pacote: termina entre 1 e 4 anos depois (sempre o mesmo para o mesmo jogador). */
const contratoInicial = (id: number, anoPacote: number) => anoPacote + 1 + (hash32(`contrato:${id}`) % 4);

/** Ids dos jovens: 2.000.000 + (ano − 2000) × 100.000 + clube × 10 + ordem (únicos e estáveis). */
const idJovem = (ano: number, clube: number, k: number) => 2_000_000 + (ano - 2000) * 100_000 + clube * 10 + k;

/** Jovens que chegam à base de um clube no início da temporada `ano`. Clube maior forma jogadores melhores. */
export function jovensDaBase(clube: Clube, ano: number, semente: number, qtd: number, extra: { geral: number; potencial: number } = { geral: 0, potencial: 0 }): Jogador[] {
  const r = rng(hash32(`${semente}:base:${clube.id}:${ano}`));
  const usados = new Set<string>();
  return Array.from({ length: qtd }, (_, k) => {
    const idade = 16 + Math.floor(r() * 3);
    const geral = Math.round(28 + clube.reputacao * 0.3 + (r() - 0.5) * 8) + extra.geral;
    const potencial = Math.min(NOTA_MAX, Math.round(geral + 8 + r() * 18 + clube.reputacao * 0.1) + extra.potencial - extra.geral);
    const mes = String(1 + Math.floor(r() * 12)).padStart(2, "0");
    const dia = String(1 + Math.floor(r() * 28)).padStart(2, "0");
    return {
      id: idJovem(ano, clube.id, k),
      clube: clube.id,
      nome: gerarNome(r, usados),
      nascimento: `${ano - idade}-${mes}-${dia}`,
      posicao: MOLDE[Math.floor(r() * MOLDE.length)] as Jogador["posicao"],
      pe: r() < 0.25 ? "E" : "D",
      nacionalidade: "BR",
      geral,
      potencial,
      numero: 0,
    };
  });
}

/** Clube do técnico em cada temporada (histórico + emprego atual). */
export function clubeDoTecnico(save: Save): (ano: number) => number | undefined {
  const porAno = new Map(save.historico.map((h) => [h.ano, h.clube]));
  const atual = save.cargos.find((c) => c.fim === 0)?.clube;
  return (ano) => (ano === save.temporada ? atual : porAno.get(ano));
}

type Estado = { j: Jogador; geral: number; potencial: number; clube: number; base: boolean; contrato: number };

/**
 * Todos os jogadores do mundo no ano do save: notas do ano, clube (0 = livre), se está na base,
 * e quanto a nota mudou desde a temporada anterior.
 */
export function jogadoresNoAno(save: Save, anoPacote: number, pacote: Jogador[], clubes: Map<number, Clube>, transferencias?: Transferencia[], aposentadorias?: Aposentadoria[]): JogadorNoAno[] {
  const base = baseDe(save);
  const tecnicoEm = clubeDoTecnico(save);
  const jovensAttr = save.tecnico.atributos[2] ?? 5;
  const empurrao = Math.max(0, ((jovensAttr - 5) / 15) * 1.5);
  const decisoesPorAno = new Map<number, Decisao[]>();
  for (const d of save.decisoes ?? []) decisoesPorAno.set(d.ano, [...(decisoesPorAno.get(d.ano) ?? []), d]);

  const est = new Map<number, Estado>(pacote.map((j) => [j.id, { j, geral: j.geral, potencial: j.potencial, clube: j.clube, base: false, contrato: contratoInicial(j.id, anoPacote) }]));
  const tamanhoInicial = new Map<number, number>();
  for (const e of est.values()) tamanhoInicial.set(e.clube, (tamanhoInicial.get(e.clube) ?? 0) + 1);
  const anterior = new Map<number, number>();
  // empréstimos (valem só no ano em que foram feitos) e quem jogou emprestado por você em cada ano
  const emprestados = new Map<number, Emprestimo & { ano: number }>();
  const cedidosEm = new Map<number, Set<number>>();

  for (let ano = anoPacote; ano <= save.temporada; ano++) {
    // 1) evolução de um ano (de ano−1 para ano); guarda a nota de antes para mostrar a variação
    if (ano > anoPacote) {
      if (ano === save.temporada) for (const e of est.values()) anterior.set(e.j.id, e.geral);
      const meuAntes = tecnicoEm(ano - 1);
      // níveis de CT construídos no seu clube até o fim da temporada passada: jovens evoluem mais
      const ctAntes = meuAntes !== undefined ? ganho(save, meuAntes, CT, paraDia(ano - 1, 12, 31)) : 0;
      for (const e of est.values()) {
        const idade = ano - 1 - anoNascimento(e.j, anoPacote);
        const r = rng(hash32(`${save.semente}:evolucao:${e.j.id}:${ano - 1}`));
        const meuJogador = e.clube === meuAntes && e.clube !== LIVRE;
        const bonus = idade <= 23 && meuJogador ? empurrao : 0;
        // no seu clube: quem jogou cresce, quem ficou no banco estagna; o treino também pesa
        let extra = meuJogador ? (empurraoPorJogos(base.anos.find((a) => a.ano === ano - 1), e.j.id, idade) ?? 0) + (idade <= 23 ? ctAntes * EVOLUCAO_POR_NIVEL : 0) : 0;
        // emprestado por você a um clube onde foi titular: cresce como quem joga sempre
        if (cedidosEm.get(ano - 1)?.has(e.j.id)) extra = idade <= 23 ? 1.25 : idade <= 29 ? 0.5 : 0.2;
        ({ geral: e.geral, potencial: e.potencial } = evoluirUmAno(e.geral, e.potencial, idade, r, bonus, extra));
      }
      // aposentadoria: a partir dos 34 (nunca na base)
      for (const e of est.values()) {
        if (e.base || e.clube === APOSENTADO || e.clube === EXTERIOR) continue;
        const idade = ano - anoNascimento(e.j, anoPacote);
        const p = chanceAposentar(idade, e.geral);
        if (p && rng(hash32(`${save.semente}:aposenta:${e.j.id}:${ano}`))() < p) {
          aposentadorias?.push({ id: e.j.id, nome: e.j.nome, clube: e.clube, geral: e.geral, ano });
          e.clube = APOSENTADO;
        }
      }
    }
    // 1a) fim dos empréstimos do ano passado: o jogador volta para o dono
    if (ano > anoPacote)
      for (const [id, l] of emprestados) {
        if (l.ano >= ano) continue;
        const e = est.get(id);
        if (e && e.clube === l.para) e.clube = l.de;
        emprestados.delete(id);
      }
    // 1b) contratos que acabaram: no seu clube, sai quem você não renovou; nos outros, a maioria renova
    if (ano > anoPacote) {
      const meuAntes = tecnicoEm(ano - 1);
      for (const e of est.values()) {
        if (e.clube === LIVRE || e.clube === APOSENTADO || e.clube === EXTERIOR || e.base || e.contrato >= ano) continue;
        if (e.clube === meuAntes) {
          e.clube = LIVRE;
          continue;
        }
        const idade = ano - anoNascimento(e.j, anoPacote);
        const r = rng(hash32(`${save.semente}:renova:${e.j.id}:${ano}`));
        if (idade <= 31 ? r() < 0.8 : r() < 0.45) e.contrato = ano + 1 + Math.floor(r() * 3);
        else e.clube = LIVRE;
      }
    }
    // 2) chegam os jovens: no seu clube vão para a base; nos outros, direto para o elenco
    const meu = tecnicoEm(ano);
    for (const c of clubes.values()) {
      // no seu clube, a turma depende do investimento na base da temporada anterior
      const nivel = NIVEIS_BASE[investQueFormou(save, ano)] ?? NIVEIS_BASE[1];
      const qtd = c.id === meu ? nivel.qtd : JOVENS_POR_ANO;
      for (const j of jovensDaBase(c, ano, save.semente, qtd, c.id === meu ? nivel : undefined)) est.set(j.id, { j, geral: j.geral, potencial: j.potencial, clube: c.id, base: c.id === meu, contrato: ano + 3 });
    }
    // 2b) janela de janeiro dos outros clubes (antes das suas decisões do ano)
    // (no 1º ano os elencos do pacote já são os de depois de janeiro)
    if (ano > anoPacote) janelaDaIA(est, ano, 0, meu, clubes, save.semente, anoPacote, transferencias, emprestados);

    // 3) suas decisões desta temporada
    for (const d of decisoesPorAno.get(ano) ?? []) {
      const e = est.get(d.id);
      if (!e) continue;
      if (d.acao === ACAO.promover) {
        e.base = false;
        e.contrato = ano + 3;
      } else if (d.acao === ACAO.renovar) e.contrato = ano + (d.anos ?? 2);
      else if (d.acao === ACAO.dispensar) {
        e.clube = LIVRE;
        e.base = false;
      } else if (d.acao === ACAO.contratar && (d.clube ?? meu) !== undefined) {
        e.clube = d.clube ?? meu!; // d.clube: contratado num clube que o técnico deixou no meio da temporada
        e.base = false;
        e.contrato = ano + (d.anos ?? 3) - 1;
      } else if (ehVenda(d.acao) && d.clube) {
        e.clube = ehExterior(d.clube) ? EXTERIOR : d.clube;
        e.base = false;
        e.contrato = ano + 3;
        emprestados.delete(d.id);
      } else if (d.acao === ACAO.pegarEmprestado && d.clube) {
        const para = d.para ?? meu;
        if (para === undefined || e.clube !== d.clube) continue; // já não está no clube dono
        emprestados.set(d.id, { de: d.clube, para, ano });
        e.clube = para;
      } else if (d.acao === ACAO.ceder && d.clube) {
        const de = d.para ?? meu;
        if (de === undefined || e.clube !== de) continue;
        emprestados.set(d.id, { de, para: d.clube, ano });
        e.clube = d.clube;
        e.base = false;
        cedidosEm.set(ano, (cedidosEm.get(ano) ?? new Set()).add(d.id));
      }
    }

    // 3b) janela de julho dos outros clubes (só depois de 1º de julho na temporada atual)
    if (ano < save.temporada || save.dia >= paraDia(ano, 7, 1)) janelaDaIA(est, ano, 1, meu, clubes, save.semente, anoPacote, transferencias, emprestados);

    // 4) os outros clubes mantêm o tamanho do elenco dispensando os piores (viram livres)
    const porClube = new Map<number, Estado[]>();
    for (const e of est.values()) if (e.clube !== LIVRE && e.clube !== APOSENTADO && e.clube !== EXTERIOR && !e.base && !emprestados.has(e.j.id)) porClube.set(e.clube, [...(porClube.get(e.clube) ?? []), e]);
    for (const [clube, lista] of porClube) {
      if (clube === meu || ano === anoPacote) continue; // no 1º ano ninguém perde jogador real
      const limite = Math.max(LIMITE_IA, tamanhoInicial.get(clube) ?? 0);
      if (lista.length <= limite) continue;
      // valor para o clube: nota, com desconto para quem passou dos 30 e bônus para quem ainda vai crescer
      const valor = (e: Estado) => e.geral - Math.max(0, ano - anoNascimento(e.j, anoPacote) - 30) * 2 + Math.max(0, e.potencial - e.geral) * 0.3;
      lista.sort((a, b) => valor(a) - valor(b) || a.j.id - b.j.id);
      for (const e of lista.slice(0, lista.length - limite)) e.clube = LIVRE;
    }
    // jovens que você deixou na base viram livres se passarem dos 21 sem serem promovidos
    for (const e of est.values()) if (e.base && ano - anoNascimento(e.j, anoPacote) > 21) {
      e.base = false;
      e.clube = LIVRE;
    }
    // a base do seu clube só vale enquanto você está lá: se mudou de clube, os jovens sobem ao elenco de lá
    for (const e of est.values()) if (e.base && e.clube !== meu) e.base = false;
  }

  return [...est.values()].filter((e) => e.clube !== APOSENTADO && e.clube !== EXTERIOR).map((e) => ({
    ...e.j,
    // sem data no pacote: o ano estimado (o mesmo da evolução), para a tela e o valor de mercado mostrarem a idade
    ...(Number(e.j.nascimento.slice(0, 4)) > 1900 ? {} : { nascimento: String(anoNascimento(e.j, anoPacote)) }),
    clube: e.clube,
    geral: e.geral,
    potencial: e.potencial,
    base: e.base || undefined,
    contratoAte: e.contrato,
    variacao: anterior.has(e.j.id) ? e.geral - anterior.get(e.j.id)! : undefined,
    ...(emprestados.has(e.j.id) ? { emprestimo: { de: emprestados.get(e.j.id)!.de, para: emprestados.get(e.j.id)!.para } } : {}),
  }));
}

/**
 * Uma janela de transferências entre os clubes da IA (só clubes das séries; o seu fica de fora).
 * Cada comprador, com alguma chance, tapa a posição mais fraca com um jogador melhor de um clube menor
 * ou um jogador livre. Determinístico pela semente da carreira.
 */
function janelaDaIA(est: Map<number, Estado>, ano: number, janela: 0 | 1, meu: number | undefined, clubes: Map<number, Clube>, semente: number, anoPacote: number, registro?: Transferencia[], emprestados?: Map<number, unknown>) {
  const r = rng(hash32(`${semente}:ia-mercado:${ano}:${janela}`));
  const porClube = new Map<number, Estado[]>();
  for (const e of est.values()) if (e.clube !== LIVRE && !e.base) porClube.set(e.clube, [...(porClube.get(e.clube) ?? []), e]);
  const idade = (e: Estado) => ano - anoNascimento(e.j, anoPacote);
  // vitrine: jogadores de até 31 anos, do melhor para o pior (livres entram também)
  const vitrine = [...est.values()].filter((e) => !e.base && e.clube !== meu && e.clube !== EXTERIOR && !emprestados?.has(e.j.id) && idade(e) <= 31 && (e.clube === LIVRE || clubes.get(e.clube)?.uf.length === 2)).sort((a, b) => b.geral - a.geral || a.j.id - b.j.id);
  const compradores = [...clubes.values()].filter((c) => c.competicao && c.id !== meu);
  for (let i = compradores.length - 1; i > 0; i--) {
    const k = Math.floor(r() * (i + 1));
    [compradores[i], compradores[k]] = [compradores[k], compradores[i]];
  }
  const limite = janela === 0 ? 40 : 20;
  let feitas = 0;
  const vendido = new Set<number>();
  for (const c of compradores) {
    if (feitas >= limite) break;
    if (r() > (janela === 0 ? 0.3 : 0.18)) continue;
    const elenco = (porClube.get(c.id) ?? []).sort((a, b) => b.geral - a.geral);
    if (elenco.length < 11) continue;
    const top = elenco.slice(0, 14);
    const media = top.slice(0, 11).reduce((t, e) => t + e.geral, 0) / 11;
    const fraco = top[top.length - 1];
    const alvo = vitrine.find((e) => {
      if (vendido.has(e.j.id) || e.clube === c.id || e.j.posicao !== fraco.j.posicao) return false;
      if (e.geral < fraco.geral + 3 || e.geral > media + 6) return false;
      if (e.clube === LIVRE) return true;
      const vendedor = clubes.get(e.clube);
      return !!vendedor && vendedor.id !== meu && vendedor.reputacao < c.reputacao - 3;
    });
    if (!alvo) continue;
    const de = alvo.clube;
    vendido.add(alvo.j.id);
    alvo.clube = c.id;
    alvo.contrato = ano + 2 + Math.floor(r() * 3);
    feitas++;
    registro?.push({ id: alvo.j.id, de, para: c.id, valor: de === LIVRE ? 0 : valorDeMercado({ geral: alvo.geral, potencial: alvo.potencial, nascimento: alvo.j.nascimento }, ano), ano, janela });
  }
}
