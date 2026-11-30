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

/** Mensagens do Supabase Auth em português, no tom do jogo. */
export function traduzirErro(e: unknown): string {
  const msg = (e as { message?: string; code?: string })?.message ?? "";
  const code = (e as { code?: string })?.code ?? "";
  const t: Record<string, string> = {
    invalid_credentials: "E-mail ou senha não conferem. Confere aí, professor!",
    user_already_exists: "Esse e-mail já tem conta. Use a aba \"Já tenho conta\".",
    email_exists: "Esse e-mail já tem conta. Use a aba \"Já tenho conta\".",
    weak_password: "Senha fraca. Use pelo menos 8 caracteres.",
    email_address_invalid: "Esse e-mail não parece válido.",
    validation_failed: "Confira o e-mail e a senha.",
    email_not_confirmed: "Falta confirmar o e-mail. Veja sua caixa de entrada.",
    over_request_rate_limit: "Muitas tentativas. Espere um pouco e tente de novo.",
    over_email_send_rate_limit: "Muitos e-mails enviados. Espere um pouco e tente de novo.",
    signup_disabled: "Cadastro fechado no momento.",
  };
  if (t[code]) return t[code];
  if (/fetch|network/i.test(msg)) return "Sem conexão com o servidor. Verifique a internet.";
  return "Deu ruim no login. Tente de novo em instantes.";
}
