import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Faq, FinalCta, SiteFooter } from "@/components/landing/Closing";
import { SiteHeader } from "@/components/landing/Header";
import { Hero } from "@/components/landing/Hero";
import { Campeonatos, FaixaCampeonatos } from "@/components/landing/Campeonatos";
import type { ClubeVitrine } from "@/components/landing/LeagueExplorer";
import { Career, Clubs, Offers, Online, Perks, Tactics } from "@/components/landing/Sections";
import { PACOTE_ATUAL } from "@/lib/tp/data/pacote";

const SERIES = [
  ["br-a", "Série A"],
  ["br-b", "Série B"],
  ["br-c", "Série C"],
  ["br-d", "Série D"],
] as const;

/** Clubes de cada série no pacote de dados atual (lido no build; a página é estática). */
function seriesDoPacote() {
  const br = JSON.parse(readFileSync(join(process.cwd(), "public", "tp", "data", `${PACOTE_ATUAL.id}@${PACOTE_ATUAL.versao}`, "br.json"), "utf8")) as { clubs: unknown[][] };
  const clubes = br.clubs.map((c) => ({ id: c[0], nome: c[1], sigla: c[2], competicao: c[3], cor1: c[4], cor2: c[5], reputacao: c[7], uf: c[8], escudo: c[11] }) as ClubeVitrine & { competicao: string; reputacao: number });
  return SERIES.map(([id, nome]) => ({
    id,
    nome,
    clubes: clubes
      .filter((c) => c.competicao === id)
      .sort((a, b) => b.reputacao - a.reputacao || a.nome.localeCompare(b.nome))
      .map(({ id, nome, sigla, cor1, cor2, uf, escudo }) => ({ id, nome, sigla, cor1, cor2, uf, escudo })),
  }));
}

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 overflow-x-clip">
        <Hero />
        <FaixaCampeonatos />
        <Perks />
        <Campeonatos />
        <Clubs series={seriesDoPacote()} />
        <Career />
        <Offers />
        <Tactics />
        <Online />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
