/* eslint-disable @next/next/no-img-element -- artes já otimizadas em WebP */
import { Crest } from "@/components/Crest";
import { Icon } from "@/components/ui/Icon";
import { COMPETICOES, logoCompeticao } from "@/lib/competicoes";

// gigantes do Brasil em volta da prancheta
const RODA = [
  ["flamengo", "Flamengo"],
  ["palmeiras", "Palmeiras"],
  ["corinthians", "Corinthians"],
  ["sao-paulo", "São Paulo"],
  ["gremio", "Grêmio"],
  ["internacional", "Internacional"],
  ["atletico-mg", "Atlético-MG"],
  ["cruzeiro", "Cruzeiro"],
  ["vasco", "Vasco"],
  ["bahia", "Bahia"],
] as const;

/** Raios estáticos atrás dos escudos (mesmo desenho do destaque do online). */
function Sunburst({ className }: { className?: string }) {
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden>
      <circle r="98" fill="var(--night-3)" />
      {Array.from({ length: 16 }, (_, i) => (
        <path key={i} d="M0 0 L-12 -98 L12 -98Z" fill="rgba(255,210,63,0.13)" transform={`rotate(${i * 22.5})`} />
      ))}
      <circle r="98" fill="none" stroke="var(--ink)" strokeWidth="3" />
    </svg>
  );
}

/** Roda de escudos dos gigantes em volta da prancheta do técnico. */
function CrestWheel() {
  const ring = RODA.map(([slug, name]) => ({ slug, name }));
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[460px]">
      <Sunburst className="absolute inset-[3%] h-[94%] w-[94%]" />
      {ring.map((club, i) => {
        const a = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
        const x = 50 + Math.cos(a) * 39;
        const y = 50 + Math.sin(a) * 39;
        return (
          <Crest
            key={club.slug}
            slug={club.slug}
            name={club.name}
            size={128}
            className="crest-pop absolute h-[19%] w-[19%] -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${0.08 * i}s` }}
          />
        );
      })}
      <div className="absolute left-1/2 top-1/2 flex h-[40%] w-[40%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[4px] border-[var(--ink)] bg-[var(--sun)] shadow-[0_6px_0_var(--ink)]">
        <img src="/art/icon-temporadas.webp" alt="" className="h-[78%] w-[78%] object-contain" />
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section id="topo" className="relative overflow-hidden border-b-[3px] border-[var(--ink)]">
      <img src="/art/hero-stadium.webp" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-90" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,var(--night)_0%,rgba(29,22,80,0.85)_40%,rgba(29,22,80,0.35)_75%,rgba(29,22,80,0.2)_100%)] max-lg:bg-[linear-gradient(180deg,rgba(29,22,80,0.55)_0%,rgba(29,22,80,0.9)_55%,var(--night)_100%)]"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pb-20">
        <div className="text-center lg:text-left">
          <span className="tag">
            <span className="h-2 w-2 rounded-full bg-[var(--grass)]" />
            Futebol brasileiro · carreira de técnico · grátis
          </span>
          <h1 className="t-display mt-5 text-[2.5rem] leading-[1.05] sm:text-6xl lg:text-[4rem]">
            Da Série D à
            <br />
            <span className="text-[var(--sun)]">Libertadores.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/85 sm:text-xl lg:mx-0">
            Seja técnico de <strong className="font-extrabold text-white">clubes reais</strong> de todos os estados do Brasil. Comece no estadual e na Série D,
            suba de divisão, encare a Copa do Brasil e receba propostas de Flamengo, Palmeiras, Corinthians e companhia.
          </p>
          <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <a href="/entrar" className="btn btn-green btn-lg">
              <Icon name="play" className="h-5 w-5" /> Começar minha carreira
            </a>
            <a href="#clubes" className="btn btn-ghost btn-lg">
              Ver os clubes
            </a>
          </div>
          <ul className="mx-auto mt-6 flex max-w-sm flex-wrap justify-center gap-2 sm:max-w-none lg:mx-0 lg:justify-start" aria-label="Campeonatos principais">
            {COMPETICOES.filter((c) => c.grupo !== "estadual").map((c, i) => (
              <li key={c.id} className={`grid h-14 w-14 place-items-center rounded-2xl border-[3px] border-[var(--ink)] p-1.5 shadow-[0_3px_0_var(--ink)] ${i % 2 ? "rotate-2" : "-rotate-2"} ${c.escuro ? "bg-[var(--night-2)]" : "bg-white"}`}>
                <img src={logoCompeticao(c.id)} alt={c.nome} title={c.nome} className="h-full w-full object-contain" />
              </li>
            ))}
            <li className="grid h-14 place-items-center rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--sun)] px-3 text-center text-xs font-extrabold leading-tight text-[var(--ink)] shadow-[0_3px_0_var(--ink)]">
              + 27
              <br />
              estaduais
            </li>
          </ul>
          <p className="mt-5 text-sm font-semibold text-[var(--sky)]">Curtia Brasfoot? Aqui é carreira de técnico no futebol brasileiro, com clubes de verdade, direto no navegador.</p>
        </div>
        <CrestWheel />
      </div>

      <div className="relative border-t-[3px] border-[var(--ink)] bg-[var(--night-2)]">
        <ul className="mx-auto grid max-w-6xl grid-cols-2 divide-[var(--ink)] px-4 sm:px-6 md:grid-cols-4 md:divide-x-[3px]">
          {[
            ["257", "clubes brasileiros de 27 estados"],
            ["34", "campeonatos: séries, copas e estaduais"],
            ["9 mil", "jogadores com nota e potencial"],
            ["0", "downloads necessários"],
          ].map(([n, label]) => (
            <li key={label} className="flex items-center justify-center gap-3 py-4 md:py-5">
              <span className="t-num text-3xl text-[var(--sun)]">{n}</span>
              <span className="max-w-[8rem] text-sm font-bold leading-tight text-white/75">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
