"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Clube } from "@/lib/tp/data/pacote";
import { LICENCAS, emCurso, licencaEm, proximoCurso, type CarreiraSave, type Desempenho, type Oferta, type Pedido } from "@/lib/tp/emprego";
import { reais } from "@/lib/tp/mercado";
import { deDia, type Dia } from "@/lib/tp/save/formato";
import type { Liga } from "@/lib/tp/temporada/mundo";
import { EscudoClube } from "./EscudoClube";

const data = (d: Dia) => deDia(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }).replace(/\./g, "");
const mes = (v: number) => `${reais(v)}/mês`;
const temporadas = (n: number) => `${n} temporada${n > 1 ? "s" : ""}`;
const serie = (liga: Liga, id: number) => liga.comps.get(liga.divisaoDe.get(id) ?? "")?.name ?? "";

/** Proposta de emprego aberta: aceitar, negociar ou recusar (aparece na sede). */
export function PropostaEmprego({
  o,
  liga,
  ocupado,
  aviso,
  onResponder,
}: {
  o: Oferta;
  liga: Liga;
  ocupado: boolean;
  aviso: string | null;
  onResponder: (acao: "aceitar" | "recusar" | "negociar", pedido?: Pedido) => void;
}) {
  const [negociando, setNegociando] = useState(false);
  const [aumento, setAumento] = useState(0.15);
  const [anos, setAnos] = useState(o.anos);
  const passo = o.salario >= 100_000 ? 5_000 : 500;
  const pedido = Math.round((o.salario * (1 + aumento)) / passo) * passo;

  return (
    <section className="overflow-hidden rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--sun)] text-[var(--ink)] shadow-[0_5px_0_var(--ink)]">
      <div className="flex items-center gap-3 p-4">
        <EscudoClube clube={o.clube} className="h-14 w-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-70">Proposta de emprego</p>
          <p className="t-heading truncate text-lg">{o.clube.nome}</p>
          <p className="truncate text-xs font-bold opacity-70">
            {serie(liga, o.clube.id)} · responda até {data(o.expira)}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 px-4 text-sm">
        <div className="rounded-xl border-2 border-[var(--ink)] bg-white px-3 py-1.5">
          <p className="text-[0.6rem] font-extrabold uppercase opacity-60">Salário</p>
          <p className="font-extrabold">{mes(o.salario)}</p>
        </div>
        <div className="rounded-xl border-2 border-[var(--ink)] bg-white px-3 py-1.5">
          <p className="text-[0.6rem] font-extrabold uppercase opacity-60">Contrato</p>
          <p className="font-extrabold">{temporadas(o.anos)}</p>
        </div>
      </div>
      <p className="px-4 pt-2 text-xs font-bold opacity-75">Aceitar troca de clube na hora. Sair no meio do contrato custa um pouco de reputação.</p>
      {aviso && <p className="mx-4 mt-2 rounded-xl border-2 border-[var(--ink)] bg-white px-3 py-2 text-sm font-extrabold">{aviso}</p>}

      {negociando ? (
        <div className="m-4 rounded-xl border-2 border-[var(--ink)] bg-white p-3">
          <p className="text-xs font-extrabold uppercase opacity-60">Seu pedido</p>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {[0, 0.15, 0.3, 0.5].map((a) => (
              <button key={a} type="button" aria-pressed={aumento === a} onClick={() => setAumento(a)} className={`rounded-lg border-2 border-[var(--ink)] py-1 text-xs font-extrabold ${aumento === a ? "bg-[var(--sun)]" : "bg-[var(--paper)]"}`}>
                {a ? `+${a * 100}%` : "Igual"}
              </button>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" aria-pressed={anos === n} onClick={() => setAnos(n)} className={`rounded-lg border-2 border-[var(--ink)] py-1 text-xs font-extrabold ${anos === n ? "bg-[var(--sun)]" : "bg-[var(--paper)]"}`}>
                {temporadas(n)}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm font-bold">
            Pedir {mes(pedido)} por {temporadas(anos)}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setNegociando(false)} className="btn btn-paper btn-sm">
              Voltar
            </button>
            <button type="button" disabled={ocupado} onClick={() => onResponder("negociar", { salario: pedido, anos })} className="btn btn-green btn-sm disabled:opacity-60">
              Enviar pedido
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 p-4">
          <button type="button" disabled={ocupado} onClick={() => onResponder("recusar")} className="btn btn-paper btn-sm disabled:opacity-60">
            Recusar
          </button>
          <button type="button" disabled={ocupado} onClick={() => setNegociando(true)} className="btn btn-paper btn-sm disabled:opacity-60">
            Negociar
          </button>
          <button type="button" disabled={ocupado} onClick={() => onResponder("aceitar")} className="btn btn-green btn-sm disabled:opacity-60">
            Aceitar
          </button>
        </div>
      )}
    </section>
  );
}

/** Demitido no meio da temporada: escolhe o próximo clube (trava a sede até escolher). */
export function Demissao({ clube, propostas, liga, rep, ocupado, onEscolher }: { clube: Clube; propostas: number[]; liga: Liga; rep: number; ocupado: boolean; onEscolher: (id: number) => void }) {
  const [escolha, setEscolha] = useState<number | null>(null);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(27,16,56,0.75)] p-3 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="dem-titulo" className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
        <div className="flex items-center gap-3">
          <EscudoClube clube={clube} className="h-12 w-12 shrink-0 grayscale" />
          <div className="min-w-0">
            <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-[var(--red)]">Demitido</p>
            <h2 id="dem-titulo" className="t-heading text-xl leading-tight">
              A diretoria do {clube.nome} te mandou embora
            </h2>
          </div>
        </div>
        <p className="mt-3 text-sm font-bold opacity-75">A confiança acabou. Mas o telefone já tocou: escolha seu próximo clube. O contrato é de 1 temporada.</p>
        <ul className="mt-3 grid gap-2">
          {propostas.map((id) => {
            const c = liga.clubes.get(id)!;
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={escolha === id}
                  onClick={() => setEscolha(id)}
                  className={`flex w-full items-center gap-3 rounded-xl border-[3px] border-[var(--ink)] p-2.5 text-left ${escolha === id ? "bg-[var(--sun)] shadow-[0_3px_0_var(--ink)]" : "bg-white hover:bg-[var(--cream)]"}`}
                >
                  <EscudoClube clube={c} className="h-11 w-11 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="t-heading block truncate">{c.nome}</span>
                    <span className="block truncate text-xs font-bold opacity-70">
                      {serie(liga, id)} · {c.cidade}-{c.uf}
                    </span>
                  </span>
                  {escolha === id && <Icon name="check" className="h-5 w-5 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" disabled={ocupado || escolha === null} onClick={() => escolha !== null && onEscolher(escolha)} className="btn btn-green mt-4 w-full disabled:opacity-60">
          {ocupado ? "Assinando..." : "Assinar contrato"}
        </button>
        <p className="mt-2 text-center text-xs font-bold opacity-60">Reputação agora: {rep}</p>
      </div>
    </div>
  );
}

/** Aba Carreira: contrato, confiança da diretoria e licença. */
export function PainelEmprego({
  clube,
  cs,
  d,
  rep,
  hoje,
  temporada,
  ocupado,
  onCurso,
}: {
  clube: Clube;
  cs: CarreiraSave;
  d: Desempenho | null;
  rep: number;
  hoje: Dia;
  temporada: number;
  ocupado: boolean;
  onCurso: () => void;
}) {
  const conf = d?.confianca ?? 60;
  const lic = licencaEm(cs, hoje);
  const prox = proximoCurso(cs, rep, hoje);
  const curso = emCurso(cs, hoje) ? cs.curso! : null;
  const cor = conf >= 50 ? "bg-[var(--grass)]" : conf >= 30 ? "bg-[var(--sun)]" : "bg-[var(--red)]";
  const humor = conf >= 70 ? "A diretoria está muito satisfeita." : conf >= 50 ? "A diretoria está tranquila." : conf >= 30 ? "A diretoria está preocupada." : "Seu cargo está por um fio.";

  return (
    <section className="overflow-hidden rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-4 text-[var(--ink)] shadow-[0_5px_0_var(--ink)] sm:p-6">
      <h2 className="t-heading text-xl">Emprego</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl bg-white px-3 py-2">
          <EscudoClube clube={clube} className="h-10 w-10 shrink-0" />
          <span className="min-w-0">
            <span className="block truncate font-extrabold">{clube.nome}</span>
            <span className="block text-xs font-bold opacity-65">
              Contrato até {cs.ate}
              {cs.ate === temporada ? " (vence agora)" : ""}
            </span>
            <span className="block text-xs font-bold opacity-65">{cs.salario ? mes(cs.salario) : ""}</span>
          </span>
        </div>
        <div className="rounded-xl bg-white px-3 py-2">
          <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.12em] opacity-60">Confiança da diretoria</p>
          <div className="mt-1.5 h-3.5 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--cream)]">
            <div className={`h-full ${cor}`} style={{ width: `${conf}%` }} />
          </div>
          <p className="mt-1 text-xs font-bold opacity-70">
            {conf}/100 · {humor}
          </p>
        </div>
        <div className="rounded-xl bg-white px-3 py-2">
          <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.12em] opacity-60">Licença</p>
          <p className="font-extrabold">{LICENCAS[lic].nome}</p>
          {curso ? (
            <p className="text-xs font-bold opacity-70">
              Cursando a {LICENCAS[curso.nivel].nome} até {data(curso.fim)} (o time rende um pouco menos)
            </p>
          ) : prox ? (
            prox.ok ? (
              <button type="button" disabled={ocupado} onClick={onCurso} className="btn btn-green btn-sm mt-1 w-full disabled:opacity-60">
                Fazer curso: {LICENCAS[prox.nivel].curta} ({Math.round(LICENCAS[prox.nivel].dias / 7)} semanas)
              </button>
            ) : (
              <p className="text-xs font-bold opacity-70">
                Próxima: {LICENCAS[prox.nivel].nome}. {prox.motivo}
              </p>
            )
          ) : (
            <p className="text-xs font-bold opacity-70">Licença máxima.</p>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs font-bold opacity-60">
        Clubes do porte da Série B pedem a Licença A; os grandes da Série A, a Pro. Quem vai bem recebe sondagens durante a temporada (caixa de entrada).
      </p>
    </section>
  );
}
