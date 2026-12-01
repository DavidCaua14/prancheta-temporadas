"use client";

import { temCarreira } from "@/lib/tp/carreira";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabase } from "./cliente";

/** Para onde mandar o jogador logado: criar técnico (primeira vez) ou carreira. */
export async function destinoAposLogin(): Promise<"/tecnico/novo" | "/carreira"> {
  const { data } = await supabase().auth.getSession();
  if (!data.session) return "/tecnico/novo";
  return (await temCarreira(data.session.user.id)) ? "/carreira" : "/tecnico/novo";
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

/** O Google está ligado no Supabase? (null = não deu para saber, ex.: sem internet) */
export async function googleLigado(): Promise<boolean | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } });
    if (!r.ok) return null;
    const j = (await r.json()) as { external?: { google?: boolean } };
    return j.external?.google ?? null;
  } catch {
    return null;
  }
}
