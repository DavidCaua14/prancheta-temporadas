"use client";

import type { Relatorio } from "@/lib/tp/relatorio";
import { deDia } from "@/lib/tp/save/formato";
import { EscudoClube } from "./EscudoClube";
import { LogoCompeticao } from "./LogoCompeticao";
import { RostoJogador } from "./RostoJogador";

const COR_FORMA = { V: "bg-[var(--grass)]", E: "bg-[var(--sun)]", D: "bg-[var(--red)] text-white" } as const;
const NOME_ATR: Record<string, string> = { FIN: "finalização", DRI: "drible", VEL: "velocidade", PAS: "passe" };

/** Relatório do adversário do próximo jogo: formação provável, setores lado a lado, forma, perigosos e dicas. */
export function RelatorioAdversario({ r }: { r: Relatorio }) {
  const data = deDia(r.data).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }).replace(/\./g, "");
  const setores = [
    ["Defesa", r.minha.def, r.forca.def],
    ["Meio", r.minha.mei, r.forca.mei],
    ["Ataque", r.minha.ata, r.forca.ata],
    ["Geral", r.minha.geral, r.forca.geral],
  ] as const;
  return (
    <section id="adversario" data-tut="adversario" className="mt-6 overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
      <div className="flex items-center gap-3 border-b-[3px] border-[var(--ink)] p-4 sm:p-5">
        <EscudoClube clube={r.clube} className="h-12 w-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-60">Relatório do adversário</p>
          <h2 className="t-heading truncate text-lg">{r.clube.nome}</h2>
          <p className="flex min-w-0 items-center gap-1 text-xs font-bold opacity-65">
            <LogoCompeticao id={r.comp.id} className="h-5 w-5 !rounded-md !border-[1.5px] !p-px" />
            <span className="truncate">{r.comp.name} · {data} · {r.emCasa ? "em casa" : "fora de casa"}</span>
          </p>
        </div>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
        <div className="grid content-start gap-3">
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white px-3 py-2">
              <dt className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] opacity-60">Formação provável</dt>
              <dd className="t-heading text-base">{r.formacao.name}</dd>
            </div>
            <div className="rounded-xl bg-white px-3 py-2">
              <dt className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] opacity-60">Tabela</dt>
              <dd className="t-heading text-base">{r.posicao ? `${r.posicao.pos}º · ${r.posicao.pts} pts` : "—"}</dd>
            </div>
          </dl>
          <div className="rounded-xl bg-white px-3 py-2">
            <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] opacity-60">Últimos jogos</p>
            {r.forma.length ? (
              <div className="mt-1 flex gap-1">
                {r.forma.map((x, k) => (
                  <span key={k} className={`t-heading grid h-7 w-7 place-items-center rounded-md border-2 border-[var(--ink)] text-sm ${COR_FORMA[x]}`}>
                    {x}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm font-bold opacity-60">Ainda não jogou.</p>
            )}
          </div>
          <div className="rounded-xl bg-white p-3">
            <p className="flex justify-between text-[0.6rem] font-extrabold uppercase tracking-[0.1em] opacity-60">
              <span>Você</span>
              <span>Eles</span>
            </p>
            {setores.map(([k, a, b]) => (
              <div key={k} className="mt-1.5 grid grid-cols-[2rem_1fr_4rem_1fr_2rem] items-center gap-1.5 text-sm">
                <span className={`t-heading text-right ${a > b ? "text-[var(--grass-2)]" : ""}`}>{a}</span>
                <span className="flex h-2.5 justify-end overflow-hidden rounded-full bg-[var(--cream)]">
                  <span className="block h-full bg-[var(--grass)]" style={{ width: `${Math.min(100, (a / 90) * 100)}%` }} />
                </span>
                <span className="text-center text-[0.7rem] font-extrabold opacity-70">{k}</span>
                <span className="block h-2.5 overflow-hidden rounded-full bg-[var(--cream)]">
                  <span className="block h-full bg-[var(--red)]" style={{ width: `${Math.min(100, (b / 90) * 100)}%` }} />
                </span>
                <span className={`t-heading ${b > a ? "text-[var(--red)]" : ""}`}>{b}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid content-start gap-3">
          <div className="rounded-xl bg-white p-3">
            <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] opacity-60">De olho em</p>
            <ul className="mt-1 grid gap-1.5">
              {r.perigosos.map((p) => (
                <li key={p.j.id} className="flex min-w-0 items-center gap-2">
                  <RostoJogador id={p.j.id} cor1={r.clube.cor1} cor2={r.clube.cor2} className="h-9 w-9 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold">{p.j.nome}</span>
                    <span className="block truncate text-xs font-bold opacity-65">
                      {p.papel} · {NOME_ATR[p.atributo] ?? p.atributo} {p.valor}
                    </span>
                  </span>
                  <span className="t-heading w-9 shrink-0 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{p.j.geral}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border-2 border-[var(--ink)] bg-[var(--cream)] p-3">
            <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] opacity-60">Dicas do auxiliar</p>
            <ul className="mt-1 grid list-disc gap-1 pl-4 text-sm font-semibold">
              {r.dicas.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
