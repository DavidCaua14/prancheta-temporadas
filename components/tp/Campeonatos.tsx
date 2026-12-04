"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Clube } from "@/lib/tp/data/pacote";
import { deDia, type Dia } from "@/lib/tp/save/formato";
import type { Confronto, EstadoCompeticao, Jogo, Linha } from "@/lib/tp/temporada/motor";
import { EscudoClube } from "./EscudoClube";
import type { Artilheiro } from "@/lib/tp/estatisticas";

type Regras = {
  tier?: number;
  format?: string;
  promote?: number;
  advance?: number;
  advancePerGroup?: number;
  playoff?: { positions?: [number, number] };
  secondStage?: { promotePerGroup: number };
};

type Zona = { cor: string; nome: string };
const Z = {
  titulo: { cor: "var(--sun)", nome: "Campeão" },
  acesso: { cor: "var(--grass)", nome: "Acesso" },
  playoff: { cor: "var(--sky)", nome: "Playoff de acesso" },
  avanca: { cor: "var(--sky)", nome: "Classifica para a próxima fase" },
  rebaixa: { cor: "var(--red)", nome: "Rebaixamento" },
} satisfies Record<string, Zona>;

const dataCurta = (d: Dia) => deDia(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }).replace(".", "");
const semGrupo = (fase: string) => fase.replace(/Grupo [A-Z]\d* · /g, "").replace(/^Primeira fase · (?=Rodada)/, "");
const ORDEM_CAT: Record<string, number> = { nacional: 0, estadual: 1, copa: 2, continental: 3 };
const categoria = (e: EstadoCompeticao) => e.comp.categoria ?? (e.comp.tier ? "nacional" : "copa");
type FaseInfo = { nome: string; tipo: string };
const fasesDe = (e: EstadoCompeticao) => ((e.comp as unknown as { fases?: FaseInfo[] }).fases ?? []) as FaseInfo[];

/** Nome para mostrar, com o ano da temporada. */
export function nomeDaCompeticao(e: EstadoCompeticao, temporada: number) {
  if (categoria(e) === "nacional") return `Brasileirão ${e.comp.name} ${temporada}`;
  return `${(e.comp.nomeCompleto ?? e.comp.name).replace(/ \d{4}$/, "")} ${temporada}`;
}

/** Tabelas que dá para ver: na Série C, a primeira fase continua visível depois que os grupos começam. */
function tabelasDe(e: EstadoCompeticao) {
  if (e.comp.format === "round-robin+groups" && e.classificacao.length && e.tabelas[0]?.nome !== "Primeira fase") return [{ nome: "Primeira fase", linhas: e.classificacao }, ...e.tabelas];
  return e.tabelas;
}

/** Faixas coloridas da tabela, conforme o regulamento da competição. */
function zonas(e: EstadoCompeticao, nomeTabela: string, total: number): { zona: (pos: number) => Zona | null; legenda: Zona[] } {
  const r = e.comp as unknown as Regras;
  const faixas: [number, number, Zona][] = [];
  if (r.format === "fases") {
    const n = e.classificam?.[nomeTabela];
    if (n) faixas.push([1, n, Z.avanca]);
  } else if (r.format === "round-robin") {
    if (r.tier === 1) faixas.push([1, 1, Z.titulo]);
    if (r.promote) faixas.push([1, r.promote, Z.acesso]);
    if (r.playoff?.positions) faixas.push([r.playoff.positions[0], r.playoff.positions[1], Z.playoff]);
    if (e.rebaixa) faixas.push([total - e.rebaixa + 1, total, Z.rebaixa]);
  } else if (r.format === "round-robin+groups") {
    if (nomeTabela === "Primeira fase") {
      if (r.advance) faixas.push([1, r.advance, Z.avanca]);
      if (e.rebaixa) faixas.push([total - e.rebaixa + 1, total, Z.rebaixa]);
    } else if (r.secondStage) faixas.push([1, r.secondStage.promotePerGroup, Z.acesso]);
  } else if (r.format === "groups+knockout" && r.advancePerGroup) faixas.push([1, r.advancePerGroup, Z.avanca]);
  const zona = (pos: number) => faixas.find(([a, b]) => pos >= a && pos <= b)?.[2] ?? null;
  const legenda = [...new Set(faixas.map((f) => f[2]))];
  return { zona, legenda };
}

