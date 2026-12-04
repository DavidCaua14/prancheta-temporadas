"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Clube } from "@/lib/tp/data/pacote";
import type { EstadoCompeticao } from "@/lib/tp/temporada/motor";
import type { Liga } from "@/lib/tp/temporada/mundo";
import { objetivo, type Balanco } from "@/lib/tp/temporada/virada";
import { seloReputacao } from "@/lib/tp/tecnico";
import { reais } from "@/lib/tp/mercado";
import { EscudoClube } from "./EscudoClube";
import { LogoCompeticao } from "./LogoCompeticao";
import { PromoSlot } from "./promo/PromoSlot";

/** Fim de temporada: como foi, o que a diretoria decidiu, propostas e o botão da próxima temporada. */
export function Virada({
  b,
  es,
  clube,
  liga,
  ano,
  ocupado,
  onComecar,
}: {
  b: Balanco;
  es: EstadoCompeticao[];
  clube: Clube;
  liga: Liga;
  ano: number;
  ocupado: boolean;
  onComecar: (escolha: number | null) => void;
}) {
  const [escolha, setEscolha] = useState<number | null>(b.demitido ? (b.propostas[0] ?? null) : null);
  const delta = b.repDepois - b.repAntes;
  const termo = (x: { salario: number; anos: number }) => `${reais(x.salario)}/mês · ${x.anos} temporada${x.anos > 1 ? "s" : ""}`;
  const comContrato = b.contratoAte > ano;
  const nome = (id?: number) => (id ? (liga.clubes.get(id)?.nome ?? "?") : "—");

  const diretoria = b.demitido
    ? { texto: `A diretoria do ${clube.nome} decidiu te demitir.`, cor: "bg-[var(--red)] text-white" }
    : b.aviso
      ? b.confiancaDepois - 25 < 30 // outra temporada sem cumprir o objetivo tira 25 e abaixo de 30 é demissão (virada.ts)
        ? { texto: "A diretoria ficou insatisfeita. Mais uma temporada ruim e você está fora.", cor: "bg-[var(--orange)]" }
        : { texto: `A diretoria ficou insatisfeita, mas ainda confia no seu trabalho e segue com você em ${ano + 1}. Cumpra o objetivo para recuperar o crédito.`, cor: "bg-[var(--orange)]" }
      : { texto: `A diretoria gostou e quer você no ${clube.nome} em ${ano + 1}.`, cor: "bg-[var(--grass)]" };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 [&>*]:min-w-0">
      <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--sun)] p-4 shadow-[0_4px_0_var(--ink)]">
        <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-70">Temporada {ano} encerrada</p>
        <p className="t-display mt-1 text-2xl">{b.colocacao}</p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm font-bold">
          <span>Objetivo: {b.objetivo.texto}</span>
          <span className={`rounded-md border-2 border-[var(--ink)] px-2 text-xs font-extrabold ${b.cumpriu ? "bg-[var(--grass)]" : "bg-white"}`}>{b.cumpriu ? "Cumprido" : "Não cumprido"}</span>
        </p>
        {b.conquistas.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-1.5">
            {b.conquistas.map((n) => (
              <span key={n} className="rounded-md border-2 border-[var(--ink)] bg-white px-2 py-0.5 text-xs font-extrabold">
                🏆 Campeão: {n}
              </span>
            ))}
          </p>
        )}
      </div>

      {/* divulgação: espaço "milestone" (título, acesso, demissão; no máximo 1 por dia) */}
      {(b.titulo || b.acesso || b.demitido || b.conquistas.length > 0) && <PromoSlot espaco="milestone" ocasiao={`temporada:${ano}`} />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
        <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-white p-3">
          <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-60">Reputação</p>
          <p className="t-display mt-1 text-2xl">
            {b.repAntes} → {b.repDepois}{" "}
            <span className={`text-base ${delta >= 0 ? "text-[var(--grass-2)]" : "text-[var(--red)]"}`}>
              ({delta >= 0 ? "+" : ""}
              {delta})
            </span>
          </p>
          <p className="text-sm font-bold opacity-70">{seloReputacao(b.repDepois)}</p>
        </div>
        <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-white p-3">
          <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-60">Confiança da diretoria</p>
          <div className="mt-2 h-4 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--cream)]">
            <div
              className={`h-full ${b.confiancaDepois >= 50 ? "bg-[var(--grass)]" : b.confiancaDepois >= 30 ? "bg-[var(--sun)]" : "bg-[var(--red)]"}`}
              style={{ width: `${b.confiancaDepois}%` }}
            />
          </div>
          <p className="mt-1 text-sm font-bold opacity-70">
            {b.confiancaAntes} → {b.confiancaDepois}
          </p>
        </div>
      </div>

      <p className={`rounded-2xl border-[3px] border-[var(--ink)] px-4 py-3 text-sm font-extrabold ${diretoria.cor}`}>{diretoria.texto}</p>

      <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-white p-3">
        <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-60">Campeões de {ano}</p>
        <ul className="mt-2 grid gap-1 text-sm font-bold sm:grid-cols-2">
          {es.map((e) => (
            <li key={e.comp.id} className="flex min-w-0 items-center gap-2">
              <LogoCompeticao id={e.comp.id} className="h-7 w-7" />
              <span className="min-w-0 truncate">
                {e.comp.name}: {nome(e.campeao)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--cream)] p-3">
        <p className="t-heading text-lg">{b.propostas.length ? "Propostas para " + (ano + 1) : "Nenhuma proposta desta vez"}</p>
        <ul className="mt-2 grid grid-cols-1 gap-2 [&>*]:min-w-0">
          {!b.demitido && (
            <Opcao
              marcado={escolha === null}
              onClick={() => setEscolha(null)}
              clube={clube}
              titulo={`Ficar no ${clube.nome}`}
              detalhe={b.renovacao ? `A diretoria oferece renovar: ${termo(b.renovacao)}` : `Seu contrato vai até ${b.contratoAte}`}
            />
          )}
          {b.propostas.map((id) => {
            const c = liga.clubes.get(id)!;
            const serie = liga.comps.get(liga.divisaoDe.get(id) ?? "")?.name ?? "";
            return (
              <Opcao
                key={id}
                marcado={escolha === id}
                onClick={() => setEscolha(id)}
                clube={c}
                titulo={c.nome}
                detalhe={`${serie} · ${c.cidade}-${c.uf} · Objetivo: ${objetivo(c, liga.divisaoDe.get(id) ?? "", liga).texto}`}
                extra={b.termos[id] ? termo(b.termos[id]) : undefined}
              />
            );
          })}
        </ul>
        {comContrato && !b.demitido && escolha !== null && <p className="mt-2 text-xs font-bold opacity-70">Você ainda tem contrato até {b.contratoAte}: sair agora custa 1 ponto de reputação (multa rescisória).</p>}
        <p className="mt-2 text-xs font-bold opacity-60">Clubes maiores só chamam técnico com a licença certa (A para o porte da Série B, Pro para a Série A). Veja em Carreira.</p>
      </div>

      <button type="button" disabled={ocupado || (b.demitido && escolha === null)} onClick={() => onComecar(escolha)} className="btn btn-green btn-lg w-full disabled:opacity-70">
        <Icon name="play" className="h-5 w-5" />
        {ocupado ? "Preparando..." : `Começar a temporada ${ano + 1}`}
      </button>
      {/* divulgação: espaço "season-end" (sempre; fecha na hora) */}
      <PromoSlot espaco="season-end" ocasiao={`temporada:${ano}`} />
    </div>
  );
}

function Opcao({ clube, titulo, detalhe, extra, marcado, onClick }: { clube: Clube; titulo: string; detalhe: string; extra?: string; marcado: boolean; onClick: () => void }) {
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={marcado}
        className={`flex w-full min-w-0 items-center gap-3 rounded-xl border-[3px] border-[var(--ink)] p-2.5 text-left transition-transform active:translate-y-0.5 ${
          marcado ? "bg-[var(--sun)] shadow-[0_3px_0_var(--ink)]" : "bg-white hover:bg-[var(--paper)]"
        }`}
      >
        <EscudoClube clube={clube} className="h-12 w-12 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="t-heading block truncate text-base">{titulo}</span>
          <span className="block truncate text-xs font-bold opacity-70">{detalhe}</span>
          {extra && <span className="block truncate text-xs font-extrabold">{extra}</span>}
        </span>
        {marcado && <Icon name="check" className="h-5 w-5 shrink-0" />}
      </button>
    </li>
  );
}
