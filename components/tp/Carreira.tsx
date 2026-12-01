"use client";
/* eslint-disable @next/next/no-img-element -- arte já otimizada em WebP */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MascotTipInline, MascotTipSide } from "@/components/game/MascotTip";
import { AvatarSvg } from "@/components/tecnico/AvatarSvg";
import { Icon } from "@/components/ui/Icon";
import { ONLINE_URL } from "@/lib/clubs";
import { supabase } from "@/lib/supabase/cliente";
import { sair } from "@/lib/supabase/conta";
import { PartidaEmAndamento, avancar, carregar, decidir, enviarAgora, prepararPartida, registrarPartida, resolverConflito, virar, type Carregada, type EstadoNuvem } from "@/lib/tp/carreira";
import type { Change } from "@/lib/tp/sim/engine";
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { NOME_POSICAO, POSICOES, idadeEm } from "@/lib/tp/data/rate";
import { ATRIBUTOS_TECNICO, cargoAtual, deDia } from "@/lib/tp/save/formato";
import { ESTILOS, pais, seloReputacao } from "@/lib/tp/tecnico";
import { estados, proximoJogo, temporadaAcabou } from "@/lib/tp/temporada/motor";
import { jogar, proximaPartida } from "@/lib/tp/sim/partida";
import { ACAO, LIMITE_ELENCO } from "@/lib/tp/temporada/elencos";
import { janelaAberta } from "@/lib/tp/mercado";
import { aVendaNoAno, propostasRecebidas } from "@/lib/tp/vendas";
import { montarLiga, type Liga } from "@/lib/tp/temporada/mundo";
import { balanco, objetivo } from "@/lib/tp/temporada/virada";
import { Virada } from "./Virada";
import { EscudoClube } from "./EscudoClube";
import { Temporada } from "./Temporada";

const NUVEM: Record<EstadoNuvem, { texto: string; cor: string }> = {
  sincronizado: { texto: "Salvo na nuvem", cor: "bg-[var(--grass)]" },
  pendente: { texto: "Salvo no aparelho · nuvem pendente", cor: "bg-[var(--sun)]" },
  "sem-conexao": { texto: "Sem internet · salvo no aparelho", cor: "bg-[var(--sun)]" },
  conflito: { texto: "Versões diferentes", cor: "bg-[var(--orange)]" },
};