/** Como o mata-mata começa (antes de existir chaveamento). */
function explicaMata(e: EstadoCompeticao): string | null {
  const r = e.comp as unknown as Regras;
  if (r.format === "fases") {
    const f = fasesDe(e);
    const k = f.findIndex((x) => x.tipo === "mata");
    if (k < 0) return null;
    return k === 0 ? "O chaveamento aparece aqui assim que a competição começar." : `O mata-mata começa depois da ${f[k - 1].nome.toLowerCase()}: ${f.slice(k).map((x) => x.nome.toLowerCase()).join(", ")}.`;
  }
  if (r.format === "groups+knockout") return `Os ${r.advancePerGroup ?? 4} primeiros de cada grupo avançam para o mata-mata, em jogos de ida e volta.`;
  if (r.format === "round-robin+groups") return `Os ${r.advance ?? 8} primeiros vão para dois quadrangulares. Os ${r.secondStage?.promotePerGroup ?? 2} melhores de cada um sobem, e os líderes fazem a final.`;
  if (r.playoff?.positions) return `Do ${r.playoff.positions[0]}º ao ${r.playoff.positions[1]}º lugar disputam o playoff de acesso no fim da temporada.`;
  return null;
}

function participa(e: EstadoCompeticao, clube: number) {
  return e.participantes?.includes(clube) || e.jogos.some((g) => g.casa === clube || g.fora === clube) || e.tabelas.some((t) => t.linhas.some((l) => l.clube === clube));
}

/** Onde a competição está: rodada/fase atual, ou campeão. */
function situacao(e: EstadoCompeticao, clubes: Map<number, Clube>): string {
  if (e.fim) return `Encerrado · Campeão: ${clubes.get(e.campeao ?? -1)?.nome ?? "—"}`;
  const prox = e.jogos.find((g) => !e.placares[g.i]);
  if (!prox) return "Aguardando a próxima fase";
  const jogou = e.jogos.some((g) => e.placares[g.i]);
  return `${jogou ? "Em andamento" : `Começa ${dataCurta(prox.data)}`} · ${semGrupo(prox.fase)}`;
}

/** Situação do seu clube: posição, fase em que está, eliminado ou campeão. */
function suaPosicao(e: EstadoCompeticao, clube: number): string | null {
  if (e.campeao === clube) return "Campeão!";
  const meus = e.confrontos.filter((x) => x.a === clube || x.b === clube);
  const ult = meus[meus.length - 1];
  if (ult?.vencedor && ult.vencedor !== clube) return `Eliminado na ${ult.fase.toLowerCase()}`;
  if (ult) return `Na ${ult.fase.toLowerCase()}`;
  for (const t of tabelasDe(e).slice().reverse()) {
    const k = t.linhas.findIndex((l) => l.clube === clube);
    if (k >= 0) return `${k + 1}º ${/Grupo|Pote/.test(t.nome) ? `no ${t.nome.replace(/^.* · (Grupo|Pote)/, "$1")}` : t.nome === e.comp.name ? "lugar" : `na ${t.nome.toLowerCase()}`}`;
  }
  const ent = e.comp.entradas;
  if (ent) {
    const k = Object.keys(ent).find((x) => (e.participantes ?? []).includes(clube) && ent[x].includes(clube));
    const f = k !== undefined ? fasesDe(e)[+k] : undefined;
    if (f) return `Estreia na ${f.nome.toLowerCase()}`;
  }
  return null;
}

