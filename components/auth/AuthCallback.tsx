"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/cliente";
import { destinoAposLogin } from "@/lib/supabase/conta";

/**
 * Volta do Google: troca o código pela sessão (fica salva no aparelho) e
 * manda para a criação do técnico ou para a carreira.
 */
export function AuthCallback() {
  const router = useRouter();
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const sb = supabase();
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      try {
        if (params.get("error")) throw new Error(params.get("error_description") ?? "oauth");
        if (code) {
          const { error } = await sb.auth.exchangeCodeForSession(code);
          // código já usado (ex.: recarregou a página)? Se a sessão existe, segue.
          if (error && !(await sb.auth.getSession()).data.session) throw error;
        }
        if (!(await sb.auth.getSession()).data.session) throw new Error("sem sessão");
        const destino = await destinoAposLogin();
        if (vivo) router.replace(destino);
      } catch {
        if (vivo) setFalhou(true);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [router]);

  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center text-center">
      <div className="panel w-full px-6 py-8">
        {falhou ? (
          <>
            <p className="t-heading text-xl">Não deu para entrar</p>
            <p className="mt-2 text-sm opacity-75">O login foi cancelado ou expirou. Tente de novo.</p>
            <Link href="/entrar?erro=1" className="btn btn-green mt-5 w-full">
              Tentar de novo
            </Link>
          </>
        ) : (
          <>
            <span className="mx-auto block h-10 w-10 animate-spin rounded-full border-4 border-[var(--ink)] border-t-[var(--sun)]" />
            <p className="t-heading mt-4 text-xl">Entrando em campo...</p>
            <p className="mt-1 text-sm opacity-70">Preparando o vestiário.</p>
          </>
        )}
      </div>
    </div>
  );
}
