"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * Retorno das ações do técnico: aviso flutuante (some sozinho) e janela de confirmação.
 * O aviso fica preso na parte de baixo da tela (acima da barra do celular) para ser visto de qualquer ponto da página.
 */
export function AvisoFlutuante({ texto, tipo = "ok", onFechar, ms = 7000 }: { texto: string | null; tipo?: "ok" | "erro"; onFechar: () => void; ms?: number }) {
  // o tempo conta a partir de cada texto novo (não reinicia a cada render da tela)
  const fechar = useRef(onFechar);
  useEffect(() => {
    fechar.current = onFechar;
  });
  useEffect(() => {
    if (!texto) return;
    const id = window.setTimeout(() => fechar.current(), ms);
    return () => window.clearTimeout(id);
  }, [texto, ms]);
  if (!texto) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[70] flex justify-center px-3 lg:bottom-6">
      <p
        role={tipo === "erro" ? "alert" : "status"}
        className={`anim-pop pointer-events-auto flex w-full max-w-lg items-center gap-3 rounded-2xl border-[3px] border-[var(--ink)] px-4 py-3 text-sm font-extrabold text-[var(--ink)] shadow-[0_5px_0_var(--ink)] ${tipo === "erro" ? "bg-[#ffd0d0]" : "bg-[var(--sun)]"}`}
      >
        <Icon name={tipo === "erro" ? "close" : "check"} className="h-5 w-5 shrink-0" />
        <span className="min-w-0 flex-1">{texto}</span>
        <button type="button" onClick={onFechar} aria-label="Fechar aviso" className="shrink-0 rounded-lg p-0.5 hover:bg-black/10">
          <Icon name="close" className="h-4 w-4" />
        </button>
      </p>
    </div>
  );
}

/** Confirmação antes de uma ação que não volta atrás. */
export function Confirmacao({
  titulo,
  children,
  confirmar,
  cancelar = "Cancelar",
  extra,
  ocupado = false,
  onConfirmar,
  onCancelar,
}: {
  titulo: string;
  children: ReactNode;
  confirmar: string;
  cancelar?: string;
  extra?: ReactNode;
  ocupado?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const cancelarRef = useRef(onCancelar);
  useEffect(() => {
    cancelarRef.current = onCancelar;
  });
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && cancelarRef.current();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[rgba(27,16,56,0.7)] p-3 sm:items-center" onClick={onCancelar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className="anim-pop w-full max-w-lg rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[0_6px_0_var(--ink)]"
      >
        <p className="t-heading text-xl">{titulo}</p>
        <div className="mt-2 text-sm font-semibold leading-relaxed">{children}</div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <button type="button" onClick={onCancelar} disabled={ocupado} className="btn btn-paper">
            {cancelar}
          </button>
          {extra}
          <button type="button" onClick={onConfirmar} disabled={ocupado} className="btn btn-green">
            {confirmar}
          </button>
        </div>
      </div>
    </div>
  );
}
