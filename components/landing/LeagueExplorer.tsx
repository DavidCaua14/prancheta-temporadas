"use client";
/* eslint-disable @next/next/no-img-element -- logos já otimizados em WebP */

import { useState } from "react";
import { EscudoClube } from "@/components/tp/EscudoClube";
import type { Clube } from "@/lib/tp/data/pacote";
import { logoCompeticao } from "@/lib/competicoes";

export type ClubeVitrine = Pick<Clube, "id" | "nome" | "sigla" | "cor1" | "cor2" | "escudo" | "uf">;

/** Abas por série do Brasileirão com o escudo de cada clube (gerado pelas cores quando não há escudo oficial). */
export function LeagueExplorer({ series }: { series: { id: string; nome: string; clubes: ClubeVitrine[] }[] }) {
  const [id, setId] = useState(series[0]?.id);
  const [todos, setTodos] = useState(false);
  const LIMITE = 24;
  const serie = series.find((s) => s.id === id) ?? series[0];
  if (!serie) return null;
  return (
    <div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0" role="tablist" aria-label="Séries">
        {series.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === id}
            onClick={() => {
              setId(s.id);
              setTodos(false);
            }}
            className={`flex h-12 shrink-0 items-center gap-2 rounded-xl border-[3px] border-[var(--ink)] pl-1.5 pr-3 text-sm font-extrabold shadow-[0_3px_0_var(--ink)] ${
              s.id === id ? "bg-[var(--sun)] text-[var(--ink)]" : "bg-[var(--night-2)] text-white/85"
            }`}
          >
            <span className={`grid h-9 w-9 place-items-center rounded-lg border-2 border-[var(--ink)] p-0.5 ${s.id === "br-b" ? "bg-[var(--night-2)]" : "bg-white"}`}>
              <img src={logoCompeticao(s.id)} alt="" className="h-full w-full object-contain" />
            </span>
            {s.nome}
          </button>
        ))}
      </div>

      <div className="panel mt-5 p-4 sm:p-6" role="tabpanel">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <p className="t-heading text-xl">{serie.nome}</p>
          <p className="text-sm font-bold opacity-60">{serie.clubes.length} clubes</p>
        </div>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {(todos ? serie.clubes : serie.clubes.slice(0, LIMITE)).map((c, i) => (
            <li key={`${serie.id}-${c.id}`} className="crest-pop flex flex-col items-center gap-2 rounded-2xl bg-[var(--cream)] p-3 text-center" style={{ animationDelay: `${Math.min(i, 24) * 0.03}s` }}>
              <EscudoClube clube={c} tamanho={128} className="h-16 w-16 sm:h-20 sm:w-20" />
              <span className="line-clamp-2 text-xs font-extrabold leading-tight sm:text-sm">{c.nome}</span>
              <span className="-mt-1.5 text-[0.65rem] font-bold opacity-55">{c.uf}</span>
            </li>
          ))}
        </ul>
        {!todos && serie.clubes.length > LIMITE && (
          <div className="mt-4 text-center">
            <button type="button" onClick={() => setTodos(true)} className="btn btn-paper btn-sm">
              Ver todos os {serie.clubes.length} clubes
            </button>
          </div>
        )}
        {serie.id === "br-d" && <p className="mt-4 text-center text-sm font-bold opacity-70">Todo grande técnico começou por baixo. Escolha um clube da Série D e leve-o até a elite.</p>}
      </div>
    </div>
  );
}
