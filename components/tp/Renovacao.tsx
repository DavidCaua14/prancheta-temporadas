"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { aceitaDesconto, pedidoDeRenovacao } from "@/lib/tp/contratos";
import type { Jogador } from "@/lib/tp/data/pacote";
import { NOME_POSICAO, idadeEm } from "@/lib/tp/data/rate";
import { reais } from "@/lib/tp/mercado";

/** Renovação de contrato: o jogador pede salário e anos; dá para tentar um desconto uma vez. */
export function Renovacao({
  j,
  temporada,
  semente,
  salarioAtual,
  folhaLivre,
  onRenovar,
  onFechar,
}: {
  j: Jogador;
  temporada: number;
  semente: number;
  salarioAtual: number;
  folhaLivre: number;
  onRenovar: (salario: number, anos: number) => Promise<void>;
  onFechar: () => void;
}) {
  const pedido = pedidoDeRenovacao(j, temporada, semente);
  const [anos, setAnos] = useState(Math.min(2, pedido.anosMax));
  const [salario, setSalario] = useState(pedido.salario);
  const [tentou, setTentou] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cabe = salario - salarioAtual <= folhaLivre;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onFechar]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(27,16,56,0.6)] p-3 sm:items-center" onClick={onFechar}>
      <div role="dialog" aria-modal="true" aria-labelledby="ren-titulo" onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
        <div className="flex items-start justify-between gap-3">
          <span className="tag !mt-0">Renovação</span>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded-lg p-1 hover:bg-[var(--cream)]">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>
        <h2 id="ren-titulo" className="t-display mt-2 truncate text-2xl">
          {j.nome}
        </h2>
        <p className="text-sm font-bold opacity-70">
          {NOME_POSICAO[j.posicao]} · {idadeEm(j.nascimento, temporada) || "—"} anos · nota {j.geral} · contrato acaba no fim de {temporada}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-[var(--cream)] px-3 py-2">
            <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-55">Ganha hoje</p>
            <p className="font-extrabold">{reais(salarioAtual)}/mês</p>
          </div>
          <div className="rounded-xl bg-[var(--cream)] px-3 py-2">
            <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-55">Pede para renovar</p>
            <p className="font-extrabold">{reais(salario)}/mês</p>
          </div>
        </div>
        <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">Anos a mais de contrato</p>
        <div className="mt-1 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Anos de contrato">
          {[1, 2, 3, 4].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={anos === n} disabled={n > pedido.anosMax} onClick={() => setAnos(n)} className={`rounded-lg border-2 border-[var(--ink)] py-1 text-sm font-extrabold disabled:opacity-30 ${anos === n ? "bg-[var(--sun)]" : "bg-white"}`}>
              {n} ano{n > 1 ? "s" : ""}
            </button>
          ))}
        </div>
        {aviso && <p className="mt-3 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--cream)] px-3 py-2 text-sm font-bold">{aviso}</p>}
        {!cabe && <p className="mt-2 text-sm font-bold text-[var(--red)]">O aumento não cabe na folha. Dispense ou venda alguém antes.</p>}
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            disabled={ocupado || !cabe}
            onClick={async () => {
              setOcupado(true);
              try {
                await onRenovar(salario, anos);
              } catch {
                setAviso("Não deu para salvar. Tente de novo.");
                setOcupado(false);
              }
            }}
            className="btn btn-green disabled:opacity-60"
          >
            <Icon name="check" className="h-5 w-5" />
            Renovar por {reais(salario)}/mês
          </button>
          <button
            type="button"
            disabled={tentou}
            onClick={() => {
              setTentou(true);
              if (aceitaDesconto(j, temporada, semente)) {
                const novo = Math.round((pedido.salario * 0.9) / 1000) * 1000;
                setSalario(novo);
                setAviso(`Você pediu 10% a menos (${reais(novo)}/mês). Ele topou!`);
              } else setAviso(`Você pediu 10% a menos (${reais(Math.round((pedido.salario * 0.9) / 1000) * 1000)}/mês). O empresário não quis baixar: o pedido continua ${reais(pedido.salario)}/mês.`);
            }}
            className="btn btn-paper btn-sm disabled:opacity-50"
          >
            Pedir 10% a menos
          </button>
          <p className="text-center text-xs font-bold opacity-60">Se não renovar, ele sai de graça no fim da temporada.</p>
        </div>
      </div>
    </div>
  );
}