/** Tela da carreira: quem é o técnico, onde trabalha, e o estado do save. */
export function Carreira({ mascot }: { mascot: ReactNode }) {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [c, setC] = useState<Carregada>(null);
  const [clube, setClube] = useState<Clube | null>(null);
  const [divisao, setDivisao] = useState("");
  const [elenco, setElenco] = useState<Jogador[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [resolvendo, setResolvendo] = useState(false);
  const [liga, setLiga] = useState<Liga | null>(null);
  const [avancando, setAvancando] = useState(false);
  const [gerenciar, setGerenciar] = useState(false);
  const [confirmar, setConfirmar] = useState<number | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data } = await supabase().auth.getSession();
      const s = data.session;
      if (!vivo) return;
      if (!s) return router.replace("/entrar");
      try {
        const r = await carregar(s.user.id);
        if (!vivo) return;
        if (!r) return router.replace("/tecnico/novo");
        setUid(s.user.id);
        setC(r);
      } catch {
        if (vivo) setErro("Não deu para abrir a carreira. Confira a internet e recarregue a página.");
      }
    })();
    return () => {
      vivo = false;
    };
  }, [router]);

  // pacote de dados da carreira: clubes, elencos e competições (o save só tem os placares)
  const pacoteDoSave = c?.save.pacote;
  const temporadaDoSave = c?.save.temporada;
  useEffect(() => {
    if (!c) return;
    let vivo = true;
    montarLiga(c.save)
      .then((l) => {
        if (!vivo) return;
        const cargo = cargoAtual(c.save);
        const cl = cargo ? (l.clubes.get(cargo.clube) ?? null) : null;
        setLiga(l);
        setClube(cl);
        setDivisao(cl ? (l.comps.get(l.divisaoDe.get(cl.id) ?? "")?.name ?? "") : "");
        setElenco(
          [...(cargo ? (l.elencos.get(cargo.clube) ?? []) : [])].sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || b.geral - a.geral),
        );
      })
      .catch(() => vivo && setErro("Não deu para carregar os dados do jogo. Recarregue a página."));
    return () => {
      vivo = false;
    };
    // a liga só muda com o pacote/temporada; os placares vêm do save a cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacoteDoSave?.id, pacoteDoSave?.versao, temporadaDoSave, c?.save.decisoes.length, Boolean(c)]);

  // checkpoint: ao sair ou esconder a aba, o save do aparelho sobe para a nuvem (se mudou)
  useEffect(() => {
    if (!uid) return;
    const sair = () => {
      if (document.visibilityState === "hidden") void enviarAgora(uid);
    };
    document.addEventListener("visibilitychange", sair);
    return () => document.removeEventListener("visibilitychange", sair);
  }, [uid]);

  const es = useMemo(() => (liga && c ? estados({ ...liga.mundo, resultados: c.save.resultados }) : []), [liga, c]);
  const acabou = es.length > 0 && temporadaAcabou(es);
  const temJogo = !!clube && es.length > 0 && !!proximoJogo(es, clube.id);
  const propostasVenda = useMemo(() => (liga && c ? propostasRecebidas(c.save, liga) : []), [liga, c]);
  const aVenda = useMemo(() => (c ? aVendaNoAno(c.save) : new Set<number>()), [c]);
  const bal = useMemo(() => (acabou && liga && c ? balanco(c.save, liga, es) : null), [acabou, liga, c, es]);
  const compAtual = liga && clube ? (liga.divisaoDe.get(clube.id) ?? "") : "";
  const obj = liga && clube ? objetivo(clube, compAtual, liga) : null;
  // força do elenco em estrelas, comparando com os clubes da mesma série
  const estrelasSerie = useMemo(() => {
    if (!liga || !clube) return 0;
    const forca = liga.mundo.ctx.get(compAtual)?.forca;
    const ids = liga.divisoes[compAtual] ?? [];
    if (!forca || !ids.length) return 0;
    const ord = [...ids].sort((a, b) => (forca.get(b) ?? 0) - (forca.get(a) ?? 0));
    return 5 - Math.min(4, Math.floor((ord.indexOf(clube.id) / ord.length) * 5));
  }, [liga, clube, compAtual]);

  async function decisao(id: number, acao: number) {
    if (!uid || !c || !liga) return;
    setAvancando(true);
    try {
      setC(await decidir(uid, c.save, liga, id, acao));
      setConfirmar(null);
    } catch (e) {
      setErro(e instanceof PartidaEmAndamento ? e.message : "Não deu para salvar a decisão. Tente de novo.");
    }
    setAvancando(false);
  }

  async function comecar(escolha: number | null) {
    if (!uid || !c || !liga) return;
    setAvancando(true);
    try {
      const r = await virar(uid, c.save, { ...liga, mundo: { ...liga.mundo, resultados: c.save.resultados } }, escolha);
      setLiga(null);
      setC(r);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErro("Não deu para começar a nova temporada. Tente de novo.");
    }
    setAvancando(false);
  }

  async function continuar(dias?: number) {
    if (!uid || !c || !liga) return;
    // jogo do seu time pela frente: vai para a partida ao vivo
    if (dias === undefined && clube && proximoJogo(es, clube.id)) return router.push("/partida");
    setAvancando(true);
    try {
      const r = await avancar(uid, c.save, { ...liga, mundo: { ...liga.mundo, resultados: c.save.resultados } }, dias);
      setC(r);
    } catch {
      setErro("Não deu para salvar neste aparelho. Tente de novo.");
    }
    setAvancando(false);
  }

  /** Joga a partida sem assistir: o mesmo motor da partida ao vivo, sem mexer no time. */
  async function simularJogo() {
    if (!uid || !c || !liga) return;
    setAvancando(true);
    try {
      let save = c.save;
      let l: Liga = { ...liga, mundo: { ...liga.mundo, resultados: save.resultados } };
      const p0 = proximaPartida(save, l);
      if (!p0) return;
      const prep = await prepararPartida(uid, save, l, p0.jogo.data);
      if (prep) {
        save = prep.save;
        l = await montarLiga(save);
      }
      const p = proximaPartida(save, l)!;
      // partida já começada ao vivo: termina respeitando as mudanças que você fez
      const salva = save.partida && save.partida.comp === p.comp.id && save.partida.jogo === p.jogo.i ? (save.partida.mudancas as Change[]) : [];
      const r = await registrarPartida(uid, save, l, p.comp.id, p.jogo.i, p.jogo.data, jogar(p, salva).score);
      setC(r);
    } catch {
      setErro("Não deu para simular o jogo. Tente de novo.");
    } finally {
      setAvancando(false);
    }
  }

  async function resolver(manter: "aparelho" | "nuvem") {
    if (!uid) return;
    setResolvendo(true);
    try {
      setC(await resolverConflito(uid, manter));
    } catch {
      setErro("Não deu para resolver agora. Tente de novo.");
    }
    setResolvendo(false);
  }

  if (!c) {
    return (
      <div className="flex flex-1 items-center justify-center">
        {erro ? (
          <p className="panel max-w-sm p-5 text-center font-bold">{erro}</p>
        ) : (
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--ink)] border-t-[var(--sun)]" aria-label="Carregando" />
        )}
      </div>
    );
  }

  const t = c.save.tecnico;
  const p = pais(t.nacionalidade);
  const nuvem = NUVEM[c.nuvem];
  const data = deDia(c.save.dia).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });
  const jogou = Object.values(c.save.resultados).some((r) => r.length > 0);
  const dica = !clube
    ? "Carregando o vestiário..."
    : acabou
      ? bal?.demitido
        ? "Que fase, professor... A diretoria te demitiu. Escolha uma das propostas e bola pra frente!"
        : "Temporada encerrada! Veja o balanço, as propostas e comece a próxima temporada."
      : jogou
        ? "Bora pro próximo jogo! Aperte Continuar e eu te conto o resultado."
        : `Temporada ${c.save.temporada} no ${clube.nome}, professor! Objetivo da diretoria: ${obj?.texto}. Aperte Continuar para ir ao primeiro jogo.`;

  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_280px] lg:pt-4">
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        <MascotTipInline mascot={mascot}>{dica}</MascotTipInline>

        <section className="overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
          {/* cabeçalho com as cores do clube */}
          <div className="flex items-center gap-4 border-b-[3px] border-[var(--ink)] p-4 sm:p-6" style={{ background: clube ? `linear-gradient(135deg, ${clube.cor1} 0 60%, ${clube.cor2} 60% 100%)` : "var(--cream)" }}>
            {clube && <EscudoClube clube={clube} tamanho={128} className="h-20 w-20 shrink-0 drop-shadow-[0_3px_0_rgba(27,16,56,0.6)] sm:h-24 sm:w-24" />}
            <div className="min-w-0 rounded-xl bg-[var(--paper)]/90 px-3 py-2">
              <span className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-60">
                {divisao} · Temporada {c.save.temporada}
              </span>
              <h1 className="t-display truncate text-2xl sm:text-3xl">{c.local.resumo.c}</h1>
              {clube && (
                <p className="truncate text-sm font-bold opacity-70">
                  {clube.cidade} · {clube.uf} · {clube.estadio}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-5 p-4 sm:p-6 md:grid-cols-[200px_minmax(0,1fr)]">
            <div className="mx-auto flex w-full max-w-[200px] flex-col items-center rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--cream)] p-3 shadow-[0_4px_0_var(--ink)] md:self-start">
              <span className="text-[0.6rem] font-extrabold uppercase tracking-[0.16em] opacity-55">Técnico</span>
              <AvatarSvg avatar={t.avatar} className="mt-1 h-32 w-32" />
              <p className="t-heading mt-2 w-full truncate text-center text-lg">{t.nome}</p>
              <p className="text-sm font-bold opacity-70">
                {p.bandeira} {p.nome} · {t.idade} anos
              </p>
              <p className="mt-2 rounded-lg bg-white px-2 py-0.5 text-[0.7rem] font-extrabold uppercase tracking-[0.1em]">
                Rep. {t.reputacao} · {seloReputacao(t.reputacao)}
              </p>
            </div>

            <div className="min-w-0">
              <dl className="grid grid-cols-2 gap-2 text-sm">
                {[
                  ["Data", data],
                  ["Estilo", ESTILOS[t.estilo]?.nome ?? "—"],
                  ["Objetivo", obj?.texto ?? "—"],
                  ["Elenco", estrelasSerie ? `${"★".repeat(estrelasSerie)}${"☆".repeat(5 - estrelasSerie)}` : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0 rounded-xl bg-[var(--cream)] px-3 py-2">
                    <dt className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-55">{k}</dt>
                    <dd className="truncate font-extrabold" title={v}>
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="mt-4 text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">Atributos do técnico</p>
              <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                {ATRIBUTOS_TECNICO.map((nome, i) => (
                  <li key={nome} className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{nome}</span>
                    <span className="t-heading w-8 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{t.atributos[i] ?? "—"}</span>
                  </li>
                ))}
              </ul>

              <div className={`mt-4 flex items-center gap-2 rounded-xl border-[3px] border-[var(--ink)] px-3 py-2 text-sm font-bold ${nuvem.cor}`}>
                <Icon name={c.nuvem === "sincronizado" ? "check" : "warning"} className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1">{nuvem.texto}</span>
                <span className="shrink-0 text-xs opacity-70">{(c.local.bytes / 1024).toFixed(1).replace(".", ",")} KB</span>
              </div>

              {c.nuvem === "conflito" && (
                <div className="mt-3 rounded-xl border-[3px] border-[var(--ink)] bg-white p-3 text-sm">
                  <p className="font-bold">Esta carreira foi alterada em outro aparelho. Qual manter?</p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <button type="button" disabled={resolvendo} onClick={() => resolver("aparelho")} className="btn btn-paper btn-sm">
                      A deste aparelho
                    </button>
                    <button type="button" disabled={resolvendo} onClick={() => resolver("nuvem")} className="btn btn-paper btn-sm">
                      A da nuvem
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-5 flex gap-2">
                <button type="button" onClick={() => continuar()} disabled={!liga || avancando || acabou || c.nuvem === "conflito"} className="btn btn-green btn-lg flex-[2] disabled:opacity-70">
                  <Icon name="play" className="h-5 w-5" />
                  {avancando ? "Jogando..." : acabou ? "Temporada encerrada" : c.save.partida ? "Voltar para a partida" : temJogo ? "Jogar ao vivo" : "Continuar"}
                </button>
                {temJogo && !acabou && (
                  <button type="button" onClick={simularJogo} disabled={!liga || avancando || c.nuvem === "conflito"} className="btn btn-paper btn-lg flex-1 disabled:opacity-70" title="Joga sem assistir">
                    <Icon name="skip" className="h-5 w-5" />
                    Simular
                  </button>
                )}
              </div>
              {erro && (
                <p role="alert" className="mt-3 rounded-xl border-[3px] border-[var(--ink)] bg-[#ffe0e0] px-4 py-2.5 text-sm font-bold">
                  {erro}
                </p>
              )}
              {!acabou && janelaAberta(c.save.dia) && (
                <button type="button" onClick={() => continuar(7)} disabled={!liga || avancando || c.nuvem === "conflito"} className="btn btn-paper mt-2 w-full disabled:opacity-70">
                  Avançar 1 semana
                </button>
              )}
              <p className="mt-2 text-center text-xs font-bold opacity-60">
                {acabou ? "Veja o balanço da temporada logo abaixo." : janelaAberta(c.save.dia) ? "Janela de transferências aberta: avance semana a semana para receber propostas." : temJogo ? "Assista ao jogo com narração e mexa no time, ou simule sem assistir." : "Avança até o fim da temporada."}
              </p>
              {propostasVenda.length > 0 && (
                <Link href="/mercado#propostas" className="mt-3 flex items-center gap-2 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--sun)] px-3 py-2 text-sm font-extrabold">
                  <Icon name="bolt" className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 flex-1">
                    {propostasVenda.length === 1 ? "1 proposta" : `${propostasVenda.length} propostas`} pelos seus jogadores
                  </span>
                  <Icon name="chevron-right" className="h-4 w-4 shrink-0" />
                </Link>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href="/escalacao" className="btn btn-paper">
                  <Icon name="clipboard" className="h-5 w-5 shrink-0" />
                  Escalação
                </Link>
                <Link href="/mercado" className="btn btn-paper">
                  <Icon name="swap" className="h-5 w-5 shrink-0" />
                  Mercado
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* temporada: próximo jogo, último resultado e tabela */}
        {liga && clube && es.length > 0 && (
          <section className="mt-5 rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-4 text-[var(--ink)] shadow-[0_6px_0_var(--ink)] sm:p-6">
            <h2 className="t-heading mb-3 text-xl">Temporada {c.save.temporada}</h2>
            {acabou && bal ? (
              <Virada b={bal} es={es} clube={clube} liga={liga} ano={c.save.temporada} ocupado={avancando} onComecar={comecar} />
            ) : (
              <Temporada es={es} clube={clube.id} clubes={liga.clubes} />
            )}
          </section>
        )}

        {/* elenco */}
        <section className="mt-5 overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
          <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--ink)] px-4 py-3 sm:px-6">
            <h2 className="t-heading text-xl">Elenco</h2>
            <span className="flex items-center gap-2">
              {elenco && elenco.length > 0 && <span className="tag !mt-0">{elenco.length} jogadores</span>}
              {elenco && elenco.length > 0 && (
                <button type="button" onClick={() => setGerenciar((g) => !g)} aria-pressed={gerenciar} className="btn btn-paper btn-sm">
                  {gerenciar ? "Pronto" : "Gerenciar"}
                </button>
              )}
            </span>
          </div>
          {elenco === null ? (
            <p className="p-5 text-center font-bold opacity-60">Carregando...</p>
          ) : elenco.length === 0 ? (
            <p className="p-5 text-center font-bold opacity-70">O elenco do {c.local.resumo.c} ainda está sendo montado. Ele chega numa próxima atualização.</p>
          ) : (
            <ul className="divide-y-2 divide-[var(--cream)]">
              {elenco.map((j) => (
                <li key={j.id} className="flex items-center gap-3 px-4 py-2 sm:px-6">
                  <span title={NOME_POSICAO[j.posicao]} className="w-11 shrink-0 rounded-md border-2 border-[var(--ink)] bg-[var(--cream)] py-0.5 text-center text-xs font-extrabold">
                    {j.posicao}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-bold">{j.nome}</span>
                  <span className="hidden w-14 shrink-0 text-right text-sm font-semibold opacity-60 min-[400px]:block">{idadeEm(j.nascimento, c.save.temporada) || "—"} anos</span>
                  {j.variacao !== undefined && (
                    <span
                      title="Desde a temporada passada"
                      className={`w-8 shrink-0 text-right text-xs font-extrabold ${j.variacao > 0 ? "text-[var(--grass-2)]" : j.variacao < 0 ? "text-[var(--red)]" : "opacity-40"}`}
                    >
                      {j.variacao > 0 ? `▲${j.variacao}` : j.variacao < 0 ? `▼${-j.variacao}` : "="}
                    </span>
                  )}
                  <span className="t-heading w-10 shrink-0 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{j.geral}</span>
                  {!gerenciar && aVenda.has(j.id) && <span className="shrink-0 rounded-md bg-[var(--sun)] px-1.5 text-[0.6rem] font-extrabold uppercase">À venda</span>}
                  {gerenciar && (
                    <button
                      type="button"
                      disabled={avancando}
                      onClick={() => decisao(j.id, aVenda.has(j.id) ? ACAO.tirarDaVenda : ACAO.listar)}
                      aria-pressed={aVenda.has(j.id)}
                      className={`shrink-0 rounded-lg border-2 border-[var(--ink)] px-2 py-0.5 text-xs font-extrabold ${aVenda.has(j.id) ? "bg-[var(--sun)]" : "bg-white hover:bg-[var(--cream)]"}`}
                    >
                      À venda
                    </button>
                  )}
                  {gerenciar &&
                    (confirmar === j.id ? (
                      <button type="button" disabled={avancando} onClick={() => decisao(j.id, ACAO.dispensar)} className="shrink-0 rounded-lg border-2 border-[var(--ink)] bg-[var(--red)] px-2 py-0.5 text-xs font-extrabold text-white">
                        Confirmar
                      </button>
                    ) : (
                      <button type="button" onClick={() => setConfirmar(j.id)} className="shrink-0 rounded-lg border-2 border-[var(--ink)] bg-white px-2 py-0.5 text-xs font-extrabold hover:bg-[var(--cream)]">
                        Dispensar
                      </button>
                    ))}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* categorias de base (spec, seção 10.8) */}
        {liga && clube && (
          <section className="mt-5 overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
            <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--ink)] px-4 py-3 sm:px-6">
              <h2 className="t-heading text-xl">Categorias de base</h2>
              <span className="tag !mt-0">{(liga.base.get(clube.id) ?? []).length} jovens</span>
            </div>
            {(liga.base.get(clube.id) ?? []).length === 0 ? (
              <p className="p-5 text-center text-sm font-bold opacity-70">Nenhum jovem esperando. Uma nova turma chega no começo de cada temporada.</p>
            ) : (
              <ul className="divide-y-2 divide-[var(--cream)]">
                {[...(liga.base.get(clube.id) ?? [])]
                  .sort((a, b) => b.potencial - a.potencial)
                  .map((j) => {
                    const cheio = (elenco?.length ?? 0) >= LIMITE_ELENCO;
                    return (
                      <li key={j.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
                        <span title={NOME_POSICAO[j.posicao]} className="w-11 shrink-0 rounded-md border-2 border-[var(--ink)] bg-[var(--cream)] py-0.5 text-center text-xs font-extrabold">
                          {j.posicao}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">{j.nome}</span>
                          <span className="block text-xs font-semibold opacity-60">
                            {idadeEm(j.nascimento, c.save.temporada)} anos · potencial {"★".repeat(j.potencial >= 74 ? 5 : j.potencial >= 66 ? 4 : j.potencial >= 58 ? 3 : j.potencial >= 50 ? 2 : 1)}
                          </span>
                        </span>
                        <span className="t-heading w-10 shrink-0 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{j.geral}</span>
                        <span className="flex w-full shrink-0 gap-2 min-[420px]:w-auto">
                          <button type="button" disabled={avancando || cheio} title={cheio ? `Elenco cheio (${LIMITE_ELENCO}): dispense alguém antes` : undefined} onClick={() => decisao(j.id, ACAO.promover)} className="btn btn-green btn-sm flex-1 disabled:opacity-60">
                            Promover
                          </button>
                          <button type="button" disabled={avancando} onClick={() => decisao(j.id, ACAO.dispensar)} className="btn btn-paper btn-sm flex-1">
                            Dispensar
                          </button>
                        </span>
                      </li>
                    );
                  })}
              </ul>
            )}
            <p className="border-t-[3px] border-[var(--cream)] px-4 py-2 text-xs font-semibold opacity-60 sm:px-6">
              Quem não for promovido até os 21 anos deixa o clube. Elenco principal: até {LIMITE_ELENCO} jogadores.
            </p>
          </section>
        )}

        {/* histórico da carreira */}
        {liga && c.save.historico.length > 0 && (
          <section className="mt-5 rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-4 text-[var(--ink)] shadow-[0_6px_0_var(--ink)] sm:p-6">
            <h2 className="t-heading text-xl">Histórico</h2>
            <ul className="mt-3 grid gap-2">
              {[...c.save.historico].reverse().map((h) => {
                const cl = liga.clubes.get(h.clube);
                const marcas = [h.marcos & 1 ? "Campeão" : "", h.marcos & 2 ? "Acesso" : "", h.marcos & 4 ? "Rebaixado" : "", h.marcos & 16 ? "Demitido" : ""].filter(Boolean);
                return (
                  <li key={h.ano} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2">
                    <span className="t-heading w-12 shrink-0 text-sm">{h.ano}</span>
                    {cl && <EscudoClube clube={cl} className="h-8 w-8 shrink-0" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold">{cl?.nome}</span>
                      <span className="block truncate text-xs font-bold opacity-65">
                        {liga.comps.get(h.comp)?.name} · {marcas.length ? marcas.join(" · ") : h.marcos & 8 ? "Objetivo cumprido" : "Objetivo não cumprido"}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-extrabold opacity-70">Rep. {h.rep}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* divulgação: espaço "career" (spec, seção 4.2) */}
        <a
          href={ONLINE_URL("career")}
          className="mt-5 flex items-center gap-3 rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--hot)] p-3 text-white shadow-[0_4px_0_var(--ink)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_var(--ink)]"
        >
          <img src="/art/icon-pvp.webp" alt="" className="h-11 w-11 shrink-0 object-contain" />
          <span className="min-w-0 flex-1">
            <span className="t-heading block text-sm">Leve seu nome para o ranking</span>
            <span className="block text-xs font-bold text-white/85">No Prancheta Online você enfrenta técnicos de verdade.</span>
          </span>
          <Icon name="chevron-right" className="h-5 w-5 shrink-0" />
        </a>

        <p className="mt-5 text-center">
          <button
            type="button"
            onClick={async () => {
              await sair();
              router.replace("/entrar");
            }}
            className="text-sm font-bold text-white/70 underline-offset-4 hover:text-white hover:underline"
          >
            Sair da conta
          </button>
        </p>
      </div>

      <MascotTipSide mascot={mascot}>{dica}</MascotTipSide>
    </div>
  );
}
