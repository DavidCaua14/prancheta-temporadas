"use client";

import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabase } from "./cliente";

export type Sessao = { estado: "carregando" } | { estado: "fora" } | { estado: "dentro"; usuario: User };

/** Sessão atual, atualizada quando o jogador entra ou sai (inclusive em outra aba). */
export function useSessao(): Sessao {
  const [sessao, setSessao] = useState<Sessao>({ estado: "carregando" });
  useEffect(() => {
    const sb = supabase();
    let vivo = true;
    sb.auth.getSession().then(({ data }) => {
      if (vivo) setSessao(data.session ? { estado: "dentro", usuario: data.session.user } : { estado: "fora" });
    });
    const { data } = sb.auth.onAuthStateChange((_evento, s) => {
      setSessao(s ? { estado: "dentro", usuario: s.user } : { estado: "fora" });
    });
    return () => {
      vivo = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return sessao;
}

/** Para onde mandar o jogador logado: criar técnico (primeira vez) ou carreira. */
export async function destinoAposLogin(): Promise<"/tecnico/novo" | "/carreira"> {
  const { data, error } = await supabase().from("tecnicos").select("user_id").maybeSingle();
  if (error) throw error;
  return data ? "/carreira" : "/tecnico/novo";
}

export async function sair() {
  await supabase().auth.signOut();
}

/** Leva para o Google (mesmo jeito do online). A volta cai em /auth/callback. */
export function entrarComGoogle() {
  return supabase().auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      queryParams: { prompt: "select_account" },
    },
  });
}
