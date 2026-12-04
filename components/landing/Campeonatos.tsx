/* eslint-disable @next/next/no-img-element -- logos já otimizados em WebP */
import { COMPETICOES, logoCompeticao, type CompeticaoVitrine } from "@/lib/competicoes";
import { Section, SectionTitle } from "./Sections";

/** Logo do campeonato num "adesivo" cartoon: cartão com contorno grosso, sombra dura e leve inclinação. */
export function SeloCampeonato({ c, grande = false, i = 0 }: { c: CompeticaoVitrine; grande?: boolean; i?: number }) {
  const giro = ["-rotate-2", "rotate-1", "rotate-2", "-rotate-1"][i % 4];
  return (
    <figure className={`crest-pop group flex flex-col items-center gap-2 text-center`} style={{ animationDelay: `${0.03 * i}s` }}>
      <span
        className={`relative grid aspect-square w-full place-items-center rounded-[22px] border-[3px] border-[var(--ink)] shadow-[0_5px_0_var(--ink)] transition-transform duration-200 group-hover:-translate-y-1 group-hover:rotate-0 ${giro} ${
          c.escuro ? "bg-[var(--night-2)]" : "bg-white"
        } ${grande ? "p-4 sm:p-5" : "p-2.5 sm:p-3"}`}
      >
        <img src={logoCompeticao(c.id)} alt={c.nome} loading="lazy" decoding="async" className="h-full w-full object-contain" />
        {c.uf && (
          <span className="t-heading absolute -right-2 -top-2 rounded-lg border-[3px] border-[var(--ink)] bg-[var(--sun)] px-1.5 text-xs leading-5 text-[var(--ink)] shadow-[0_2px_0_var(--ink)]">{c.uf}</span>
        )}
      </span>
      <figcaption className={`font-extrabold leading-tight ${grande ? "text-sm sm:text-base" : "text-[0.7rem] sm:text-xs"}`}>{grande ? c.nome : c.curto}</figcaption>
    </figure>
  );
}

/** Todos os campeonatos do jogo: Brasileirão, copas e os 27 estaduais. */
export function Campeonatos() {
  const nacionais = COMPETICOES.filter((c) => c.grupo === "nacional");
  const copas = COMPETICOES.filter((c) => c.grupo === "copa");
  const estaduais = COMPETICOES.filter((c) => c.grupo === "estadual");
  return (
    <Section id="campeonatos" tone="band">
      <SectionTitle kicker="Campeonatos" title={<>O calendário <span className="text-[var(--sun)]">inteiro</span> do futebol brasileiro</>}>
        Estadual no começo do ano, Brasileirão com acesso e rebaixamento, Copa do Brasil no mata-mata e, se der certo, Libertadores. Tudo na mesma temporada.
      </SectionTitle>

      <div className="grid gap-8 lg:grid-cols-[4fr_3fr] lg:gap-10">
        <div>
          <p className="t-heading mb-4 text-center text-xl lg:text-left">Brasileirão: da Série D à Série A</p>
          <ul className="mx-auto grid max-w-xs grid-cols-2 gap-x-4 gap-y-5 sm:max-w-none sm:grid-cols-4">
            {nacionais.map((c, i) => (
              <li key={c.id}>
                <SeloCampeonato c={c} grande i={i} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="t-heading mb-4 text-center text-xl lg:text-left">Copas: mata-mata e continente</p>
          <ul className="mx-auto grid max-w-sm grid-cols-3 gap-x-3 gap-y-5 sm:max-w-none sm:gap-x-4">
            {copas.map((c, i) => (
              <li key={c.id}>
                <SeloCampeonato c={c} grande i={i + 1} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="panel mt-12 p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <p className="t-heading text-xl">Os 27 estaduais</p>
          <p className="text-sm font-bold opacity-65">Do Acreano ao Gauchão, com os clubes de cada estado</p>
        </div>
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4 min-[480px]:grid-cols-4 sm:grid-cols-6 lg:grid-cols-9">
          {estaduais.map((c, i) => (
            <li key={c.id}>
              <SeloCampeonato c={c} i={i} />
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

/** Faixa de logos dos campeonatos rolando (marquee), só CSS. */
export function FaixaCampeonatos() {
  const lista = [...COMPETICOES, ...COMPETICOES];
  return (
    <div className="overflow-hidden border-y-[3px] border-[var(--ink)] bg-[var(--sun)] py-3" aria-hidden>
      <div className="crest-marquee flex w-max gap-3">
        {lista.map((c, i) => (
          <span key={`${c.id}-${i}`} className={`grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-[3px] border-[var(--ink)] p-1.5 shadow-[0_3px_0_var(--ink)] ${c.escuro ? "bg-[var(--night-2)]" : "bg-white"}`}>
            <img src={logoCompeticao(c.id)} alt="" loading="lazy" className="h-full w-full object-contain" />
          </span>
        ))}
      </div>
    </div>
  );
}