/** Lista de campeonatos + detalhes do escolhido (classificação, jogos, mata-mata). */
export function Campeonatos({ es, clube, clubes, temporada, artilharia, nomeJogador, onJogador }: { es: EstadoCompeticao[]; clube: number; clubes: Map<number, Clube>; temporada: number; artilharia?: (e: EstadoCompeticao) => Artilheiro[]; nomeJogador?: (id: number) => string; onJogador?: (id: number) => void }) {
  const ordenar = (a: EstadoCompeticao, b: EstadoCompeticao) => ORDEM_CAT[categoria(a)] - ORDEM_CAT[categoria(b)] || (a.comp.tier ?? 9) - (b.comp.tier ?? 9) || a.comp.name.localeCompare(b.comp.name);
  const meus = es.filter((e) => participa(e, clube)).sort(ordenar);
  const outros = es.filter((e) => !participa(e, clube)).sort(ordenar);
  const outrosNac = outros.filter((e) => categoria(e) === "nacional");
  const outrasCopas = outros.filter((e) => categoria(e) === "copa" || categoria(e) === "continental");
  const outrosEst = outros.filter((e) => categoria(e) === "estadual").sort((a, b) => (a.comp.uf ?? "").localeCompare(b.comp.uf ?? ""));
  const [sel, setSel] = useState<string | null>(null);
  const ativo = es.find((e) => e.comp.id === sel) ?? meus[0] ?? es[0];
  const abrir = (id: string) => {
    setSel(id);
    window.scrollTo({ top: 0 });
  };

  const cartao = (e: EstadoCompeticao) => {
    const pos = participa(e, clube) ? suaPosicao(e, clube) : null;
    const on = e.comp.id === ativo?.comp.id;
    return (
      <button
        key={e.comp.id}
        type="button"
        onClick={() => abrir(e.comp.id)}
        aria-current={on ? "true" : undefined}
        className={`flex w-full items-center gap-3 rounded-2xl border-[3px] border-[var(--ink)] p-3 text-left text-[var(--ink)] shadow-[0_4px_0_var(--ink)] transition-transform active:translate-y-0.5 ${on ? "bg-[var(--sun)] lg:bg-[var(--sun)]" : "bg-[var(--paper)]"}`}
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-[3px] border-[var(--ink)] bg-[var(--night-2)] text-[var(--sun)]">
          {e.comp.tier && categoria(e) === "nacional" ? (
            <span className="t-display text-xl leading-none">{"ABCD"[e.comp.tier - 1] ?? e.comp.tier}</span>
          ) : categoria(e) === "estadual" ? (
            <span className="t-display text-base leading-none">{e.comp.uf}</span>
          ) : (
            <Icon name="trophy" className="h-6 w-6" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.6rem] font-extrabold uppercase tracking-[0.14em] opacity-60">
            {{ nacional: "Brasileirão", estadual: "Estadual", copa: "Copa nacional", continental: "Conmebol" }[categoria(e)]} {temporada}
          </span>
          <span className="t-heading block truncate text-lg leading-tight">{e.comp.name}</span>
          <span className="block truncate text-xs font-bold opacity-70">{situacao(e, clubes)}</span>
          {pos && <span className="mt-0.5 block truncate text-xs font-extrabold text-[var(--grass-2)]">Você: {pos}</span>}
        </span>
        <Icon name="chevron-right" className="h-5 w-5 shrink-0 opacity-60" />
      </button>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-6">
      {/* lista: no celular some quando um campeonato está aberto */}
      <aside className={`flex min-w-0 flex-col gap-3 ${sel ? "hidden lg:flex" : ""}`}>
        <h2 className="t-heading text-sm uppercase tracking-[0.14em] text-white/70">Participando</h2>
        {meus.map(cartao)}
        {outrasCopas.length > 0 && <h2 className="t-heading mt-2 text-sm uppercase tracking-[0.14em] text-white/70">Copas</h2>}
        {outrasCopas.map(cartao)}
        {outrosNac.length > 0 && <h2 className="t-heading mt-2 text-sm uppercase tracking-[0.14em] text-white/70">Brasileirão</h2>}
        {outrosNac.map(cartao)}
        {outrosEst.length > 0 && <h2 className="t-heading mt-2 text-sm uppercase tracking-[0.14em] text-white/70">Estaduais</h2>}
        <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3 lg:grid-cols-2">
          {outrosEst.map((e) => (
            <button
              key={e.comp.id}
              type="button"
              onClick={() => abrir(e.comp.id)}
              aria-current={e.comp.id === ativo?.comp.id ? "true" : undefined}
              className={`flex min-w-0 items-center gap-2 rounded-xl border-[3px] border-[var(--ink)] px-2 py-1.5 text-left text-[var(--ink)] shadow-[0_3px_0_var(--ink)] ${e.comp.id === ativo?.comp.id ? "bg-[var(--sun)]" : "bg-[var(--paper)]"}`}
            >
              <span className="t-heading grid h-7 w-8 shrink-0 place-items-center rounded-md bg-[var(--night-2)] text-xs text-[var(--sun)]">{e.comp.uf}</span>
              <span className="min-w-0 truncate text-xs font-extrabold">{e.comp.name}</span>
            </button>
          ))}
        </div>
      </aside>

      {ativo && (
        <div className={`min-w-0 ${sel ? "" : "hidden lg:block"}`}>
          <button type="button" onClick={() => setSel(null)} className="mb-3 flex items-center gap-1 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--paper)] px-3 py-1.5 text-sm font-extrabold text-[var(--ink)] shadow-[0_3px_0_var(--ink)] lg:hidden">
            <Icon name="back" className="h-4 w-4" />
            Campeonatos
          </button>
          <Detalhe key={ativo.comp.id} e={ativo} clube={clube} clubes={clubes} temporada={temporada} artilharia={artilharia} nomeJogador={nomeJogador} onJogador={onJogador} />
        </div>
      )}
    </div>
  );
}

type Aba = "tabela" | "jogos" | "mata" | "artilharia";

function Detalhe({ e, clube, clubes, temporada, artilharia, nomeJogador, onJogador }: { e: EstadoCompeticao; clube: number; clubes: Map<number, Clube>; temporada: number; artilharia?: (e: EstadoCompeticao) => Artilheiro[]; nomeJogador?: (id: number) => string; onJogador?: (id: number) => void }) {
  const tabs = tabelasDe(e);
  const meuGrupo = tabs.slice().reverse().find((t) => t.linhas.some((l) => l.clube === clube))?.nome;
  const [grupo, setGrupo] = useState<string>(meuGrupo ?? tabs[0]?.nome ?? "");
  const temMata = e.confrontos.length > 0 || explicaMata(e) !== null;
  const [aba, setAba] = useState<Aba>(tabs.length ? "tabela" : temMata ? "mata" : "jogos");
  const tab = tabs.find((t) => t.nome === grupo) ?? tabs[0];

  // últimos 5 resultados de cada clube na competição
  const forma = useMemo(() => {
    const m = new Map<number, ("V" | "E" | "D")[]>();
    for (const g of [...e.jogos].sort((a, b) => a.data - b.data)) {
      const p = e.placares[g.i];
      if (!p) continue;
      for (const [id, a, b] of [
        [g.casa, p[0], p[1]],
        [g.fora, p[1], p[0]],
      ] as const) {
        const l = m.get(id) ?? [];
        l.push(a > b ? "V" : a < b ? "D" : "E");
        m.set(id, l);
      }
    }
    return m;
  }, [e]);

  return (
    <section className="overflow-hidden rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_5px_0_var(--ink)]">
      <div className="flex items-center gap-3 border-b-[3px] border-[var(--ink)] bg-[var(--night-2)] px-4 py-3 text-white sm:px-5">
        <Icon name="trophy" className="h-7 w-7 shrink-0 text-[var(--sun)]" />
        <div className="min-w-0 flex-1">
          <h2 className="t-heading truncate text-lg sm:text-xl">{nomeDaCompeticao(e, temporada)}</h2>
          <p className="truncate text-xs font-bold text-white/65">{situacao(e, clubes)}</p>
        </div>
      </div>

      {/* sub-abas */}
      <div role="tablist" className="flex gap-1.5 border-b-[3px] border-[var(--ink)] p-2.5 sm:px-4">
        {(
          [
            ...(tabs.length ? [["tabela", "Classificação"]] : []),
            ["jogos", "Jogos"],
            ...(temMata ? [["mata", "Mata-mata"]] : []),
            ...(artilharia && nomeJogador ? [["artilharia", "Artilharia"]] : []),
          ] as [Aba, string][]
        ).map(([id, nome]) => (
          <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)} className={`flex-1 rounded-xl border-[3px] border-[var(--ink)] px-2 py-1.5 text-sm font-extrabold sm:flex-none sm:px-4 ${aba === id ? "bg-[var(--sun)]" : "bg-white hover:bg-[var(--cream)]"}`}>
            {nome}
          </button>
        ))}
      </div>

      {/* filtro de grupo/fase */}
      {aba !== "mata" && aba !== "artilharia" && tabs.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto border-b-[3px] border-[var(--cream)] px-2.5 py-2 sm:px-4" aria-label="Grupo">
          {tabs.map((t) => (
            <button
              key={t.nome}
              type="button"
              onClick={() => setGrupo(t.nome)}
              aria-pressed={grupo === t.nome}
              className={`relative shrink-0 rounded-lg border-2 border-[var(--ink)] px-2.5 py-0.5 text-xs font-extrabold ${grupo === t.nome ? "bg-[var(--ink)] text-[var(--sun)]" : "bg-white hover:bg-[var(--cream)]"}`}
            >
              {rotuloTabela(t.nome, tabs.length)}
              {t.nome === meuGrupo && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--ink)] bg-[var(--grass)]" title="Seu grupo" />}
            </button>
          ))}
        </div>
      )}

      {aba === "tabela" && tab && <Classificacao e={e} nome={tab.nome} linhas={tab.linhas} clube={clube} clubes={clubes} forma={forma} />}
      {aba === "jogos" && <Jogos e={e} grupo={tabs.length > 1 ? (tab ?? null) : null} clube={clube} clubes={clubes} />}
      {aba === "mata" && <MataMata e={e} clube={clube} clubes={clubes} />}
      {aba === "artilharia" && artilharia && nomeJogador && <Artilharia lista={artilharia(e)} clube={clube} clubes={clubes} nome={nomeJogador} onJogador={onJogador} />}
    </section>
  );
}

