import { carregarClubes, carregarIndice, carregarJogadores, type Clube, type Competicao, type Jogador } from "@/lib/tp/data/pacote";
import type { Save } from "@/lib/tp/save/formato";
import { forcaDoTime, type Contexto, type Mundo } from "./motor";

/** Tudo que a tela precisa para mostrar e avançar a temporada de uma carreira. */
export type Liga = {
  mundo: Mundo;
  clubes: Map<number, Clube>;
  comps: Map<string, Competicao>;
  elencos: Map<number, Jogador[]>;
};

export async function montarLiga(save: Save): Promise<Liga> {
  const [indice, lista, jogadores] = await Promise.all([carregarIndice(save.pacote), carregarClubes("br", save.pacote), carregarJogadores("br", save.pacote)]);
  const elencos = new Map<number, Jogador[]>();
  for (const j of jogadores) {
    const l = elencos.get(j.clube) ?? [];
    l.push(j);
    elencos.set(j.clube, l);
  }
  const forca = new Map([...elencos].map(([c, l]) => [c, forcaDoTime(l)]));
  const ctx = new Map<string, Contexto>();
  for (const c of indice.competitions) {
    ctx.set(c.id, { temporada: save.temporada, semente: save.semente, clubes: lista.filter((x) => x.competicao === c.id).map((x) => x.id), grupos: c.groupsList, forca });
  }
  return {
    mundo: { comps: indice.competitions, ctx, resultados: save.resultados },
    clubes: new Map(lista.map((c) => [c.id, c])),
    comps: new Map(indice.competitions.map((c) => [c.id, c])),
    elencos,
  };
}
