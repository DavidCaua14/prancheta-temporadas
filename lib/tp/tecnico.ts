/**
 * Técnico: vive dentro do save (spec, seção 7.2). Aqui ficam as opções da criação,
 * a validação e a reputação inicial (seção 10.1 e 10.2).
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

export const IDADE_MIN = 30;
export const IDADE_MAX = 60;

export const ESTILOS = [
  { id: 0, nome: "Ofensivo", texto: "Time para frente, pressão e muitos gols." },
  { id: 1, nome: "Equilibrado", texto: "Sabe atacar e defender conforme o jogo." },
  { id: 2, nome: "Defensivo", texto: "Defesa sólida e contra-ataque." },
] as const;

/** Passado: define a reputação inicial (5–20). */
export const PASSADOS = [
  { id: 0, nome: "Sem experiência", texto: "Estudou o jogo de fora. Começa do zero.", reputacao: 5 },
  { id: 1, nome: "Ex-amador", texto: "Jogou na várzea e em times pequenos.", reputacao: 12 },
  { id: 2, nome: "Ex-profissional", texto: "Jogou profissionalmente. Tem nome no meio.", reputacao: 20 },
] as const;

export const reputacaoInicial = (passado: number) => PASSADOS[passado]?.reputacao ?? 5;

/** Selo da reputação (seção 10.2). */
export function seloReputacao(r: number): string {
  if (r < 20) return "Desconhecido";
  if (r < 35) return "Local";
  if (r < 50) return "Regional";
  if (r < 70) return "Nacional";
  if (r < 85) return "Continental";
  return "Mundial";
}

/** O que a criação do técnico produz (vira o bloco "técnico" do save). */
export type NovoTecnico = {
  nome: string;
  nacionalidade: string;
  idade: number;
  estilo: number;
  passado: number;
  avatar: Avatar;
};

export function validarTecnico(t: Partial<NovoTecnico> | null | undefined): NovoTecnico | null {
  if (!t || validarNome(t.nome ?? "")) return null;
  const idade = Number(t.idade);
  if (!Number.isInteger(idade) || idade < IDADE_MIN || idade > IDADE_MAX) return null;
  if (!ESTILOS.some((e) => e.id === t.estilo) || !PASSADOS.some((p) => p.id === t.passado)) return null;
  return {
    nome: t.nome!.trim(),
    nacionalidade: pais(t.nacionalidade ?? "BR").codigo,
    idade,
    estilo: t.estilo!,
    passado: t.passado!,
    avatar: limparAvatar(t.avatar),
  };
}

/** Rascunho da criação no aparelho (entre /tecnico/novo e a escolha do clube). */
export const RASCUNHO_TECNICO = "tp:rascunho-tecnico";
