/**
 * Empréstimos (janela aberta, até o fim da temporada; o jogador volta na virada):
 *  - pegar emprestado: o dono libera quem não é titular (ou jovem até 21); você paga uma taxa pequena e o salário todo;
 *  - ceder: o seu jogador vai para um clube onde ele joga sempre; o salário sai da sua folha e ele volta mais rodado.
 * Tudo determinístico (mesma carreira → mesmas respostas).
 */
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { idadeEm } from "@/lib/tp/data/rate";
import { salario, valorDeMercado } from "@/lib/tp/mercado";
import { hash32 } from "@/lib/tp/rng";
import { cargoAtual, type Save } from "@/lib/tp/save/formato";
import { ACAO, type JogadorNoAno } from "@/lib/tp/temporada/elencos";
import type { Liga } from "@/lib/tp/temporada/mundo";

export const MAX_EMPRESTADOS = 4; // emprestados de outros clubes ao mesmo tempo
export const MIN_ELENCO = 18; // não dá para ceder e ficar com menos que isso

const arred = (v: number, passo: number) => Math.max(passo, Math.round(v / passo) * passo);

/** Emprestados (recebidos e cedidos) pelo seu clube nesta temporada. */
export function emprestimosDoClube(liga: Liga, clube: number): { recebidos: JogadorNoAno[]; cedidos: JogadorNoAno[] } {
  const recebidos: JogadorNoAno[] = [];
  const cedidos: JogadorNoAno[] = [];
  for (const j of liga.todos) {
    if (!j.emprestimo) continue;
    if (j.emprestimo.para === clube) recebidos.push(j);
    else if (j.emprestimo.de === clube) cedidos.push(j);
  }
  return { recebidos, cedidos };
}

export type RespostaEmprestimo = { ok: true; taxa: number; salario: number; texto: string } | { ok: false; texto: string };

/** O dono empresta? O jogador topa? Quanto custa? */
export function pedidoEmprestimo(j: Jogador, dono: Clube | undefined, elencoDoDono: Jogador[], meu: Clube, temporada: number): RespostaEmprestimo {
  if (!dono) return { ok: false, texto: "Jogador sem clube: contrate direto." };
  const idade = idadeEm(j.nascimento, temporada) || 26;
  const titulares = [...elencoDoDono].sort((a, b) => b.geral - a.geral).slice(0, 11);
  if (idade > 21 && titulares.some((t) => t.id === j.id)) return { ok: false, texto: `É titular do ${dono.nome}. Titular eles não emprestam.` };
  if (dono.reputacao - meu.reputacao > 45) return { ok: false, texto: `Não quer trocar o ${dono.nome} por um clube tão menor, nem emprestado.` };
  const taxa = arred(valorDeMercado(j, temporada) * 0.08, 10_000);
  return { ok: true, taxa, salario: salario(j.geral), texto: idade <= 21 ? "O clube quer ver o garoto jogando. Topa emprestar." : "É reserva lá. O clube topa emprestar." };
}

/** Por que não dá para pedir emprestado agora (ou null se dá). */
export function motivoSemEmprestimo(save: Save, liga: Liga, j: JogadorNoAno): string | null {
  const meu = cargoAtual(save)?.clube;
  if (!meu) return "Sem clube.";
  if (j.emprestimo) return "Ele já está emprestado.";
  const { recebidos } = emprestimosDoClube(liga, meu);
  if (recebidos.length >= MAX_EMPRESTADOS) return `Limite de ${MAX_EMPRESTADOS} emprestados ao mesmo tempo.`;
  return null;
}

/** Nível do time: média dos 11 melhores. */
function nivel(elenco: Jogador[]): number {
  const top = [...elenco].sort((a, b) => b.geral - a.geral).slice(0, 11);
  return top.reduce((t, j) => t + j.geral, 0) / Math.max(1, top.length);
}

/** Clube que aceita o seu jogador emprestado: um clube das séries onde ele seria titular (ou null). */
export function destinoCessao(save: Save, liga: Liga, j: Jogador): Clube | null {
  const meu = cargoAtual(save)?.clube;
  const meuClube = meu ? liga.clubes.get(meu) : undefined;
  if (!meuClube) return null;
  const candidatos = [...liga.clubes.values()]
    .filter((c) => c.id !== meu && liga.divisaoDe.has(c.id) && c.reputacao <= meuClube.reputacao + 5)
    .map((c) => ({ c, n: nivel(liga.elencos.get(c.id) ?? []) }))
    .filter((x) => x.n >= j.geral - 8 && x.n <= j.geral + 1)
    .sort((a, b) => b.n - a.n || a.c.id - b.c.id)
    .slice(0, 6);
  if (!candidatos.length) return null;
  return candidatos[hash32(`${save.semente}:cessao:${j.id}:${save.temporada}`) % candidatos.length].c;
}

/** Por que não dá para ceder este jogador agora (ou null se dá). */
export function motivoSemCessao(save: Save, liga: Liga, j: JogadorNoAno): string | null {
  const meu = cargoAtual(save)?.clube;
  if (!meu) return "Sem clube.";
  if (j.emprestimo) return "Ele está emprestado: volta para o dono em dezembro.";
  if ((liga.elencos.get(meu)?.length ?? 0) <= MIN_ELENCO) return `O elenco não pode ficar com menos de ${MIN_ELENCO}.`;
  if (save.decisoes.some((d) => d.ano === save.temporada && d.id === j.id && d.acao === ACAO.ceder)) return "Já foi emprestado neste ano.";
  return null;
}
