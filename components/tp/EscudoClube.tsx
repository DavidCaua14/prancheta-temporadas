/* eslint-disable @next/next/no-img-element -- escudos já otimizados em WebP */
import { crestSrc } from "@/lib/clubs";
import type { Clube } from "@/lib/tp/data/pacote";

/**
 * Único jeito de mostrar escudo no Temporadas (spec, seção 8.4). Escudo real quando existe;
 * senão, um escudo gerado com as cores e a sigla do clube.
 */
export function EscudoClube({ clube, tamanho = 64, className = "" }: { clube: Pick<Clube, "nome" | "sigla" | "cor1" | "cor2" | "escudo">; tamanho?: 64 | 128; className?: string }) {
  if (clube.escudo) {
    return <img src={crestSrc(clube.escudo, tamanho)} alt={clube.nome} loading="lazy" className={`object-contain ${className}`} />;
  }
  const claro = (h: string) => {
    const n = parseInt(h.slice(1), 16);
    return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
  };
  const texto = claro(clube.cor1) ? "#1b1038" : "#ffffff";
  return (
    <svg viewBox="0 0 64 72" className={className} role="img" aria-label={clube.nome}>
      <path d="M32 3 L59 11 V35 C59 52 47 63 32 69 C17 63 5 52 5 35 V11 Z" fill={clube.cor1} stroke="#1b1038" strokeWidth="4" strokeLinejoin="round" />
      <path d="M5 26 H59 V34 H5 Z" fill={clube.cor2} opacity="0.9" />
      <text x="32" y="51" textAnchor="middle" fontFamily="var(--font-display, sans-serif)" fontSize="15" fontWeight="900" fill={texto} stroke={texto === "#ffffff" ? "#1b1038" : "none"} strokeWidth="0.6">
        {clube.sigla}
      </text>
    </svg>
  );
}
