/* eslint-disable @next/next/no-img-element -- logos já otimizados em WebP */
import { Icon } from "@/components/ui/Icon";
import { COMPETICOES, logoCompeticao } from "@/lib/competicoes";

const POR_ID = new Map(COMPETICOES.map((c) => [c.id, c]));

/**
 * Logo do campeonato num selinho cartoon (contorno grosso, fundo branco ou escuro para logos de letra branca).
 * Campeonato sem logo conhecido: troféu.
 */
export function LogoCompeticao({ id, className = "h-8 w-8", borda = true }: { id: string; className?: string; borda?: boolean }) {
  const c = POR_ID.get(id);
  const caixa = `grid shrink-0 place-items-center overflow-hidden ${borda ? "rounded-lg border-2 border-[var(--ink)] p-[2px]" : ""} ${className}`;
  if (!c)
    return (
      <span className={`${caixa} ${borda ? "bg-[var(--night-2)] text-[var(--sun)]" : ""}`} aria-hidden>
        <Icon name="trophy" className="h-3/4 w-3/4" />
      </span>
    );
  return (
    <span className={`${caixa} ${borda ? (c.escuro ? "bg-[var(--night-2)]" : "bg-white") : ""}`}>
      <img src={logoCompeticao(id)} alt={c.nome} loading="lazy" decoding="async" className="h-full w-full object-contain" />
    </span>
  );
}
