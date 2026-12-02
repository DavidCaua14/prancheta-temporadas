import type { Desfalque } from "@/lib/tp/fisico";

/** Condição (%) e, se houver, lesão, suspensão ou amarelos acumulados. */
export function StatusJogador({ cond, fora, amarelos = 0, compacto = false }: { cond: number; fora: Desfalque | null; amarelos?: number; compacto?: boolean }) {
  const cor = cond >= 85 ? "bg-[var(--grass)]" : cond >= 65 ? "bg-[var(--sun)]" : "bg-[var(--red)] text-white";
  return (
    <span className="flex shrink-0 items-center gap-1">
      {fora?.motivo === "lesao" && (
        <span title={`Lesionado: volta em ${fora.dias} dia(s)`} className="flex items-center gap-0.5 rounded-md border-2 border-[var(--ink)] bg-[var(--red)] px-1 text-[0.6rem] font-extrabold text-white">
          <span aria-hidden>✚</span>
          {fora.dias}d
        </span>
      )}
      {fora?.motivo === "suspenso" && (
        <span title={`Suspenso no próximo jogo (${fora.jogos})`} className="rounded-md border-2 border-[var(--ink)] bg-[var(--sun)] px-1 text-[0.6rem] font-extrabold">
          SUSP
        </span>
      )}
      {!fora && amarelos > 0 && !compacto && (
        <span title={`${amarelos} amarelo(s) nesta competição: o 3º suspende`} className="flex items-center gap-0.5 text-[0.6rem] font-extrabold opacity-70">
          {Array.from({ length: amarelos }, (_, i) => (
            <span key={i} className="h-3 w-2 rounded-[2px] border border-[var(--ink)] bg-[var(--sun)]" />
          ))}
        </span>
      )}
      <span title="Condição física" className={`t-num w-10 rounded-md border-2 border-[var(--ink)] text-center text-[0.65rem] ${cor}`}>
        {Math.round(cond)}%
      </span>
    </span>
  );
}
