"use client";
/* eslint-disable @next/next/no-img-element -- arte já otimizada em WebP */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PASSOS, gravarTutorial, lerTutorial, ouvirTutorial, passoAtual, type PaginaTutorial } from "@/lib/tp/tutorial";

type Caixa = { x: number; y: number; w: number; h: number };
const FOLGA = 8; // espaço em volta do destaque
const MARGEM = 16; // distância mínima das bordas da tela

/**
 * Tutorial guiado: escurece a tela, destaca o elemento do passo (data-tut) e mostra o balão da mascote.
 * `ativo` = false esconde (ex.: a sede está em outra aba). Só aparece no passo da página atual.
 */
export function Tutorial({ uid, pagina, nova, ativo = true }: { uid: string | null; pagina: PaginaTutorial; nova: boolean; ativo?: boolean }) {
  const router = useRouter();
  const valor = useSyncExternalStore(
    ouvirTutorial,
    () => (uid ? lerTutorial(uid) : "fim"),
    () => "fim",
  );
  const passo = passoAtual(valor, nova);
  const p = passo !== null ? PASSOS[passo] : null;
  const seletor = p?.alvo ?? null;
  const visivel = !!uid && ativo && !!p && p.pagina === pagina;

  const [alvo, setAlvo] = useState<Caixa | null>(null);
  const [tela, setTela] = useState({ w: 0, h: 0 });
  const [bh, setBh] = useState(220);
  const balao = useRef<HTMLDivElement>(null);

  const medir = useCallback(() => {
    setTela({ w: window.innerWidth, h: window.innerHeight });
    const el = seletor ? document.querySelector<HTMLElement>(`[data-tut="${seletor}"]`) : null;
    const r = el?.getBoundingClientRect();
    setAlvo(r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null);
    if (balao.current) setBh(balao.current.offsetHeight);
  }, [seletor]);

  // a cada passo: rola até o alvo (ele pode aparecer depois que a página carrega) e acompanha rolagem e tamanho da tela
  useEffect(() => {
    if (!visivel) return;
    let tentativas = 0;
    let t = 0;
    const achar = () => {
      const el = seletor ? document.querySelector<HTMLElement>(`[data-tut="${seletor}"]`) : null;
      if (el) {
        const r = el.getBoundingClientRect();
        // alvo alto (campinho no celular): mostra o topo dele; senão, no meio da tela
        el.scrollIntoView({ block: r.height > window.innerHeight * 0.55 ? "start" : "center" });
      } else if (seletor && tentativas++ < 10) {
        t = window.setTimeout(achar, 300);
        return;
      }
      t = window.setTimeout(medir, 350);
    };
    t = window.setTimeout(achar, 60);
    const raf = () => requestAnimationFrame(medir);
    window.addEventListener("scroll", raf, { passive: true });
    window.addEventListener("resize", raf);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("scroll", raf);
      window.removeEventListener("resize", raf);
    };
  }, [visivel, passo, seletor, medir]);

  if (!visivel || !p || passo === null || !uid) return null;

  const avancar = () => gravarTutorial(uid, passo + 1 >= PASSOS.length ? "fim" : passo + 1);
  const pular = () => gravarTutorial(uid, "fim");

  // balão: embaixo do alvo se couber, senão em cima, senão grudado no pé da tela
  const largura = Math.min(360, (tela.w || 360) - MARGEM * 2);
  let estilo: React.CSSProperties;
  // (sem transform: a animação de entrada do balão usa transform)
  if (!alvo || !tela.w) estilo = { left: 0, right: 0, marginLeft: "auto", marginRight: "auto", top: "50%", marginTop: -bh / 2, width: largura };
  else {
    const left = Math.min(Math.max(MARGEM, alvo.x + alvo.w / 2 - largura / 2), tela.w - largura - MARGEM);
    const baixo = alvo.y + alvo.h + FOLGA + 12;
    const cima = alvo.y - FOLGA - 12 - bh;
    if (baixo + bh <= tela.h - MARGEM) estilo = { left, top: baixo, width: largura };
    else if (cima >= MARGEM) estilo = { left, top: cima, width: largura };
    else estilo = { left, bottom: MARGEM, width: largura };
  }

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={`Tutorial: ${p.titulo}`}>
      {alvo ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl outline outline-[3px] outline-[var(--sun)] transition-all duration-200"
          style={{ left: alvo.x - FOLGA, top: alvo.y - FOLGA, width: alvo.w + FOLGA * 2, height: alvo.h + FOLGA * 2, boxShadow: "0 0 0 9999px rgba(27,16,56,0.74)" }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgba(27,16,56,0.74)]" />
      )}
      <div ref={balao} className="anim-pop absolute rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-3.5 text-[var(--ink)] shadow-[0_6px_0_var(--ink)]" style={estilo}>
        <div className="flex gap-3">
          <div className="h-16 w-14 shrink-0 overflow-hidden [&_img]:h-[150%] [&_img]:w-[150%] [&_img]:max-w-none [&_img]:-translate-x-[17%] [&_img]:object-cover [&_img]:object-top">
            <img src="/art/mascote.webp" alt="" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.14em] opacity-50">
              Tutorial · {passo + 1} de {PASSOS.length}
            </p>
            <p className="t-heading leading-tight">{p.titulo}</p>
            <p className="mt-1 text-sm font-semibold leading-snug">{p.texto}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button type="button" onClick={pular} className="rounded-lg px-2 py-1.5 text-xs font-extrabold opacity-60 hover:opacity-100">
            Pular tutorial
          </button>
          <span className="flex-1" />
          {p.ir ? (
            <button
              type="button"
              onClick={() => {
                avancar();
                router.push(p.ir!.href);
              }}
              className="btn btn-green btn-sm"
            >
              {p.ir.rotulo}
            </button>
          ) : (
            <button type="button" onClick={avancar} className="btn btn-green btn-sm" autoFocus>
              {passo + 1 >= PASSOS.length ? "Bora!" : "Próximo"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
