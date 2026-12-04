"use client";

import { Icon } from "@/components/ui/Icon";
import type { Clube, Competicao } from "@/lib/tp/data/pacote";
import { NOME_POSICAO, idadeEm } from "@/lib/tp/data/rate";
import { estatDe, golsPorCompeticao, historicoDoJogador, notaMedia } from "@/lib/tp/estatisticas";
import type { Save } from "@/lib/tp/save/formato";
import type { JogadorNoAno } from "@/lib/tp/temporada/elencos";
import { LogoCompeticao } from "./LogoCompeticao";
import { RostoJogador } from "./RostoJogador";

const estrelas = (p: number) => (p >= 74 ? 5 : p >= 66 ? 4 : p >= 58 ? 3 : p >= 50 ? 2 : 1);
const nota = (l: { j: number; n: number }) => (l.j ? notaMedia(l).toFixed(1).replace(".", ",") : "—");

/** Página do jogador do seu clube: dados, temporada (jogos, gols, assistências, nota), gols por campeonato e histórico. */
export function JogadorModal({ j, save, clube, clubes, comps, onFechar }: { j: JogadorNoAno; save: Save; clube?: Clube; clubes: Map<number, Clube>; comps: Map<string, Competicao>; onFechar: () => void }) {
  const atual = estatDe(save).meus[j.id];
  const porComp = golsPorCompeticao(save, j.id);
  const hist = historicoDoJogador(save, j.id).filter((h) => h.ano !== save.temporada);
  const fis = save.fisico?.jogadores[j.id];
  const total = hist.reduce((t, h) => ({ j: t.j + h.j, g: t.g + h.g, a: t.a + h.a }), { j: atual?.j ?? 0, g: atual?.g ?? 0, a: atual?.a ?? 0 });
  const idade = idadeEm(j.nascimento, save.temporada);
  const cards: [string, string][] = [
    ["Jogos", String(atual?.j ?? 0)],
    ["Gols", String(atual?.g ?? 0)],
    ["Assist.", String(atual?.a ?? 0)],
    ["Nota", atual ? nota(atual) : "—"],
  ];
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(27,16,56,0.7)] sm:items-center" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={j.nome}
        onClick={(e) => e.stopPropagation()}
        className="anim-pop max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] sm:rounded-[24px]"
      >
        <div className="flex items-center gap-3 border-b-[3px] border-[var(--ink)] p-4">
          <RostoJogador id={j.id} cor1={clube?.cor1} cor2={clube?.cor2} className="h-16 w-16 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="t-heading truncate text-lg">{j.nome}</p>
            <p className="truncate text-sm font-bold opacity-70">
              {NOME_POSICAO[j.posicao]}
              {idade ? ` · ${idade} anos` : ""}
              {j.numero ? ` · camisa ${j.numero}` : ""}
            </p>
            <p className="mt-0.5 text-xs font-bold opacity-60">
              Potencial {"★".repeat(estrelas(j.potencial))}
              {"☆".repeat(5 - estrelas(j.potencial))}
            </p>
            {j.contratoAte ? <p className="text-xs font-bold opacity-60">Contrato até {j.contratoAte}</p> : null}
          </div>
          <span className="t-heading shrink-0 rounded-lg bg-[var(--ink)] px-2.5 py-1 text-xl text-[var(--sun)]">{j.geral}</span>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="grid h-9 w-9 shrink-0 place-items-center self-start rounded-full hover:bg-[var(--cream)]">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-3 p-4">
          <div>
            <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-60">Temporada {save.temporada}</p>
            <dl className="mt-1 grid grid-cols-4 gap-2">
              {cards.map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white px-2 py-2 text-center">
                  <dt className="text-[0.6rem] font-extrabold uppercase tracking-[0.08em] opacity-60">{k}</dt>
                  <dd className="t-heading text-xl">{v}</dd>
                </div>
              ))}
            </dl>
            {fis && (fis.tit || fis.ent) ? (
              <p className="mt-1 text-xs font-bold opacity-60">
                {fis.tit ?? 0} como titular · {fis.ent ?? 0} saindo do banco
              </p>
            ) : null}
          </div>

          {porComp.length > 0 && (
            <div className="rounded-xl bg-white p-3">
              <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-60">Por campeonato</p>
              <ul className="mt-1 grid gap-1 text-sm">
                {porComp.map((x) => (
                  <li key={x.comp} className="flex items-center justify-between gap-2 font-bold">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <LogoCompeticao id={x.comp} className="h-6 w-6" />
                      <span className="truncate">{comps.get(x.comp)?.name ?? x.comp}</span>
                    </span>
                    <span className="shrink-0 opacity-75">
                      {x.g} gol{x.g === 1 ? "" : "s"} · {x.a} assist.
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl bg-white p-3">
            <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-60">Com você no comando</p>
            {hist.length ? (
              <table className="mt-1 w-full text-sm">
                <thead>
                  <tr className="text-left text-[0.65rem] uppercase opacity-60">
                    <th className="font-extrabold">Ano</th>
                    <th className="font-extrabold">Clube</th>
                    <th className="w-8 text-right font-extrabold">J</th>
                    <th className="w-8 text-right font-extrabold">G</th>
                    <th className="w-8 text-right font-extrabold">A</th>
                    <th className="w-10 text-right font-extrabold">Nota</th>
                  </tr>
                </thead>
                <tbody>
                  {hist.map((h) => (
                    <tr key={h.ano} className="font-bold">
                      <td>{h.ano}</td>
                      <td className="max-w-[8rem] truncate">{clubes.get(h.c)?.sigla ?? "—"}</td>
                      <td className="text-right">{h.j}</td>
                      <td className="text-right">{h.g}</td>
                      <td className="text-right">{h.a}</td>
                      <td className="text-right">{nota(h)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-1 text-sm font-bold opacity-60">Primeira temporada com você.</p>
            )}
            <p className="mt-2 text-xs font-extrabold opacity-70">
              No total: {total.j} jogos · {total.g} gols · {total.a} assistências
            </p>
          </div>
          <p className="text-xs font-semibold opacity-55">Gols, assistências e notas contam nos jogos jogados ao vivo.</p>
        </div>
      </div>
    </div>
  );
}
