"use client";

import { supabase } from "@/lib/supabase/cliente";

/**
 * Painel administrativo. O admin é fixo: esta conta, logada com o Google.
 * Aqui só serve para mostrar ou esconder o painel; quem decide é o banco (tp_eh_admin, migração
 * supabase/migrations/20261204000000_tp_admin.sql), que tem o mesmo e-mail escrito.
 */
export const ADMIN_EMAIL = "contatodavidcaua@gmail.com";

export const ehEmailAdmin = (email?: string | null) => (email ?? "").trim().toLowerCase() === ADMIN_EMAIL;

export type Contagem = { nome: string | number; n: number };
export type PorDia = { dia: string; n: number };

export type ResumoAdmin = {
  usuarios: number;
  com_save: number;
  novos_24h: number;
  novos_7d: number;
  novos_30d: number;
  login_24h: number;
  login_7d: number;
  ativos_24h: number;
  ativos_7d: number;
  ativos_30d: number;
  bytes: number;
  suspensos: number;
  rep_media: number | null;
  rep_max: number | null;
  titulos: number;
  temporada_max: number | null;
  por_liga: Contagem[];
  por_temporada: Contagem[];
  top_clubes: Contagem[];
  formatos: Contagem[];
  cadastros_dia: PorDia[];
  jogando_dia: PorDia[];
  gerado_em: string;
};

export type UsuarioAdmin = {
  user_id: string;
  email: string | null;
  nome: string;
  avatar: string;
  criado_em: string;
  ultimo_login: string | null;
  provedores: string;
  clube: string | null;
  liga: string | null;
  temporada: number | null;
  reputacao: number | null;
  titulos: number | null;
  versao: number | null;
  formato: number | null;
  bytes: number | null;
  salvo_em: string | null;
  aparelho: string | null;
  suspenso: boolean;
  motivo: string | null;
  suspenso_ate: string | null;
  total: number;
};

export type Ordem = "recentes" | "jogando" | "login" | "reputacao";

export type Aviso = { texto: string; tipo: "info" | "alerta"; ativo: boolean; atualizado_em: string };

const erro = (e: { message: string } | null) => {
  if (e) throw new Error(e.message.includes("acesso negado") ? "Acesso negado: só o admin pode fazer isso." : e.message);
};

/** O banco confirma que a conta logada é o admin (o e-mail certo, entrando pelo Google). */
export async function souAdmin(): Promise<boolean> {
  const { data, error } = await supabase().rpc("tp_eh_admin");
  erro(error);
  return data === true;
}

export async function lerResumo(): Promise<ResumoAdmin> {
  const { data, error } = await supabase().rpc("tp_admin_resumo");
  erro(error);
  return data as ResumoAdmin;
}

export async function listarUsuarios(busca: string, ordem: Ordem, pagina: number, limite = 25): Promise<UsuarioAdmin[]> {
  const { data, error } = await supabase().rpc("tp_admin_usuarios", { p_busca: busca, p_ordem: ordem, p_limite: limite, p_pagina: pagina });
  erro(error);
  return (data ?? []) as UsuarioAdmin[];
}

export async function suspender(uid: string, motivo: string, dias: number | null) {
  const { error } = await supabase().rpc("tp_admin_suspender", { p_user: uid, p_motivo: motivo, p_dias: dias });
  erro(error);
}

export async function reativar(uid: string) {
  const { error } = await supabase().rpc("tp_admin_reativar", { p_user: uid });
  erro(error);
}

/** Apaga o save na nuvem (arquivo e linha). O save no aparelho do jogador não é tocado. */
export async function apagarSaveNuvem(uid: string) {
  const sb = supabase();
  const r = await sb.storage.from("tp-saves").remove([`${uid}/0.bin`]);
  if (r.error) throw new Error(r.error.message);
  const { error } = await sb.rpc("tp_admin_apagar_save", { p_user: uid });
  erro(error);
}

export async function baixarSave(uid: string): Promise<Uint8Array> {
  const { data, error } = await supabase().storage.from("tp-saves").download(`${uid}/0.bin`);
  if (error) throw new Error(error.message);
  return new Uint8Array(await data.arrayBuffer());
}

/** Aviso para todos (faixa na sede). Qualquer pessoa lê; só o admin grava. */
export async function lerAviso(): Promise<Aviso | null> {
  const { data, error } = await supabase().from("tp_aviso").select("texto, tipo, ativo, atualizado_em").eq("id", 1).maybeSingle();
  if (error) return null;
  return data as Aviso | null;
}

export async function gravarAviso(texto: string, tipo: Aviso["tipo"], ativo: boolean) {
  const { error } = await supabase().rpc("tp_admin_aviso", { p_texto: texto, p_tipo: tipo, p_ativo: ativo });
  erro(error);
}

/** Suspensão da conta logada (null = não está suspensa ou o banco ainda não tem a tabela). */
export async function minhaSuspensao(uid: string): Promise<{ motivo: string; ate: string | null } | null> {
  const { data, error } = await supabase().from("tp_suspensos").select("motivo, ate").eq("user_id", uid).maybeSingle();
  if (error || !data) return null;
  if (data.ate && new Date(data.ate).getTime() <= Date.now()) return null;
  return data as { motivo: string; ate: string | null };
}
