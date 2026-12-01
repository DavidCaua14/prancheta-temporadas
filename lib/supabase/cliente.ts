"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente do Supabase no navegador (único). O jogo roda no navegador, então a
 * sessão fica no localStorage e não passa pelo servidor do Next.
 * Só a chave publicável vai aqui; quem protege os dados é o RLS do banco.
 */
// URL e chave publicável são públicas (vão para o navegador de qualquer jeito);
// dá para trocar por variáveis de ambiente na Vercel.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://aztfhpcjbilwqiiatfdt.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_1DqIIaxdsKlyQO82JK5RXA_ztatc_d4";

let cliente: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (cliente) return cliente;
  cliente = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      autoRefreshToken: true,
      // a troca do código pela sessão é feita em /auth/callback
      detectSessionInUrl: false,
      storageKey: "tp-sessao",
    },
  });
  return cliente;
}
