import { supabase } from "@/lib/supabase/cliente";

/**
 * Técnico: um por conta (tabela `tecnicos`). Guarda só identidade; reputação,
 * clube e histórico ficam no save da carreira.
 */

export const NOME_MIN = 2;
export const NOME_MAX = 24;

/** Aparência do boneco. Índices pequenos: cabe em poucos bytes no banco. */
export type Avatar = {
  pele: number;
  cabelo: number;
  corCabelo: number;
  barba: number;
  oculos: number;
  roupa: number;
  detalhe: number;
};

export const PELES = ["#ffdbb4", "#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#5c3a21"];
export const CORES_CABELO = ["#1b1038", "#4a2c1a", "#8b5a2b", "#e0b04f", "#c0472b", "#dcdcdc"];
export const CORES_ROUPA = ["#1f9a45", "#ffd23f", "#3ec5ff", "#ff4f8b", "#8b5cf6", "#ff4545", "#2a2170", "#fffaf0", "#ff8a1f", "#1b1038"];

export const CABELOS = ["Careca", "Curto", "Topete", "Black power", "Longo", "Coque", "Moicano"];
export const BARBAS = ["Sem barba", "Bigode", "Cavanhaque", "Barba cheia"];
export const OCULOS = ["Sem óculos", "Redondo", "Escuro"];

export const AVATAR_PADRAO: Avatar = { pele: 2, cabelo: 1, corCabelo: 0, barba: 0, oculos: 0, roupa: 0, detalhe: 1 };

const LIMITES: Record<keyof Avatar, number> = {
  pele: PELES.length,
  cabelo: CABELOS.length,
  corCabelo: CORES_CABELO.length,
  barba: BARBAS.length,
  oculos: OCULOS.length,
  roupa: CORES_ROUPA.length,
  detalhe: CORES_ROUPA.length,
};

/** Garante índices válidos (dados vindos do banco ou do rascunho). */
export function limparAvatar(a: Partial<Record<keyof Avatar, unknown>> | null | undefined): Avatar {
  const out = { ...AVATAR_PADRAO };
  for (const k of Object.keys(LIMITES) as (keyof Avatar)[]) {
    const v = a?.[k];
    if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < LIMITES[k]) out[k] = v;
  }
  return out;
}

export function sortearAvatar(): Avatar {
  const r = (n: number) => Math.floor(Math.random() * n);
  const roupa = r(CORES_ROUPA.length);
  let detalhe = r(CORES_ROUPA.length);
  if (detalhe === roupa) detalhe = (roupa + 1) % CORES_ROUPA.length;
  return {
    pele: r(PELES.length),
    cabelo: r(CABELOS.length),
    corCabelo: r(CORES_CABELO.length),
    barba: Math.random() < 0.5 ? 0 : r(BARBAS.length),
    oculos: Math.random() < 0.7 ? 0 : r(OCULOS.length),
    roupa,
    detalhe,
  };
}

export type Pais = { codigo: string; nome: string; bandeira: string };

export const PAISES: Pais[] = [
  { codigo: "BR", nome: "Brasil", bandeira: "🇧🇷" },
  { codigo: "AR", nome: "Argentina", bandeira: "🇦🇷" },
  { codigo: "UY", nome: "Uruguai", bandeira: "🇺🇾" },
  { codigo: "PY", nome: "Paraguai", bandeira: "🇵🇾" },
  { codigo: "CL", nome: "Chile", bandeira: "🇨🇱" },
  { codigo: "CO", nome: "Colômbia", bandeira: "🇨🇴" },
  { codigo: "PE", nome: "Peru", bandeira: "🇵🇪" },
  { codigo: "EC", nome: "Equador", bandeira: "🇪🇨" },
  { codigo: "BO", nome: "Bolívia", bandeira: "🇧🇴" },
  { codigo: "VE", nome: "Venezuela", bandeira: "🇻🇪" },
  { codigo: "MX", nome: "México", bandeira: "🇲🇽" },
  { codigo: "US", nome: "Estados Unidos", bandeira: "🇺🇸" },
  { codigo: "PT", nome: "Portugal", bandeira: "🇵🇹" },
  { codigo: "ES", nome: "Espanha", bandeira: "🇪🇸" },
  { codigo: "IT", nome: "Itália", bandeira: "🇮🇹" },
  { codigo: "FR", nome: "França", bandeira: "🇫🇷" },
  { codigo: "DE", nome: "Alemanha", bandeira: "🇩🇪" },
  { codigo: "GB", nome: "Reino Unido", bandeira: "🇬🇧" },
  { codigo: "NL", nome: "Holanda", bandeira: "🇳🇱" },
  { codigo: "JP", nome: "Japão", bandeira: "🇯🇵" },
  { codigo: "AO", nome: "Angola", bandeira: "🇦🇴" },
];

export const pais = (codigo: string) => PAISES.find((p) => p.codigo === codigo) ?? PAISES[0];

/** Tira espaços repetidos e caracteres estranhos. */
export function normalizarNome(raw: string): string {
  return raw
    .replace(/[^\p{L}\p{M} .'-]/gu, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^\s+/, "")
    .slice(0, NOME_MAX);
}

export function validarNome(nome: string): string | null {
  const n = nome.trim();
  if (n.length < NOME_MIN) return "O nome precisa de pelo menos 2 letras.";
  if (n.length > NOME_MAX) return `O nome pode ter até ${NOME_MAX} letras.`;
  if (!/\p{L}/u.test(n)) return "Use letras no nome.";
  return null;
}

export type Tecnico = { nome: string; nacionalidade: string; avatar: Avatar };

export async function buscarTecnico(): Promise<Tecnico | null> {
  const { data, error } = await supabase().from("tecnicos").select("nome, nacionalidade, avatar").maybeSingle();
  if (error) throw error;
  return data ? { nome: data.nome, nacionalidade: data.nacionalidade, avatar: limparAvatar(data.avatar) } : null;
}

export type ErroCriar = "ja_existe" | "sessao" | "invalido" | "rede";

export async function criarTecnico(userId: string, t: Tecnico): Promise<{ ok: true } | { erro: ErroCriar }> {
  const { error } = await supabase()
    .from("tecnicos")
    .insert({ user_id: userId, nome: t.nome.trim(), nacionalidade: t.nacionalidade, avatar: limparAvatar(t.avatar) });
  if (!error) return { ok: true };
  if (error.code === "23505") return { erro: "ja_existe" };
  if (error.code === "23514" || error.code === "22P02") return { erro: "invalido" };
  if (error.code === "42501" || /jwt/i.test(error.message)) return { erro: "sessao" };
  return { erro: "rede" };
}
