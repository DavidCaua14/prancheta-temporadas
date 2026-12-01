/**
 * Elencos ano a ano (spec, seções 10.7 e 10.8): evolução, chegada dos jovens da base, decisões do
 * técnico (promover/dispensar) e dispensas automáticas dos outros clubes. Sem aposentadoria:
 * quem é dispensado vira jogador livre (clube 0) e continua no mundo.
 *
 * Tudo é recalculado a partir de pacote + semente + histórico + decisões do técnico (o save só guarda
 * as decisões).
 */
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { MOLDE, gerarNome } from "@/lib/tp/data/nomes";
import { hash32, rng } from "@/lib/tp/rng";
import type { Save } from "@/lib/tp/save/formato";
import { NOTA_MAX, anoNascimento, evoluirUmAno } from "./evolucao";

export const LIVRE = 0; // "clube" dos jogadores livres
export const JOVENS_POR_ANO = 3; // jovens que cada clube recebe por temporada
export const JOVENS_SEU_CLUBE = 4; // o clube do técnico recebe um a mais, para ter escolha
export const LIMITE_ELENCO = 32; // elenco principal do seu clube
const LIMITE_IA = 32; // os outros clubes mantêm no máximo isso (ou o tamanho real inicial, se maior)

export const ACAO = { promover: 0, dispensar: 1, contratar: 2, listar: 3, vender: 4, recusarProposta: 5, tirarDaVenda: 6 } as const;
export type Decisao = { id: number; ano: number; acao: number; valor?: number; salario?: number; clube?: number };

export type JogadorNoAno = Jogador & { base?: boolean };

/** Ids dos jovens: 2.000.000 + (ano − 2000) × 100.000 + clube × 10 + ordem (únicos e estáveis). */
const idJovem = (ano: number, clube: number, k: number) => 2_000_000 + (ano - 2000) * 100_000 + clube * 10 + k;

/** Jovens que chegam à base de um clube no início da temporada `ano`. Clube maior forma jogadores melhores. */
export function jovensDaBase(clube: Clube, ano: number, semente: number, qtd: number): Jogador[] {
  const r = rng(hash32(`${semente}:base:${clube.id}:${ano}`));
  const usados = new Set<string>();
  return Array.from({ length: qtd }, (_, k) => {
    const idade = 16 + Math.floor(r() * 3);
    const geral = Math.round(28 + clube.reputacao * 0.3 + (r() - 0.5) * 8);
    const potencial = Math.min(NOTA_MAX, Math.round(geral + 8 + r() * 18 + clube.reputacao * 0.1));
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

type Estado = { j: Jogador; geral: number; potencial: number; clube: number; base: boolean };

/**
 * Todos os jogadores do mundo no ano do save: notas do ano, clube (0 = livre), se está na base,
 * e quanto a nota mudou desde a temporada anterior.
 */
export function jogadoresNoAno(save: Save, anoPacote: number, pacote: Jogador[], clubes: Map<number, Clube>): JogadorNoAno[] {
  const tecnicoEm = clubeDoTecnico(save);
  const jovensAttr = save.tecnico.atributos[2] ?? 5;
  const empurrao = Math.max(0, ((jovensAttr - 5) / 15) * 1.5);
  const decisoesPorAno = new Map<number, Decisao[]>();
  for (const d of save.decisoes ?? []) decisoesPorAno.set(d.ano, [...(decisoesPorAno.get(d.ano) ?? []), d]);

  const est = new Map<number, Estado>(pacote.map((j) => [j.id, { j, geral: j.geral, potencial: j.potencial, clube: j.clube, base: false }]));
  const tamanhoInicial = new Map<number, number>();
  for (const e of est.values()) tamanhoInicial.set(e.clube, (tamanhoInicial.get(e.clube) ?? 0) + 1);
  const anterior = new Map<number, number>();

  for (let ano = anoPacote; ano <= save.temporada; ano++) {
    // 1) evolução de um ano (de ano−1 para ano); guarda a nota de antes para mostrar a variação
    if (ano > anoPacote) {
      if (ano === save.temporada) for (const e of est.values()) anterior.set(e.j.id, e.geral);
      const meuAntes = tecnicoEm(ano - 1);
      for (const e of est.values()) {
        const idade = ano - 1 - anoNascimento(e.j, anoPacote);
        const r = rng(hash32(`${save.semente}:evolucao:${e.j.id}:${ano - 1}`));
        const bonus = idade <= 23 && e.clube === meuAntes && e.clube !== LIVRE ? empurrao : 0;
        ({ geral: e.geral, potencial: e.potencial } = evoluirUmAno(e.geral, e.potencial, idade, r, bonus));
      }
    }
    // 2) chegam os jovens: no seu clube vão para a base; nos outros, direto para o elenco
    const meu = tecnicoEm(ano);
    for (const c of clubes.values()) {
      const qtd = c.id === meu ? JOVENS_SEU_CLUBE : JOVENS_POR_ANO;
      for (const j of jovensDaBase(c, ano, save.semente, qtd)) est.set(j.id, { j, geral: j.geral, potencial: j.potencial, clube: c.id, base: c.id === meu });
    }

    // 3) suas decisões desta temporada
    for (const d of decisoesPorAno.get(ano) ?? []) {
      const e = est.get(d.id);
      if (!e) continue;
      if (d.acao === ACAO.promover) e.base = false;
      else if (d.acao === ACAO.dispensar) {
        e.clube = LIVRE;
        e.base = false;
      } else if (d.acao === ACAO.contratar && meu !== undefined) {
        e.clube = meu;
        e.base = false;
      } else if (d.acao === ACAO.vender && d.clube) {
        e.clube = d.clube;
        e.base = false;
      }
    }

    // 4) os outros clubes mantêm o tamanho do elenco dispensando os piores (viram livres)
    const porClube = new Map<number, Estado[]>();
    for (const e of est.values()) if (e.clube !== LIVRE && !e.base) porClube.set(e.clube, [...(porClube.get(e.clube) ?? []), e]);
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

  return [...est.values()].map((e) => ({
    ...e.j,
    clube: e.clube,
    geral: e.geral,
    potencial: e.potencial,
    base: e.base || undefined,
    variacao: anterior.has(e.j.id) ? e.geral - anterior.get(e.j.id)! : undefined,
  }));
}
