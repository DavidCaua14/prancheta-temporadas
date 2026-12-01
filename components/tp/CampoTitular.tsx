import type { Jogador } from "@/lib/tp/data/pacote";
import { NOME_POSICAO } from "@/lib/tp/data/rate";
import { RostoJogador } from "./RostoJogador";
import { efetivo, nivelEncaixe, type Formacao } from "@/lib/tp/tatica";

const COR = { ok: "bg-[var(--grass)]", adaptado: "bg-[var(--sun)]", ruim: "bg-[var(--red)] text-white" } as const;
const curto = (nome: string) => (nome.length <= 10 ? nome : (nome.split(" ").find((p) => p.length > 2) ?? nome).slice(0, 10));

/** Campinho só para ver o time titular (como o "Time titular" da sede do online). */
export function CampoTitular({ formacao, titulares, cores, className = "" }: { formacao: Formacao; titulares: (Jogador | undefined)[]; cores?: [string, string]; className?: string }) {
  return (
    <div className={`pitch relative aspect-[68/90] w-full overflow-hidden rounded-2xl border-[3px] border-[var(--ink)] ${className}`}>
      <svg viewBox="0 0 68 90" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
        <g fill="none" stroke="#fff" strokeWidth="0.5" opacity="0.85">
          <rect x="2" y="2" width="64" height="86" />
          <line x1="2" y1="45" x2="66" y2="45" />
          <circle cx="34" cy="45" r="7" />
          <rect x="18" y="2" width="32" height="12" />
          <rect x="18" y="76" width="32" height="12" />
        </g>
      </svg>
      {formacao.slots.map((s, i) => {
        const j = titulares[i];
        const nivel = j ? nivelEncaixe(j, s.role) : "ruim";
        return (
          <span
            key={i}
            className="absolute flex w-[24%] -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            style={{ left: `${s.spot[0]}%`, top: `${s.spot[1]}%` }}
            title={j ? `${NOME_POSICAO[s.role]}: ${j.nome}` : NOME_POSICAO[s.role]}
          >
            <span className="relative">
              {j ? (
                <RostoJogador id={j.id} cor1={cores?.[0]} cor2={cores?.[1]} className="h-9 w-9 bg-white sm:h-10 sm:w-10" />
              ) : (
                <span className="t-heading grid h-9 w-9 place-items-center rounded-full border-2 border-[var(--ink)] bg-white">?</span>
              )}
              <span className={`t-heading absolute -bottom-1 -right-2 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-[var(--ink)] px-0.5 text-[0.58rem] ${COR[nivel]}`}>{j ? efetivo(j, s.role) : "?"}</span>
            </span>
            <span className="mt-0.5 max-w-full truncate rounded bg-[var(--ink)]/80 px-1 text-[0.58rem] font-extrabold text-white">
              {s.role} · {j ? curto(j.nome) : "—"}
            </span>
          </span>
        );
      })}
    </div>
  );
}
