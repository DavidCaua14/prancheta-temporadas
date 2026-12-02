/* eslint-disable @next/next/no-img-element -- arte já otimizada em WebP */
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";

/** Moldura das telas do jogo (login, carreira): estádio ao fundo e logo no topo, igual ao online. */
export function Shell({ children, topRight, bare, voltar }: { children: ReactNode; topRight?: ReactNode; bare?: boolean; voltar?: { href: string; titulo: string; rotulo?: string } }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <img src="/art/bg-jogo.webp" alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[rgba(29,22,80,0.25)]" />
      </div>
      {voltar && (
        // telas internas: barra fixa com o voltar sempre no mesmo lugar (celular e computador)
        <header className="sticky top-0 z-30 border-b-[3px] border-[var(--ink)] bg-[var(--night-2)]">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-3 sm:px-6">
            <Link href={voltar.href} className="flex h-10 shrink-0 items-center gap-1 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--paper)] px-3 text-sm font-extrabold text-[var(--ink)] shadow-[0_3px_0_var(--ink)] active:translate-y-0.5 active:shadow-none">
              <Icon name="back" className="h-5 w-5" />
              {voltar.rotulo ?? "Sede"}
            </Link>
            <p className="t-heading min-w-0 flex-1 truncate text-lg text-white">{voltar.titulo}</p>
            <span className="hidden lg:block">
              <Logo />
            </span>
            {topRight}
          </div>
        </header>
      )}
      {!bare && !voltar && (
        <header className="relative z-20 flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="Voltar para o início" className="min-w-0">
            <Logo />
          </Link>
          {topRight}
        </header>
      )}
      <main className={`relative z-10 flex flex-1 flex-col ${bare ? "" : voltar ? "px-3 pb-10 pt-2 sm:px-6" : "px-4 pb-10 sm:px-6"}`}>{children}</main>
    </div>
  );
}

export function Mascot({ className = "" }: { className?: string }) {
  return <img src="/art/mascote.webp" alt="" className={`object-contain object-bottom ${className}`} />;
}
