"use client";
/* eslint-disable @next/next/no-img-element -- arte já otimizada em WebP */

import { useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { Clube } from "@/lib/tp/data/pacote";
import { NIVEL_MAX, SETORES, custoObra, efeitoTexto, ganho, manutencao, manutencaoPorNivel, motivoSemObra, nivel, obraEmAndamento } from "@/lib/tp/estrutura";
import { dinheiro } from "@/lib/tp/financas";
import { reais } from "@/lib/tp/mercado";
import type { Save } from "@/lib/tp/save/formato";

const RESERVA: IconName[] = ["clipboard", "warning", "home"];

function Simbolo({ k }: { k: number }) {
  const [falhou, setFalhou] = useState(false);
  const icone = SETORES[k].icone;
  if (!icone || falhou)
    return (
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-[3px] border-[var(--ink)] bg-white">
        {k === 1 ? <span className="t-heading text-3xl leading-none text-[var(--red)]">✚</span> : <Icon name={RESERVA[k]} className="h-7 w-7" />}
      </span>
    );
  return <img src={`/art/${icone}.webp`} alt="" className="h-12 w-12 shrink-0 object-contain" onError={() => setFalhou(true)} />;
}

/** Aba Estrutura: CT, departamento médico e estádio, com o nível, o efeito e a próxima obra de cada um. */
export function Estrutura({ save, clube, saldo, ocupado, onObra }: { save: Save; clube: Clube; saldo: number; ocupado: boolean; onObra: (setor: number) => void }) {
  const [confirmar, setConfirmar] = useState<number | null>(null);
  const extra = manutencao(save, clube, save.dia);
  return (
    <section className="overflow-hidden rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-4 text-[var(--ink)] shadow-[0_5px_0_var(--ink)] sm:p-6">
      <h2 className="t-heading text-xl">Estrutura do {clube.nome}</h2>
      <p className="mt-1 text-sm font-semibold opacity-75">
        Obra é paga à vista do caixa e leva alguns dias. Cada nível construído aumenta a manutenção do mês. Caixa agora: <b className={saldo < 0 ? "text-[var(--red)]" : ""}>{dinheiro(saldo)}</b>
        {extra > 0 && <> · manutenção das obras: {reais(extra)}/mês</>}.
      </p>

      <ul className="mt-4 grid gap-3 lg:grid-cols-3">
        {SETORES.map((st, k) => {
          const n = nivel(save, clube, k, save.dia);
          const g = ganho(save, clube.id, k, save.dia);
          const obra = obraEmAndamento(save, clube.id, k, save.dia);
          const max = n >= NIVEL_MAX;
          const custo = max ? 0 : custoObra(clube, k, n + 1);
          const motivo = motivoSemObra(save, clube, k, saldo);
          return (
            <li key={st.nome} className="flex min-w-0 flex-col rounded-xl border-[3px] border-[var(--ink)] bg-white p-3">
              <div className="flex items-center gap-3">
                <Simbolo k={k} />
                <div className="min-w-0 flex-1">
                  <p className="t-heading leading-tight">{st.nome}</p>
                  <div className="mt-1 flex gap-1" aria-label={`Nível ${n} de ${NIVEL_MAX}`}>
                    {Array.from({ length: NIVEL_MAX }, (_, i) => (
                      <span
                        key={i}
                        className={`h-3 flex-1 rounded-full border-2 border-[var(--ink)] ${i < n ? "bg-[var(--grass)]" : obra && i === n ? "animate-pulse bg-[var(--sun)]" : "bg-[var(--cream)]"}`}
                      />
                    ))}
                  </div>
                </div>
                <span className="t-heading shrink-0 rounded-md bg-[var(--ink)] px-2 text-sm text-[var(--sun)]">Nv {n}</span>
              </div>
              <p className="mt-2 text-xs font-bold opacity-65">{st.texto}</p>
              <p className="mt-1 text-sm font-extrabold">Agora: {efeitoTexto(k, n, g)}</p>

              <div className="mt-auto pt-3">
                {obra ? (
                  <div className="rounded-lg bg-[var(--cream)] p-2">
                    <p className="text-sm font-extrabold">Obra do nível {obra.nivel} em andamento</p>
                    <span className="mt-1 block h-2.5 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-white">
                      <span className="block h-full bg-[var(--sun)]" style={{ width: `${Math.round(((save.dia - obra.inicio) / (obra.fim - obra.inicio)) * 100)}%` }} />
                    </span>
                    <p className="mt-1 text-xs font-bold opacity-65">
                      Fica pronta em {obra.fim - save.dia} dia{obra.fim - save.dia > 1 ? "s" : ""}. Depois: {efeitoTexto(k, obra.nivel, g + 1).toLowerCase()}.
                    </p>
                  </div>
                ) : max ? (
                  <p className="rounded-lg bg-[var(--cream)] p-2 text-sm font-extrabold">Nível máximo. Nada a construir.</p>
                ) : (
                  <>
                    <p className="text-xs font-bold opacity-75">
                      Nível {n + 1}: {efeitoTexto(k, n + 1, g + 1).toLowerCase()} · {st.dias} dias de obra · manutenção +{reais(manutencaoPorNivel(clube, k))}/mês
                    </p>
                    {confirmar === k ? (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => setConfirmar(null)} className="btn btn-paper btn-sm">
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={ocupado}
                          onClick={() => {
                            setConfirmar(null);
                            onObra(k);
                          }}
                          className="btn btn-green btn-sm disabled:opacity-60"
                        >
                          Pagar {reais(custo)}
                        </button>
                      </div>
                    ) : (
                      <button type="button" disabled={!!motivo || ocupado} onClick={() => setConfirmar(k)} className="btn btn-green btn-sm mt-2 w-full disabled:opacity-50">
                        <Icon name="bolt" className="h-4 w-4" />
                        Construir nível {n + 1} · {reais(custo)}
                      </button>
                    )}
                    {motivo && <p className="mt-1 text-xs font-bold text-[var(--red)]">{motivo}</p>}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs font-semibold opacity-60">
        CT: recuperação física entre os jogos (nível 3 é a de sempre) e jovens até 23 anos evoluem mais a cada nível construído. Médico: nível 3 é o tempo normal de lesão. Estádio: cada nível construído põe 15% mais lugares. Obras ficam no clube: se você sair, elas ficam para trás.
      </p>
    </section>
  );
}