/** Artilharia: os 20 primeiros (empatados dividem a posição). */
function Artilharia({ lista, clube, clubes, nome, onJogador }: { lista: Artilheiro[]; clube: number; clubes: Map<number, Clube>; nome: (id: number) => string; onJogador?: (id: number) => void }) {
  if (!lista.length) return <p className="p-5 text-center text-sm font-bold opacity-60">Ninguém marcou ainda. A bola vai rolar!</p>;
  const top = lista.slice(0, 20);
  // posição: empatados com o de cima dividem a posição
  const posicoes = top.map((a) => top.findIndex((b) => b.g === a.g) + 1);
  return (
    <ol className="divide-y-2 divide-[var(--cream)]">
      {top.map((a, k) => {
        const pos = posicoes[k];
        const c = clubes.get(a.clube);
        const meu = a.clube === clube;
        const corpo = (
          <>
            <span className={`t-heading w-7 shrink-0 text-center text-sm ${pos === 1 ? "text-[var(--orange)]" : "opacity-60"}`}>{pos}º</span>
            {c ? <EscudoClube clube={c} className="h-7 w-7 shrink-0" /> : <span className="h-7 w-7 shrink-0" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold">{nome(a.id)}</span>
              <span className="block truncate text-xs font-bold opacity-60">{c?.nome ?? "—"}</span>
            </span>
            <span className="t-heading shrink-0 rounded-md bg-[var(--ink)] px-2 text-sm text-[var(--sun)]">
              {a.g} <span className="text-[0.65rem]">gol{a.g > 1 ? "s" : ""}</span>
            </span>
          </>
        );
        return (
          <li key={a.id} className={meu ? "bg-[var(--sun)]/25" : ""}>
            {meu && onJogador ? (
              <button type="button" onClick={() => onJogador(a.id)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--cream)] sm:px-5">
                {corpo}
              </button>
            ) : (
              <span className="flex items-center gap-2.5 px-3 py-2 sm:px-5">{corpo}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Classificacao({ e, nome, linhas, clube, clubes, forma }: { e: EstadoCompeticao; nome: string; linhas: Linha[]; clube: number; clubes: Map<number, Clube>; forma: Map<number, ("V" | "E" | "D")[]> }) {
  const { zona, legenda } = zonas(e, nome, linhas.length);
  return (
    <div>
      <p className="px-4 pt-3 text-xs font-extrabold uppercase tracking-[0.12em] opacity-60 sm:px-5">{nome}</p>
      <div className="px-1.5 pb-2 sm:px-3">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[0.65rem] font-extrabold uppercase opacity-60">
              <th className="w-8 py-1.5 text-right">#</th>
              <th className="py-1.5 pl-2 text-left">Clube</th>
              <th className="w-8 py-1.5">P</th>
              <th className="w-7 py-1.5">J</th>
              <th className="w-7 py-1.5">V</th>
              <th className="hidden w-7 py-1.5 sm:table-cell">E</th>
              <th className="hidden w-7 py-1.5 sm:table-cell">D</th>
              <th className="hidden w-8 py-1.5 md:table-cell">GP</th>
              <th className="hidden w-8 py-1.5 md:table-cell">GC</th>
              <th className="w-8 py-1.5">SG</th>
              <th className="hidden w-[92px] py-1.5 pr-1 md:table-cell">Últimos</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, k) => {
              const c = clubes.get(l.clube);
              const z = zona(k + 1);
              const eu = l.clube === clube;
              return (
                <tr key={l.clube} className={`border-t-2 border-[var(--cream)] ${eu ? "bg-[var(--sun)]/60 font-extrabold" : ""}`}>
                  <td className="py-1.5 text-right">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-4 w-1 rounded-full" style={{ background: z?.cor ?? "transparent" }} />
                      <span className="w-5 text-right font-bold opacity-75">{k + 1}</span>
                    </span>
                  </td>
                  <td className="max-w-0 py-1.5 pl-2">
                    <span className="flex items-center gap-1.5">
                      {c && <EscudoClube clube={c} className="h-6 w-6 shrink-0" />}
                      <span className="truncate font-bold">{c?.nome ?? "?"}</span>
                    </span>
                  </td>
                  <td className="py-1.5 text-center font-extrabold">{l.pts}</td>
                  <td className="py-1.5 text-center">{l.j}</td>
                  <td className="py-1.5 text-center">{l.v}</td>
                  <td className="hidden py-1.5 text-center sm:table-cell">{l.e}</td>
                  <td className="hidden py-1.5 text-center sm:table-cell">{l.d}</td>
                  <td className="hidden py-1.5 text-center md:table-cell">{l.gp}</td>
                  <td className="hidden py-1.5 text-center md:table-cell">{l.gc}</td>
                  <td className="py-1.5 text-center">{l.gp - l.gc}</td>
                  <td className="hidden py-1.5 pr-1 md:table-cell">
                    <span className="flex justify-center gap-0.5">
                      {(forma.get(l.clube) ?? []).slice(-5).map((r, i) => (
                        <span key={i} className={`grid h-4 w-4 place-items-center rounded-full text-[0.5rem] font-extrabold text-white ${r === "V" ? "bg-[var(--grass-2)]" : r === "D" ? "bg-[var(--red)]" : "bg-[#9a93b8]"}`}>
                          {r}
                        </span>
                      ))}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {legenda.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t-[3px] border-[var(--cream)] px-4 py-2.5 text-xs font-bold sm:px-5">
          {legenda.map((z) => (
            <li key={z.nome} className="flex items-center gap-1.5">
              <span className="h-3 w-1.5 rounded-full" style={{ background: z.cor }} />
              {z.nome}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Rótulo curto do botão de grupo ("A", "Geral", "Segunda fase · A"). */
function rotuloTabela(nome: string, total: number) {
  const curto = nome.replace(/(Grupo|Pote) /g, "");
  return total > 20 ? curto.replace(/^.* · /, "") : curto;
}

function Jogos({ e, grupo, clube, clubes }: { e: EstadoCompeticao; grupo: { nome: string; linhas: Linha[] } | null; clube: number; clubes: Map<number, Clube> }) {
  const rodadas = useMemo(() => [...new Set(e.jogos.map((g) => g.rodada))].sort((a, b) => a - b), [e]);
  const inicial = useMemo(() => {
    const meu = e.jogos.filter((g) => !e.placares[g.i] && (g.casa === clube || g.fora === clube)).sort((a, b) => a.data - b.data)[0];
    const qualquer = e.jogos.find((g) => !e.placares[g.i]);
    return rodadas.indexOf((meu ?? qualquer)?.rodada ?? rodadas[rodadas.length - 1]);
  }, [e, clube, rodadas]);
  const [k, setK] = useState(Math.max(0, inicial));
  const r = rodadas[k];
  const daRodada = e.jogos.filter((g) => g.rodada === r);
  // rodada de pontos: mostra só os jogos dos clubes do grupo escolhido
  const times = grupo ? new Set(grupo.linhas.map((l) => l.clube)) : null;
  const deGrupo = !!times && daRodada.every((g) => !g.chave) && daRodada.some((g) => times.has(g.casa));
  const lista = (deGrupo ? daRodada.filter((g) => times!.has(g.casa) || times!.has(g.fora)) : daRodada).sort((a, b) => Number(b.casa === clube || b.fora === clube) - Number(a.casa === clube || a.fora === clube));
  const titulo = daRodada[0] ? semGrupo(daRodada[0].fase) : "";

  if (!rodadas.length) return <p className="p-6 text-center text-sm font-bold opacity-70">Ainda não há jogos marcados.</p>;
  return (
    <div>
      <div className="flex items-center gap-2 px-3 py-3 sm:px-5">
        <button type="button" aria-label="Rodada anterior" disabled={k === 0} onClick={() => setK(k - 1)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border-[3px] border-[var(--ink)] bg-white disabled:opacity-30">
          <Icon name="chevron-left" className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="t-heading truncate">{titulo}</p>
          <p className="text-xs font-bold opacity-60">
            {daRodada[0] && dataCurta(daRodada[0].data)}
            {grupo && deGrupo && !/Geral|fase$/.test(grupo.nome) ? ` · ${grupo.nome.replace(/^.* · /, "")}` : ""}
          </p>
        </div>
        <button type="button" aria-label="Próxima rodada" disabled={k === rodadas.length - 1} onClick={() => setK(k + 1)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border-[3px] border-[var(--ink)] bg-white disabled:opacity-30">
          <Icon name="chevron-right" className="h-5 w-5" />
        </button>
      </div>
      <ul className="grid gap-2 px-3 pb-4 sm:px-5">
        {lista.map((g) => (
          <PartidaLinha key={g.i} g={g} e={e} clube={clube} clubes={clubes} />
        ))}
      </ul>
    </div>
  );
}

function PartidaLinha({ g, e, clube, clubes }: { g: Jogo; e: EstadoCompeticao; clube: number; clubes: Map<number, Clube> }) {
  const p = e.placares[g.i];
  const eu = g.casa === clube || g.fora === clube;
  const lado = (id: number, dir: "casa" | "fora") => {
    const c = clubes.get(id);
    const venceu = p && (dir === "casa" ? p[0] > p[1] : p[1] > p[0]);
    return (
      <span className={`flex min-w-0 flex-1 items-center gap-2 ${dir === "casa" ? "flex-row-reverse text-right" : ""}`}>
        {c && <EscudoClube clube={c} className="h-7 w-7 shrink-0" />}
        <span className={`truncate text-sm ${venceu ? "font-extrabold" : "font-bold"} ${id === clube ? "underline decoration-[var(--sun)] decoration-4 underline-offset-2" : ""}`}>{c?.nome ?? "?"}</span>
      </span>
    );
  };
  return (
    <li className={`flex items-center gap-2 rounded-xl border-2 px-2.5 py-2 ${eu ? "border-[var(--ink)] bg-[var(--sun)]/50" : "border-[var(--cream)] bg-white"}`}>
      {lado(g.casa, "casa")}
      <span className={`t-num shrink-0 rounded-lg px-2 py-0.5 text-sm ${p ? "bg-[var(--ink)] text-white" : "bg-[var(--cream)] opacity-70"}`}>{p ? `${p[0]} × ${p[1]}` : "×"}</span>
      {lado(g.fora, "fora")}
    </li>
  );
}

function MataMata({ e, clube, clubes }: { e: EstadoCompeticao; clube: number; clubes: Map<number, Clube> }) {
  const fases: [string, Confronto[]][] = [];
  for (const cf of e.confrontos) {
    const f = fases.find(([n]) => n === cf.fase);
    if (f) f[1].push(cf);
    else fases.push([cf.fase, [cf]]);
  }
  if (!fases.length) return <p className="p-6 text-center text-sm font-bold opacity-75">{explicaMata(e) ?? "Esta competição não tem mata-mata."}</p>;
  return (
    <div className="grid gap-4 p-3 sm:p-5">
      {fases.map(([nome, cfs]) => (
        <div key={nome}>
          <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">{nome}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {cfs
              .slice()
              .sort((a, b) => Number(b.a === clube || b.b === clube) - Number(a.a === clube || a.b === clube))
              .map((cf) => {
                const eu = cf.a === clube || cf.b === clube;
                const unico = (fasesDe(e).find((x) => x.nome === cf.fase) as { jogos?: number } | undefined)?.jogos === 1;
                const gols = (lado: 0 | 1) => (cf.ida?.[lado] ?? 0) + (cf.volta?.[lado] ?? 0);
                return (
                  <li key={cf.chave} className={`rounded-xl border-2 p-2 ${eu ? "border-[var(--ink)] bg-[var(--sun)]/50" : "border-[var(--cream)] bg-white"}`}>
                    {([cf.a, cf.b] as const).map((id, lado) => {
                      const c = clubes.get(id);
                      const passou = cf.vencedor === id;
                      return (
                        <div key={id} className={`flex items-center gap-2 py-0.5 ${cf.vencedor && !passou ? "opacity-50" : ""}`}>
                          {c && <EscudoClube clube={c} className="h-6 w-6 shrink-0" />}
                          <span className={`min-w-0 flex-1 truncate text-sm ${passou ? "font-extrabold" : "font-bold"}`}>{c?.nome ?? "?"}</span>
                          {passou && <Icon name="check" className="h-4 w-4 shrink-0 text-[var(--grass-2)]" />}
                          {!unico && <span className="t-num w-6 shrink-0 text-center text-xs opacity-60">{cf.ida ? cf.ida[lado] : "–"}</span>}
                          {!unico && <span className="t-num w-6 shrink-0 text-center text-xs opacity-60">{cf.volta ? cf.volta[lado] : "–"}</span>}
                          <span className="t-num w-7 shrink-0 rounded bg-[var(--ink)] text-center text-xs text-white">{cf.ida ? gols(lado as 0 | 1) : "–"}</span>
                        </div>
                      );
                    })}
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
      <p className="text-xs font-semibold opacity-60">Ida e volta: placar da ida, da volta e o total. Empate no total (ou no jogo único) vai para os pênaltis.</p>
    </div>
  );
}
