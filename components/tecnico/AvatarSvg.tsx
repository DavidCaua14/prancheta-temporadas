import { CORES_CABELO, CORES_ROUPA, PELES, type Avatar } from "@/lib/tp/tecnico";

const INK = "#1b1038";

/**
 * Boneco do técnico, cartoon anos 90: contorno grosso, cores chapadas,
 * agasalho de treino com apito. Tudo vetor: não pesa nada.
 */
export function AvatarSvg({ avatar, className = "", fundo = true }: { avatar: Avatar; className?: string; fundo?: boolean }) {
  const pele = PELES[avatar.pele];
  const cab = CORES_CABELO[avatar.corCabelo];
  const roupa = CORES_ROUPA[avatar.roupa];
  const detalhe = CORES_ROUPA[avatar.detalhe];
  const s = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

  return (
    <svg viewBox="0 0 120 130" className={className} role="img" aria-label="Boneco do técnico">
      {fundo && <circle cx="60" cy="66" r="58" fill="#ffd23f" opacity="0.35" />}

      {/* cabelo de trás */}
      {avatar.cabelo === 3 && <circle cx="60" cy="46" r="36" fill={cab} {...s} />}
      {avatar.cabelo === 4 && <path d="M30 50 C30 22 46 16 60 16 C76 16 90 22 90 50 L93 92 C85 97 77 95 74 90 L46 90 C43 95 35 97 27 92 Z" fill={cab} {...s} />}
      {avatar.cabelo === 5 && <circle cx="60" cy="19" r="10" fill={cab} {...s} />}

      {/* pescoço, orelhas, rosto */}
      <rect x="49" y="76" width="22" height="22" rx="4" fill={pele} {...s} />
      <circle cx="32" cy="60" r="7" fill={pele} {...s} />
      <circle cx="88" cy="60" r="7" fill={pele} {...s} />
      <ellipse cx="60" cy="56" rx="28" ry="31" fill={pele} {...s} />

      {/* rosto */}
      <ellipse cx="44" cy="68" rx="4.5" ry="2.5" fill="#ff6b6b" opacity="0.35" />
      <ellipse cx="76" cy="68" rx="4.5" ry="2.5" fill="#ff6b6b" opacity="0.35" />
      <path d="M44 49 Q49 45 55 48" fill="none" {...s} strokeWidth={3} />
      <path d="M65 48 Q71 45 76 49" fill="none" {...s} strokeWidth={3} />
      <circle cx="50" cy="58" r="4" fill={INK} />
      <circle cx="70" cy="58" r="4" fill={INK} />
      <circle cx="51.4" cy="56.6" r="1.3" fill="#fff" />
      <circle cx="71.4" cy="56.6" r="1.3" fill="#fff" />
      <path d="M60 61 Q64 66 59 68" fill="none" {...s} strokeWidth={2.5} />
      <path d="M51 74 Q60 81 69 74" fill="none" {...s} strokeWidth={3} />

      {/* barba */}
      {avatar.barba === 3 && <path d="M33 60 C34 82 46 91 60 91 C74 91 86 82 87 60 C83 73 76 80 60 80 C44 80 37 73 33 60 Z" fill={cab} {...s} strokeWidth={3} />}
      {avatar.barba === 2 && <path d="M53 81 Q60 93 67 81 Q60 85 53 81 Z" fill={cab} {...s} strokeWidth={2.5} />}
      {avatar.barba >= 1 && <path d="M49 71 Q55 66 60 69 Q65 66 71 71 Q65 74 60 72 Q55 74 49 71 Z" fill={cab} {...s} strokeWidth={2.5} />}

      {/* cabelo da frente */}
      {avatar.cabelo === 0 && <path d="M46 32 Q52 28 58 29" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity="0.6" />}
      {(avatar.cabelo === 1 || avatar.cabelo === 4 || avatar.cabelo === 5) && (
        <path d="M32 54 C30 30 44 22 60 22 C78 22 90 32 88 54 C84 42 76 37 60 37 C46 37 37 42 32 54 Z" fill={cab} {...s} />
      )}
      {avatar.cabelo === 2 && (
        <path d="M32 54 C28 32 40 21 56 19 C64 9 86 12 83 25 C90 31 90 43 88 54 C84 41 74 36 60 36 C46 36 37 42 32 54 Z" fill={cab} {...s} />
      )}
      {avatar.cabelo === 3 && <path d="M34 50 C36 38 46 32 60 32 C74 32 84 38 86 50 C80 44 70 42 60 42 C50 42 40 44 34 50 Z" fill={cab} {...s} />}
      {avatar.cabelo === 6 && <path d="M52 40 C51 22 56 12 60 9 C64 12 69 22 68 40 C64 36 56 36 52 40 Z" fill={cab} {...s} />}

      {/* óculos */}
      {avatar.oculos === 1 && (
        <g fill="#fff" fillOpacity="0.25" {...s} strokeWidth={3}>
          <circle cx="50" cy="58" r="8" />
          <circle cx="70" cy="58" r="8" />
          <path d="M58 58 L62 58" />
        </g>
      )}
      {avatar.oculos === 2 && (
        <g {...s} strokeWidth={3}>
          <rect x="40" y="52" width="18" height="11" rx="4" fill={INK} />
          <rect x="62" y="52" width="18" height="11" rx="4" fill={INK} />
          <path d="M58 56 L62 56" />
          <path d="M43 55 L48 55" stroke="#fff" strokeOpacity="0.5" strokeWidth={2} />
        </g>
      )}

      {/* agasalho */}
      <path d="M12 130 C14 104 33 93 60 93 C87 93 106 104 108 130 Z" fill={roupa} {...s} />
      <path d="M27 106 L37 130 M93 106 L83 130" stroke={detalhe} strokeWidth={6} strokeLinecap="round" />
      <path d="M47 94 L60 111 L73 94" fill={detalhe} {...s} strokeWidth={3} />
      <path d="M60 111 L60 130" {...s} strokeWidth={3} />

      {/* apito */}
      <path d="M50 96 Q46 112 66 118" fill="none" stroke={INK} strokeWidth={1.8} />
      <rect x="64" y="113" width="12" height="8" rx="3" fill="#cfd6e0" {...s} strokeWidth={2.5} />
    </svg>
  );
}
