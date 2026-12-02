"use client";
/* eslint-disable @next/next/no-img-element -- arte já otimizada em WebP */

/**
 * Espaço de divulgação do Prancheta Online (spec, seção 4.2). Um componente para todos os espaços:
 * escolhe a peça em public/tp/promo.json (semente do aparelho + data, sem repetir a última) e respeita a
 * frequência de cada espaço, contada só no aparelho (nada vai para o banco).
 */
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { ONLINE_URL } from "@/lib/clubs";

export type Espaco = "home-hero" | "home-side" | "match-pre" | "match-half" | "match-end" | "season-end" | "milestone" | "loading" | "market" | "career" | "landing";
type Peca = { id: string; espacos: string[]; arte?: string; titulo: string; texto?: string; botao?: string; peso?: number; resultado?: "vitoria" | "derrota"; de?: string; ate?: string };

/** A cada quantas ocasiões o espaço aparece (1 = sempre). */
const FREQUENCIA: Partial<Record<Espaco, number>> = { "match-pre": 3, "match-half": 3, "match-end": 2, loading: 3 };

let pecas: Promise<Peca[]> | null = null;
const carregar = () =>
  (pecas ??= fetch("/tp/promo.json")
    .then((r) => (r.ok ? r.json() : { pecas: [] }))
    .then((j) => j.pecas as Peca[])
    .catch(() => []));

function ler<T>(k: string, padrao: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : padrao;
  } catch {
    return padrao;
  }
}
function gravar(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* sem armazenamento: mostra sempre */
  }
}

/** Decide se o espaço aparece nesta ocasião (`ocasiao` = jogo, temporada... a mesma ocasião não conta duas vezes). */
function apareceAgora(espaco: Espaco, ocasiao: string): boolean {
  if (espaco === "milestone") {
    const hoje = new Date().toISOString().slice(0, 10);
    const ult = ler<{ dia: string; ocasiao: string }>("tp:promo:milestone", { dia: "", ocasiao: "" });
    if (ult.ocasiao === ocasiao) return true;
    if (ult.dia === hoje) return false; // no máximo 1 por dia real
    gravar("tp:promo:milestone", { dia: hoje, ocasiao });
    return true;
  }
  const n = FREQUENCIA[espaco] ?? 1;
  if (n === 1) return true;
  const est = ler<{ n: number; ocasiao: string; mostra: boolean }>(`tp:promo:${espaco}`, { n: -1, ocasiao: "", mostra: false });
  if (est.ocasiao === ocasiao) return est.mostra;
  const prox = est.n + 1;
  const mostra = prox % n === 0;
  gravar(`tp:promo:${espaco}`, { n: prox, ocasiao, mostra });
  return mostra;
}

function escolher(lista: Peca[], espaco: Espaco, resultado?: "vitoria" | "derrota"): Peca | null {
  const hoje = new Date().toISOString().slice(0, 10);
  let ok = lista.filter((p) => p.espacos.includes(espaco) && (!p.de || p.de <= hoje) && (!p.ate || p.ate >= hoje));
  if (resultado) {
    const doResultado = ok.filter((p) => p.resultado === resultado);
    if (doResultado.length) ok = doResultado;
  }
  if (!ok.length) return null;
  const semente = ler<number>("tp:promo:semente", 0) || Math.floor(Math.random() * 1e9);
  gravar("tp:promo:semente", semente);
  const ultima = ler<string>(`tp:promo:ultima:${espaco}`, "");
  const sem = ok.length > 1 ? ok.filter((p) => p.id !== ultima) : ok;
  const total = sem.reduce((t, p) => t + (p.peso ?? 1), 0);
  let x = ((semente + hoje.split("-").reduce((t, v) => t * 31 + Number(v), 7)) % 1000) / 1000 * total;
  for (const p of sem) if ((x -= p.peso ?? 1) < 0) return p;
  return sem[0];
}

/** `ocasiao`: o que conta como "uma vez" para a frequência (jogo, temporada...). Sem ela, cada vez que aparece conta. */
export function PromoSlot({ espaco, ocasiao, resultado, className = "" }: { espaco: Espaco; ocasiao?: string; resultado?: "vitoria" | "derrota"; className?: string }) {
  const [peca, setPeca] = useState<Peca | null>(null);
  useEffect(() => {
    let vivo = true;
    carregar().then((lista) => {
      if (!vivo || !apareceAgora(espaco, ocasiao ?? `${Date.now()}:${Math.random()}`)) return;
      const p = escolher(lista, espaco, resultado);
      if (p) gravar(`tp:promo:ultima:${espaco}`, p.id);
      setPeca(p);
    });
    return () => {
      vivo = false;
    };
  }, [espaco, ocasiao, resultado]);
  if (!peca) return null;
  const href = ONLINE_URL(espaco);

  if (espaco === "loading")
    return <p className={`text-center text-sm font-bold text-white/75 ${className}`}>{peca.titulo}</p>;

  if (espaco === "match-pre" || espaco === "market")
    return (
      <a href={href} className={`flex items-center gap-3 rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--hot)] px-3 py-2 text-sm font-bold text-white shadow-[0_4px_0_var(--ink)] ${className}`}>
        <img src="/art/icon-pvp.webp" alt="" className="h-8 w-8 shrink-0 object-contain" />
        <span className="min-w-0 flex-1">{peca.titulo}</span>
        <Icon name="chevron-right" className="h-5 w-5 shrink-0" />
      </a>
    );

  const grande = espaco === "home-hero" || espaco === "season-end" || espaco === "milestone" || espaco === "landing";
  return (
    <a href={href} className={`relative block overflow-hidden rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--hot)] text-white shadow-[0_5px_0_var(--ink)] ${className}`}>
      {peca.arte && <img src={`/art/${peca.arte}.webp`} alt="" className={`w-full object-cover ${grande ? "h-28 sm:h-36" : "h-24"}`} loading="lazy" />}
      <span className="flex items-center gap-3 p-3">
        <span className="min-w-0 flex-1">
          <span className="t-heading block">{peca.titulo}</span>
          {peca.texto && <span className="block text-xs font-bold text-white/85">{peca.texto}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-1 rounded-xl border-2 border-[var(--ink)] bg-white px-2 py-1 text-xs font-extrabold text-[var(--ink)]">
          {peca.botao ?? "Jogar"}
          <Icon name="chevron-right" className="h-4 w-4" />
        </span>
      </span>
    </a>
  );
}
