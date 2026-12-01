import { useId } from "react";
import { hash32, rng } from "@/lib/tp/rng";
import { CORES_CABELO, PELES } from "@/lib/tp/tecnico";

const INK = "#1b1038";
const FUNDOS = ["#ffe9a8", "#bfe9ff", "#ffd0e1", "#d7f5c9", "#e6dcff"];

// cabelo: 0 careca, 1 curto, 2 topete, 3 black power, 4 longo, 5 coque, 6 moicano, 7 raspado, 8 cacheado
const PESO_CABELO = [6, 24, 10, 8, 5, 3, 5, 25, 14];

function sortear(r: () => number, pesos: number[]): number {
  let x = r() * pesos.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pesos.length; i++) if ((x -= pesos[i]) < 0) return i;
  return 0;
}

/** Cara do jogador: sempre a mesma para o mesmo id (nada vai para o save). */
export function rostoDe(id: number) {
  const r = rng(hash32(`rosto:${id}`));
  const cabelo = sortear(r, PESO_CABELO);
  const corCabelo = sortear(r, [40, 30, 12, 8, 6, 4]);
  return {
    pele: Math.floor(r() * PELES.length),
    cabelo,
    corCabelo,
    barba: sortear(r, [55, 20, 12, 13]), // 0 nada, 1 bigode, 2 cavanhaque, 3 barba cheia
    sobrancelha: Math.floor(r() * 3), // 0 reta, 1 brava, 2 alegre
    boca: sortear(r, [45, 30, 25]), // 0 sorriso, 1 séria, 2 dentes
    faixa: r() < 0.06,
    fundo: Math.floor(r() * FUNDOS.length),
  };
}

/**
 * Rosto cartoon anos 90 do jogador (mesmo traço do boneco do técnico),
 * com a camisa nas cores do clube. Tudo vetor: não pesa nada.
 */
