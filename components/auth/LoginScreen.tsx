"use client";
/* eslint-disable @next/next/no-img-element -- artes e escudos já otimizados em WebP */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { MascotTipInline, MascotTipSide } from "@/components/game/MascotTip";
import { Icon } from "@/components/ui/Icon";
import { crestSrc } from "@/lib/clubs";
import { supabase } from "@/lib/supabase/cliente";
import { destinoAposLogin, entrarComGoogle, googleLigado } from "@/lib/supabase/conta";
import { GoogleLogo } from "./GoogleLogo";

type Status = "verificando" | "parado" | "indo" | "desligado" | "erro";

// o escudo da parede muda a cada visita (sempre um clube de acesso: é onde a carreira começa)
const LOGIN_CLUBS = ["itabaiana", "paysandu", "santa-cruz", "figueirense", "portuguesa", "guarani", "joinville", "gama", "treze", "volta-redonda"];

/**
 * Login do Temporadas, igual ao online: um botão só, conta Google, sem senha.
 * Entrar e criar conta são a mesma coisa. A volta do Google cai em /auth/callback.
 */
export function LoginScreen({ mascot }: { mascot: ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("verificando");
  const [club, setClub] = useState(LOGIN_CLUBS[0]);

  // já está logado? Vai direto para o técnico (ou para a criação dele)
  useEffect(() => {
    let vivo = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sorteio só no navegador (o HTML pré-gerado usa o primeiro)
    setClub(LOGIN_CLUBS[Math.floor(Math.random() * LOGIN_CLUBS.length)]);
    (async () => {
      const { data } = await supabase().auth.getSession();
      if (!vivo) return;
      if (data.session) {
        try {
          router.replace(await destinoAposLogin());
          return;
        } catch {
          // sem conexão: deixa tentar de novo pelo botão
        }
      }
      setStatus(new URLSearchParams(window.location.search).has("erro") ? "erro" : "parado");
    })();
    return () => {
      vivo = false;
    };
  }, [router]);

  async function irParaGoogle() {
    setStatus("indo");
    if ((await googleLigado()) === false) return setStatus("desligado");
    const { error } = await entrarComGoogle();
    if (error) setStatus("erro");
    // sem erro, o navegador já está indo para o Google
  }

  const ocupado = status === "verificando" || status === "indo";

  const tip =
    status === "desligado"
      ? "Ops! O login com Google ainda está sendo ligado. Volta daqui a pouquinho!"
      : status === "erro"
        ? "Hmm, a entrada não deu certo. Tenta de novo que eu seguro a porta do vestiário."
        : "Opa, professor! Entra com sua conta Google que eu te ajudo a montar o seu técnico.";

  return (
    <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_300px] lg:pt-6">
      <div className="mx-auto w-full min-w-0 max-w-xl">
        <MascotTipInline mascot={mascot}>{tip}</MascotTipInline>

        <section className="overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
          {/* faixa ilustrada: sala do técnico, com um escudo real no lugar do escudo em branco da parede */}
          <div className="relative aspect-[3/1] border-b-[3px] border-[var(--ink)]">
            <img src="/art/banner-login-temporadas.webp" alt="" className="absolute inset-0 h-full w-full" />
            <img
              src={crestSrc(club, 128)}
              alt=""
              className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_2px_0_rgba(27,16,56,0.5)]"
              style={{ left: "86.8%", top: "36.4%", width: "13.2%" }}
            />
          </div>

          <div className="px-5 pb-6 pt-6 sm:px-8 sm:pb-8">
            <span className="tag">Vestiário</span>
            <h1 className="t-display mt-3 text-3xl text-[var(--ink)] [text-shadow:0.05em_0.05em_0_var(--sun)] sm:text-4xl">Entre em campo</h1>
            <p className="mt-2 leading-relaxed opacity-75">
              Use sua conta Google para criar seu técnico e começar a carreira num clube de verdade. Sem senha para decorar.
            </p>

            <button
              type="button"
              onClick={irParaGoogle}
              disabled={ocupado}
              className="btn btn-paper btn-lg mt-6 w-full !bg-white disabled:cursor-wait disabled:opacity-70"
            >
              {ocupado ? (
                <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-[3px] border-[var(--ink)] border-t-transparent" />
              ) : (
                <GoogleLogo className="h-6 w-6 shrink-0" />
              )}
              <span className="min-w-0">{status === "verificando" ? "Verificando..." : status === "indo" ? "Abrindo o Google..." : "Continuar com Google"}</span>
            </button>

            {status === "desligado" && (
              <p role="alert" className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--cream)] px-4 py-3 text-sm font-semibold">
                O login com Google ainda não foi ativado no servidor. Tente novamente mais tarde.
              </p>
            )}
            {status === "erro" && (
              <p role="alert" className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[#ffe0e0] px-4 py-3 text-sm font-semibold">
                Não foi possível entrar. Confira sua conexão e tente de novo.
              </p>
            )}

            <ul className="mt-6 grid gap-2 text-sm font-semibold sm:grid-cols-3">
              {["Grátis para jogar", "Clubes reais", "Carreira salva"].map((t) => (
                <li key={t} className="flex items-center gap-2 rounded-xl bg-[var(--cream)] px-3 py-2">
                  <Icon name="check" className="h-4 w-4 shrink-0 text-[var(--grass-2)]" />
                  {t}
                </li>
              ))}
            </ul>

            <p className="mt-6 text-xs leading-relaxed opacity-60">
              Ao entrar, você aceita os <span className="font-bold underline">Termos de uso</span> e a <span className="font-bold underline">Política de privacidade</span>. Usamos
              apenas seu e-mail e nome do Google para identificar sua conta.
            </p>
          </div>
        </section>

        <p className="mt-5 text-center">
          <Link href="/" className="text-sm font-bold text-white/80 underline-offset-4 hover:text-white hover:underline">
            <Icon name="back" className="mr-1 inline h-4 w-4 align-[-3px]" />
            Voltar para o início
          </Link>
        </p>
      </div>

      <MascotTipSide mascot={mascot}>{tip}</MascotTipSide>
    </div>
  );
}
