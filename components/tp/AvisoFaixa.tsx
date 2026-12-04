import { Icon } from "@/components/ui/Icon";

/** A faixa como o jogador vê (também usada na sede). */
export function AvisoFaixa({ texto, tipo }: { texto: string; tipo: "info" | "alerta" }) {
  return (
    <p className={`flex items-start gap-2 rounded-2xl border-[3px] border-[var(--ink)] px-4 py-2.5 text-sm font-extrabold text-[var(--ink)] shadow-[0_4px_0_var(--ink)] ${tipo === "alerta" ? "bg-[#ffd0d0]" : "bg-[var(--sun)]"}`}>
      <Icon name={tipo === "alerta" ? "warning" : "bolt"} className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="min-w-0 whitespace-pre-line">{texto}</span>
    </p>
  );
}