export function RostoJogador({ id, cor1 = "#3ec5ff", cor2 = "#fffaf0", className = "", titulo }: { id: number; cor1?: string; cor2?: string; className?: string; titulo?: string }) {
  const clip = useId();
  const f = rostoDe(id);
  const pele = PELES[f.pele];
  const cab = CORES_CABELO[f.corCabelo];
  const s = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const brow = [
    ["M44 49 L55 48", "M65 48 L76 49"],
    ["M44 46 L55 50", "M65 50 L76 46"],
    ["M44 49 Q49 44 55 47", "M65 47 Q71 44 76 49"],
  ][f.sobrancelha];

  return (
    <svg viewBox="12 8 96 96" className={`rounded-full border-2 border-[var(--ink)] ${className}`} role="img" aria-label={titulo ?? "Rosto do jogador"}>
      <defs>
        <clipPath id={clip}>
          <circle cx="60" cy="56" r="48" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="0" width="120" height="130" fill={FUNDOS[f.fundo]} />

        {/* cabelo de trás */}
        {f.cabelo === 3 && <circle cx="60" cy="46" r="36" fill={cab} {...s} />}
        {f.cabelo === 4 && <path d="M30 50 C30 22 46 16 60 16 C76 16 90 22 90 50 L93 92 C85 97 77 95 74 90 L46 90 C43 95 35 97 27 92 Z" fill={cab} {...s} />}
        {f.cabelo === 5 && <circle cx="60" cy="19" r="10" fill={cab} {...s} />}

        {/* camisa do clube */}
        <path d="M8 130 C10 104 31 92 60 92 C89 92 110 104 112 130 Z" fill={cor1} {...s} />
        <path d="M60 92 L60 130" stroke={cor2} strokeWidth={7} opacity="0.55" />

        {/* pescoço, orelhas, rosto */}
        <rect x="49" y="76" width="22" height="20" rx="4" fill={pele} {...s} />
        <path d="M46 93 L60 104 L74 93" fill={cor2} {...s} strokeWidth={3} />
        <circle cx="32" cy="60" r="7" fill={pele} {...s} />
        <circle cx="88" cy="60" r="7" fill={pele} {...s} />
        <ellipse cx="60" cy="56" rx="28" ry="31" fill={pele} {...s} />

        {/* cara */}
        <ellipse cx="44" cy="68" rx="4.5" ry="2.5" fill="#ff6b6b" opacity="0.3" />
        <ellipse cx="76" cy="68" rx="4.5" ry="2.5" fill="#ff6b6b" opacity="0.3" />
        <path d={brow[0]} fill="none" {...s} strokeWidth={3.5} />
        <path d={brow[1]} fill="none" {...s} strokeWidth={3.5} />
        <circle cx="50" cy="58" r="4" fill={INK} />
        <circle cx="70" cy="58" r="4" fill={INK} />
        <circle cx="51.4" cy="56.6" r="1.3" fill="#fff" />
        <circle cx="71.4" cy="56.6" r="1.3" fill="#fff" />
        <path d="M60 61 Q64 66 59 68" fill="none" {...s} strokeWidth={2.5} />
        {f.boca === 0 && <path d="M51 74 Q60 81 69 74" fill="none" {...s} strokeWidth={3} />}
        {f.boca === 1 && <path d="M52 76 L68 76" fill="none" {...s} strokeWidth={3} />}
        {f.boca === 2 && <path d="M50 73 Q60 84 70 73 Z" fill="#fff" {...s} strokeWidth={3} />}

        {/* barba */}
        {f.barba === 3 && <path d="M33 60 C34 82 46 91 60 91 C74 91 86 82 87 60 C83 73 76 80 60 80 C44 80 37 73 33 60 Z" fill={cab} {...s} strokeWidth={3} />}
        {f.barba === 2 && <path d="M53 81 Q60 93 67 81 Q60 85 53 81 Z" fill={cab} {...s} strokeWidth={2.5} />}
        {f.barba >= 1 && <path d="M49 71 Q55 66 60 69 Q65 66 71 71 Q65 74 60 72 Q55 74 49 71 Z" fill={cab} {...s} strokeWidth={2.5} />}

        {/* cabelo da frente */}
        {f.cabelo === 0 && <path d="M46 32 Q52 28 58 29" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity="0.6" />}
        {(f.cabelo === 1 || f.cabelo === 4 || f.cabelo === 5) && <path d="M32 54 C30 30 44 22 60 22 C78 22 90 32 88 54 C84 42 76 37 60 37 C46 37 37 42 32 54 Z" fill={cab} {...s} />}
        {f.cabelo === 2 && <path d="M32 54 C28 32 40 21 56 19 C64 9 86 12 83 25 C90 31 90 43 88 54 C84 41 74 36 60 36 C46 36 37 42 32 54 Z" fill={cab} {...s} />}
        {f.cabelo === 3 && <path d="M34 50 C36 38 46 32 60 32 C74 32 84 38 86 50 C80 44 70 42 60 42 C50 42 40 44 34 50 Z" fill={cab} {...s} />}
        {f.cabelo === 6 && <path d="M52 40 C51 22 56 12 60 9 C64 12 69 22 68 40 C64 36 56 36 52 40 Z" fill={cab} {...s} />}
        {f.cabelo === 7 && <path d="M33 50 C33 32 45 25 60 25 C75 25 87 32 87 50 C82 40 72 35 60 35 C48 35 38 40 33 50 Z" fill={cab} opacity="0.85" {...s} strokeWidth={3} />}
        {f.cabelo === 8 && (
          <path
            d="M32 54 C26 46 30 36 36 34 C36 26 44 22 50 24 C54 18 64 18 68 23 C75 20 83 26 82 33 C89 36 92 46 88 54 C84 44 76 39 60 39 C46 39 37 44 32 54 Z"
            fill={cab}
            {...s}
          />
        )}

        {/* faixa no cabelo */}
        {f.faixa && <path d="M32 44 Q60 32 88 44" fill="none" stroke={cor2} strokeWidth={6} strokeLinecap="round" />}
      </g>
    </svg>
  );
}
