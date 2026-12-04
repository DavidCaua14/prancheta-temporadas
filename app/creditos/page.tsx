import type { Metadata } from "next";
import { Shell } from "@/components/game/Shell";

export const metadata: Metadata = { title: "Créditos — Prancheta Temporadas", description: "Fontes dos dados, licenças e créditos do Prancheta Temporadas." };

const FONTES: { titulo: string; texto: string; licenca: string; link?: string }[] = [
  {
    titulo: "Wikipédia",
    texto: "Clubes, cidades, estádios, cores, formatos e participantes das Séries A–D, dos 27 estaduais, da Copa do Brasil, da Libertadores e da Sul-Americana de 2026; elencos (seção “Current squad”).",
    licenca: "CC BY-SA 4.0",
    link: "https://creativecommons.org/licenses/by-sa/4.0/deed.pt_BR",
  },
  { titulo: "Wikidata", texto: "Nascimento, nacionalidade e posição dos jogadores; ligação entre os artigos dos clubes.", licenca: "CC0 (domínio público)", link: "https://creativecommons.org/publicdomain/zero/1.0/deed.pt_BR" },
  { titulo: "CBF — súmulas públicas", texto: "Elencos dos clubes de estaduais e da Série D montados com quem atuou nos jogos de 2026 publicados em cbf.com.br.", licenca: "Informação pública" },
];

export default function Creditos() {
  return (
    <Shell voltar={{ href: "/", titulo: "Créditos", rotulo: "Início" }}>
      <div className="mx-auto w-full max-w-3xl">
        <section className="rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[0_6px_0_var(--ink)] sm:p-6">
          <h1 className="t-display text-2xl">Créditos e fontes</h1>
          <p className="mt-2 text-sm font-semibold opacity-75">
            O Prancheta Temporadas usa dados reais do futebol. Notas e atributos dos jogadores são estimativas do jogo, não dados oficiais.
          </p>
          <h2 className="t-heading mt-5 text-lg">Dados</h2>
          <ul className="mt-2 grid gap-3">
            {FONTES.map((f) => (
              <li key={f.titulo} className="rounded-xl bg-[var(--cream)] px-4 py-3">
                <p className="font-extrabold">
                  {f.titulo} <span className="text-xs font-bold opacity-60">· {f.link ? <a href={f.link} className="underline">{f.licenca}</a> : f.licenca}</span>
                </p>
                <p className="text-sm">{f.texto}</p>
              </li>
            ))}
          </ul>
          <h2 className="t-heading mt-5 text-lg">Clubes</h2>
          <p className="mt-1 text-sm">Nomes e escudos dos clubes pertencem aos respectivos clubes. O jogo não tem vínculo com clubes, federações, a CBF ou a Conmebol.</p>
          <h2 className="t-heading mt-5 text-lg">Campeonatos</h2>
          <p className="mt-1 text-sm">Os logos dos campeonatos pertencem à CBF, à Conmebol e às federações estaduais; as imagens vieram da Wikipédia e do Wikimedia Commons. Mato-Grossense e Rondoniense usam um emblema desenhado para o jogo.</p>
          <h2 className="t-heading mt-5 text-lg">Jogo</h2>
          <ul className="mt-1 list-disc pl-5 text-sm">
            <li>Motor da partida, cartas e identidade visual: Prancheta Online.</li>
            <li>Fontes tipográficas: Bungee e Baloo 2 (Google Fonts, licença SIL Open Font License).</li>
          </ul>
        </section>
      </div>
    </Shell>
  );
}
