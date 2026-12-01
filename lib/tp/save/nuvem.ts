import { supabase } from "@/lib/supabase/cliente";
import { FORMATO } from "./formato";
import { idAparelho, type Resumo, type SaveLocal } from "./local";

/**
 * Cópia na nuvem (spec, seção 6 e 7.4): arquivo em tp-saves/{uid}/0.bin + 1 linha em tp_saves.
 * Ordem do envio: (1) upload, (2) tp_commit com a versão esperada.
 */

export type LinhaNuvem = { version: number; format: number; bytes: number; checksum: string; device: string | null; summary: Resumo; updated_at: string };

const caminho = (uid: string) => `${uid}/0.bin`;

/** Só a linha de metadados (~300 B). Nada de baixar o arquivo aqui. */
export async function lerLinha(): Promise<LinhaNuvem | null> {
  const { data, error } = await supabase().from("tp_saves").select("version, format, bytes, checksum, device, summary, updated_at").eq("slot", 0).maybeSingle();
  if (error) throw error;
  return data as LinhaNuvem | null;
}

export async function baixarArquivo(uid: string): Promise<Uint8Array> {
  const { data, error } = await supabase().storage.from("tp-saves").download(caminho(uid));
  if (error) throw error;
  return new Uint8Array(await data.arrayBuffer());
}

export type ResultadoEnvio = { ok: true; versao: number } | { conflito: true } | { erro: string };

/** Envia o save local para a nuvem. Não faz nada se o checksum é o mesmo da nuvem. */
export async function enviar(uid: string, s: SaveLocal): Promise<ResultadoEnvio> {
  if (s.nuvem?.checksum === s.checksum) return { ok: true, versao: s.nuvem.versao };
  const sb = supabase();
  // outro aparelho salvou depois da última sincronização? Não sobrescreve o arquivo.
  try {
    const linha = await lerLinha();
    if ((linha?.version ?? 0) !== (s.nuvem?.versao ?? 0)) return { conflito: true };
  } catch (e) {
    return { erro: (e as Error).message };
  }
  const up = await sb.storage
    .from("tp-saves")
    .upload(caminho(uid), new Blob([s.arquivo as BlobPart], { type: "application/octet-stream" }), { upsert: true, contentType: "application/octet-stream" });
  if (up.error) return { erro: up.error.message };
  const { data, error } = await sb.rpc("tp_commit", {
    p_slot: 0,
    p_expected: s.nuvem?.versao ?? 0,
    p_format: FORMATO,
    p_bytes: s.bytes,
    p_checksum: s.checksum,
    p_device: idAparelho(),
    p_summary: s.resumo,
  });
  if (error) return { erro: error.message };
  if (data == null) return { conflito: true };
  return { ok: true, versao: data as number };
}
