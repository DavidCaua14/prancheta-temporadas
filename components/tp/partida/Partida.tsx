"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { supabase } from "@/lib/supabase/cliente";
import { aposPartida } from "@/lib/tp/fisico";
import { ctNoClube, lesaoNoClube } from "@/lib/tp/estrutura";
import { PromoSlot } from "@/components/tp/promo/PromoSlot";
import { carregar, enviarAgora, prepararPartida, registrarPartida, salvarPartida, type Carregada } from "@/lib/tp/carreira";
import { deDia } from "@/lib/tp/save/formato";
import type { Change, MatchEvent } from "@/lib/tp/sim/engine";
import { fitLevel } from "@/lib/tp/sim/formacoes";
import { LINES, MARKINGS, PASSES, POSTURES, TEMPOS, WIDTHS } from "@/lib/tp/sim/lineup";
import { TRAINING_SPEEDS } from "@/lib/tp/sim/pace";
import { FORMACOES, jogar, proximaPartida, type Partida as P } from "@/lib/tp/sim/partida";
import { montarLiga, type Liga } from "@/lib/tp/temporada/mundo";
import { analisar } from "@/lib/tp/emprego";
import { estados } from "@/lib/tp/temporada/motor";
import { Feed, IconButton, tickClock } from "./parts";
import { EscudoClube } from "../EscudoClube";
import { LogoCompeticao } from "../LogoCompeticao";
import { da } from "@/lib/competicoes";
import { Tutorial } from "../Tutorial";
import { somarPartida } from "@/lib/tp/estatisticas";
import { carreiraNova } from "@/lib/tp/tutorial";

const SPEEDS = TRAINING_SPEEDS;
type Tatica = { posture: number; marking: number; passing: number; line: number; width: number; tempo: number };
const CHAVES = ["posture", "marking", "passing", "line", "width", "tempo"] as const;

function estatisticas(events: MatchEvent[]) {
  const s = [0, 1].map(() => ({ shots: 0, onTarget: 0, corners: 0, yellows: 0, reds: 0 }));
  for (const e of events) {
    if (e.team === undefined) continue;
    const t = s[e.team];
    if (["goal", "save", "miss", "post", "block", "penalty_goal", "penalty_miss"].includes(e.type)) t.shots++;
    if (["goal", "save", "penalty_goal"].includes(e.type)) t.onTarget++;
    if (e.type === "corner") t.corners++;
    if (e.type === "yellow") t.yellows++;
    if (e.type === "red") t.reds++;
  }
  return s;
}

/** Partida ao vivo do seu clube (motor do Prancheta Online). O placar final vai para a tabela. */
export function Partida() {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [c, setC] = useState<Carregada>(null);
  const [liga, setLiga] = useState<Liga | null>(null);
  const [p, setP] = useState<P | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const [changes, setChanges] = useState<Change[]>([]);
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(0);
  const [sheet, setSheet] = useState<null | "tatica" | "subs">(null);
  const [subOut, setSubOut] = useState<number | null>(null);
  const [halfDone, setHalfDone] = useState(false);
  const [draft, setDraft] = useState<Tatica | null>(null);
  const [gravando, setGravando] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data } = await supabase().auth.getSession();
      const s = data.session;
      if (!vivo) return;
      if (!s) return router.replace("/entrar");
      try {
        let r = await carregar(s.user.id);
        if (!vivo) return;
        if (!r) return router.replace("/tecnico/novo");
        let l = await montarLiga(r.save);
        const partida = proximaPartida(r.save, l);
        if (!partida) return router.replace("/carreira");
        // os outros jogos até a véspera acontecem antes do apito
        const prep = await prepararPartida(s.user.id, r.save, l, partida.jogo.data);
        if (prep) {
          r = prep;
          l = await montarLiga(r.save);
        }
        if (!vivo) return;
        // demitido no meio da temporada (sem jogo começado): primeiro escolhe o novo clube na sede
        if (!r.save.partida && analisar(r.save, l, estados({ ...l.mundo, resultados: r.save.resultados })).demissao) return router.replace("/carreira");
        const prox = proximaPartida(r.save, l);
        // partida que já tinha começado: volta exatamente de onde parou
        const salva = r.save.partida;
        // o Next guarda esta tela escondida ao navegar: zera tudo da partida anterior
        const retomar = prox && salva && salva.comp === prox.comp.id && salva.jogo === prox.jogo.i;
        setChanges(retomar ? (salva.mudancas as Change[]) : []);
        setTick(retomar ? salva.tick : 0);
        setHalfDone(retomar ? salva.segundoTempo : false);
        setPlaying(false);
        setSheet(null);
        setSubOut(null);
        setDraft(null);
        setGravando(false);
        setErro(null);
        setUid(s.user.id);
        setC(r);
        setLiga(l);
        setP(prox);
      } catch {
        if (vivo) setErro("Não deu para abrir a partida. Volte para a carreira e tente de novo.");
      }
    })();
    return () => {
      vivo = false;
    };
  }, [router]);

  useEffect(() => {
    if (!uid) return;
    const sair = () => {
      if (document.visibilityState === "hidden") void enviarAgora(uid);
    };
    document.addEventListener("visibilitychange", sair);
    return () => document.removeEventListener("visibilitychange", sair);
  }, [uid]);

  const result = useMemo(() => (p ? jogar(p, changes) : null), [p, changes]);

  // ─── guardar a partida em andamento (no aparelho; a nuvem segue o ritmo de 3 minutos) ───
  const estado = useRef({ uid, c, liga, p, changes, tick, halfDone });
  useLayoutEffect(() => {
    estado.current = { uid, c, liga, p, changes, tick, halfDone };
  });
  const salvando = useRef<Promise<void>>(Promise.resolve());
  const guardar = useCallback((extra: { changes?: Change[]; tick?: number; halfDone?: boolean } = {}) => {
    salvando.current = salvando.current.then(async () => {
      const a = estado.current;
      if (!a.uid || !a.c || !a.liga || !a.p) return;
      try {
        const r = await salvarPartida(a.uid, a.c.save, a.liga, {
          comp: a.p.comp.id,
          jogo: a.p.jogo.i,
          tick: extra.tick ?? a.tick,
          segundoTempo: extra.halfDone ?? a.halfDone,
          mudancas: extra.changes ?? a.changes,
        });
        estado.current.c = r;
        setC(r);
      } catch {
        // sem espaço no aparelho etc.: a partida segue; tenta de novo no próximo ponto
      }
    });
  }, []);
  // a cada 15 minutos de jogo
  useEffect(() => {
    if (tick > 0 && tick % 15 === 0) guardar({ tick });
  }, [tick, guardar]);
  // ao sair da aba
  useEffect(() => {
    const sair = () => {
      if (document.visibilityState === "hidden" && estado.current.tick > 0) guardar();
    };
    document.addEventListener("visibilitychange", sair);
    return () => document.removeEventListener("visibilitychange", sair);
  }, [guardar]);

  const limit = result ? (halfDone ? result.length : result.secondHalfTick - 1) : 0;
  useEffect(() => {
    if (!playing || !result) return;
    const id = window.setInterval(() => setTick((t) => Math.min(limit, t + 1)), SPEEDS[speed].ms);
    return () => window.clearInterval(id);
  }, [playing, speed, result, limit]);

  const visible = useMemo(() => (!result ? [] : tick >= result.length ? result.events : result.events.filter((e) => e.tick <= tick)), [result, tick]);

  if (!p || !result || !c || !liga) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        {erro ? (
          <div className="panel max-w-sm p-5 text-center font-bold">
            <p>{erro}</p>
            <Link href="/carreira" className="btn btn-paper mt-4">
              Voltar
            </Link>
          </div>
        ) : (
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--ink)] border-t-[var(--sun)]" aria-label="Carregando" />
        )}
      </div>
    );
  }

  const meu = p.meu;
  const eu = meu === 0 ? p.casa : p.fora;
  const ele = meu === 0 ? p.fora : p.casa;
  const ended = tick >= result.length;
  const score = ended ? result.score : (visible.at(-1)?.score ?? [0, 0]);
  const halftime = !ended && !halfDone && tick === result.secondHalfTick - 1;
  const running = playing && !halftime && !ended;
  const flash = running ? (visible.findLast((e) => (e.type === "goal" || e.type === "penalty_goal") && e.tick === tick) ?? null) : null;
  const stats = estatisticas(visible);
  const meus = score[meu];
  const deles = score[meu === 0 ? 1 : 0];

  // tática em vigor do seu time
  const atual = (k: keyof Tatica) => {
    const ch = [...changes].reverse().find((x) => x.kind === "tactic" && x[k] !== undefined && x.minute <= tick + 1);
    return ch && ch.kind === "tactic" ? (ch[k] ?? 1) : ((eu.lineup as unknown as Record<string, number | undefined>)[k] ?? 1);
  };
  const agora: Tatica = { posture: atual("posture"), marking: atual("marking"), passing: atual("passing"), line: atual("line"), width: atual("width"), tempo: atual("tempo") };
  // táticas A/B/C salvas na escalação: um toque traz as instruções delas para o jogo
  const planos = (c.save.taticas?.planos ?? []).map((e, k) => (e ? { k, t: { posture: e.postura, marking: e.marcacao, passing: e.passe ?? 1, line: e.linha ?? 1, width: e.amplitude ?? 1, tempo: e.ritmo } as Tatica } : null)).filter((x) => x !== null);
  const diff = draft ? CHAVES.filter((k) => draft[k] !== agora[k]) : [];

  // quem está em campo agora (substituições e expulsões já mostradas)
  const formacao = FORMACOES[eu.lineup.formation];
  const campo = formacao.slots.map((s, i) => ({ role: s.role, card: eu.lineup.xi[i], out: false }));
  const usados = new Set<number>();
  let subs = 0;
  for (const e of visible) {
    if (e.team !== meu) continue;
    if (e.type === "sub" && e.player !== undefined && e.other !== undefined) {
      const f = campo.find((x) => x.card === e.other);
      if (f) f.card = e.player;
      usados.add(e.player);
      subs++;
    }
    if (e.type === "red") {
      const f = campo.find((x) => x.card === e.player);
      if (f) f.out = true;
    }
  }
  const subPendente = changes.some((x) => x.kind === "sub" && x.minute > tick);
  const banco = eu.squad.map((_, i) => i).filter((i) => !eu.lineup.xi.includes(i) && !usados.has(i));
  const podeMexer = !ended && !subPendente;
  const add = (ch: Change) => {
    const novas = [...changes, ch];
    setChanges(novas);
    guardar({ changes: novas, tick });
  };
  const sigla = (t?: 0 | 1) => (t === 0 ? p.casa.clube.sigla : t === 1 ? p.fora.clube.sigla : "");
  const nomeDe = (t: 0 | 1, i: number) => (t === 0 ? p.casa : p.fora).squad[i]?.name ?? "";

  async function encerrar() {
    if (!uid || !c || !liga || !result) return;
    setGravando(true);
    try {
      await salvando.current; // espera o último "guardar" para ele não gravar a partida por cima do resultado
      const save = estado.current.c?.save ?? c.save;
      const meuClube = (meu === 0 ? p!.casa : p!.fora).clube.id;
      const estat = somarPartida(save, p!.comp.id, p!.jogo.i, result, meu, [p!.casa.squad.map((x) => x.id), p!.fora.squad.map((x) => x.id)], meuClube);
      await registrarPartida(uid, save, liga, p!.comp.id, p!.jogo.i, p!.jogo.data, result.score, depois?.fisico, estat);
      // limpa a tela antes de sair: na volta ela abre já com o próximo jogo
      setP(null);
      setC(null);
      setChanges([]);
      setTick(0);
      setHalfDone(false);
      setPlaying(false);
      setGravando(false);
      router.replace("/carreira");
    } catch {
      setErro("Não deu para salvar o resultado. Tente de novo.");
      setGravando(false);
    }
  }

  /** Voltar do topo: jogo acabado grava o resultado; jogo no meio fica guardado para continuar depois. */
  async function sairDaPartida() {
    if (ended) return encerrar();
    setPlaying(false);
    if (tick > 0) guardar({ tick });
    await salvando.current;
    router.push("/carreira");
  }

  // condição, lesões e cartões do seu time depois do jogo (vai para o save ao registrar)
  const depois = ended ? aposPartida(c.save.fisico, { data: p.jogo.data, comp: p.comp.id, meu, result, ids: eu.squad.map((x) => x.id), semente: p.semente, ct: ctNoClube(c.save, liga.clubes, p.jogo.data), medico: lesaoNoClube(c.save, liga.clubes, p.jogo.data) }) : null;
  const nomeId = (id: number) => eu.squad.find((x) => x.id === id)?.name ?? "";

  const data = deDia(p.jogo.data).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", timeZone: "UTC" });

  return (
    <div className="flex min-h-dvh flex-col">
      <Tutorial uid={uid} pagina="partida" nova={carreiraNova(c.save)} ativo={tick === 0 && !playing} />
      {/* placar */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[var(--ink)] bg-[var(--night-2)]">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-2 sm:px-6">
          <button type="button" onClick={sairDaPartida} disabled={gravando} aria-label={ended ? "Salvar e voltar para a sede" : "Voltar para a sede (a partida fica guardada)"} className="flex h-10 shrink-0 items-center gap-1 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--paper)] px-2 text-sm font-extrabold text-[var(--ink)] shadow-[0_3px_0_var(--ink)] disabled:opacity-60 sm:px-3">
            <Icon name="back" className="h-5 w-5" />
            <span className="hidden sm:inline">Sede</span>
          </button>
          <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2">
            <div className="flex min-w-0 items-center justify-end gap-1.5 sm:gap-2">
              <span className="truncate text-right text-sm font-extrabold text-white sm:text-base">
                <span className="whitespace-nowrap sm:hidden">{p.casa.clube.sigla}</span>
                <span className="hidden sm:inline">{p.casa.clube.nome}</span>
              </span>
              <EscudoClube clube={p.casa.clube} className="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
            </div>
            <div className="flex flex-col items-center">
              <span className="t-num whitespace-nowrap rounded-lg bg-[var(--ink)] px-2 py-0.5 text-xl leading-tight text-white sm:px-3 sm:text-3xl" aria-live="polite">
                {score[0]}
                <span className="mx-1 text-[var(--sun)] sm:mx-1.5">×</span>
                {score[1]}
              </span>
              <span className="t-num mt-0.5 text-xs text-[var(--sun)]">{ended ? "FIM" : halftime ? "INTERVALO" : tickClock(tick, result.secondHalfTick, result.length)}</span>
            </div>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <EscudoClube clube={p.fora.clube} className="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
              <span className="truncate text-sm font-extrabold text-white sm:text-base">
                <span className="whitespace-nowrap sm:hidden">{p.fora.clube.sigla}</span>
                <span className="hidden sm:inline">{p.fora.clube.nome}</span>
              </span>
            </div>
          </div>
        </div>
        <div className="h-1.5 bg-black/30">
          <div className="h-full bg-[var(--grass)] transition-[width] duration-300" style={{ width: `${(tick / result.length) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-4 px-3 pb-36 pt-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:pb-10">
        <section className="min-w-0">
          {tick > 0 && !playing && !ended && !halftime && (
            <div className="mb-4 rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-center text-[var(--ink)] shadow-[0_5px_0_var(--ink)]">
              <span className="tag">Partida em andamento</span>
              <p className="t-heading mt-3 text-xl">
                {p.casa.clube.nome} {score[0]} × {score[1]} {p.fora.clube.nome}
              </p>
              <p className="mt-1 text-sm opacity-70">Parou aos {tickClock(tick, result.secondHalfTick, result.length)}. O jogo continua de onde estava.</p>
              <button type="button" onClick={() => setPlaying(true)} className="btn btn-green btn-lg mt-4">
                <Icon name="play" className="h-5 w-5" />
                Continuar partida
              </button>
            </div>
          )}

          {tick === 0 && !playing && (
            <div data-tut="partida-inicio" className="mb-4 rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-center text-[var(--ink)] shadow-[0_5px_0_var(--ink)]">
              <LogoCompeticao id={p.comp.id} className="mx-auto mb-3 h-16 w-16 !rounded-2xl !border-[3px] !p-1.5" />
              <span className="tag">
                {p.comp.name} · {p.jogo.fase}
              </span>
              <p className="t-heading mt-3 text-xl">
                {p.casa.clube.nome} × {p.fora.clube.nome}
              </p>
              <p className="mt-1 text-sm opacity-70">
                {data} · {meu === 0 ? "em casa" : "fora de casa"} · {formacao.name} · {POSTURES[eu.lineup.posture].label}
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(true);
                    guardar({ tick: 0 }); // a partida está valendo: sair e voltar não recomeça o jogo
                  }}
                  className="btn btn-green btn-lg"
                >
                  <Icon name="play" className="h-5 w-5" />
                  Começar partida
                </button>
                <Link href="/escalacao" className="btn btn-paper">
                  Ajustar escalação
                </Link>
              </div>
              {/* divulgação: espaço "match-pre" (1 a cada 3 jogos) */}
              <PromoSlot espaco="match-pre" ocasiao={`${p.comp.id}:${p.jogo.i}`} className="mt-4 text-left" />
            </div>
          )}

          {halftime && (
            <div className="mb-4 rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--sun)] p-4 text-[var(--ink)] shadow-[0_5px_0_var(--ink)]">
              <p className="t-heading text-lg">Intervalo!</p>
              <p className="text-sm font-semibold">Hora de mexer no time: troque a tática ou faça substituições antes do segundo tempo.</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1.3fr]">
                <button
                  type="button"
                  onClick={() => {
                    setDraft({ ...agora });
                    setSheet("tatica");
                  }}
                  className="btn btn-paper btn-sm w-full"
                >
                  <Icon name="clipboard" className="h-4 w-4" />
                  Tática
                </button>
                <button type="button" onClick={() => setSheet("subs")} className="btn btn-paper btn-sm w-full">
                  <Icon name="swap" className="h-4 w-4" />
                  Substituir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHalfDone(true);
                    setPlaying(true);
                    guardar({ halfDone: true, tick });
                  }}
                  className="btn btn-green btn-sm col-span-2 w-full sm:col-span-1"
                >
                  <Icon name="play" className="h-4 w-4" />
                  Começar o 2º tempo
                </button>
              </div>
              {/* divulgação: espaço "match-half" (1 a cada 3 jogos) */}
              <PromoSlot espaco="match-half" ocasiao={`${p.comp.id}:${p.jogo.i}`} className="mt-3" />
            </div>
          )}

          {ended && (
            <div className="mb-4 rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[0_5px_0_var(--ink)]">
              <span className="tag">Fim de jogo</span>
              <p className="t-display mt-2 text-3xl [text-shadow:0.05em_0.05em_0_var(--sun)]">{meus > deles ? "Vitória!" : meus < deles ? "Derrota" : "Empate"}</p>
              {(() => {
                const best = Object.entries(result.ratings[meu]).sort((a, b) => b[1] - a[1])[0];
                return best ? (
                  <p className="mt-1 text-sm font-semibold opacity-75">
                    Destaque do seu time: <strong>{eu.squad[+best[0]]?.name}</strong> (nota {best[1].toFixed(1)})
                  </p>
                ) : null;
              })()}
              {depois && (depois.resumo.lesoes.length > 0 || depois.resumo.suspensos.length > 0) && (
                <ul className="mt-3 grid gap-1 text-left text-sm font-bold">
                  {depois.resumo.lesoes.map((l) => (
                    <li key={`l${l.id}`} className="flex items-center gap-2">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-[var(--red)] text-xs text-white">+</span>
                      {nomeId(l.id)} se machucou: fora por cerca de {l.dias} dias
                    </li>
                  ))}
                  {depois.resumo.suspensos.map((x) => (
                    <li key={`s${x.id}`} className="flex items-center gap-2">
                      <span className={`h-5 w-3.5 shrink-0 rounded-sm border border-[var(--ink)] ${x.motivo === "vermelho" ? "bg-[var(--red)]" : "bg-[var(--sun)]"}`} />
                      {nomeId(x.id)} {x.motivo === "vermelho" ? "foi expulso" : "levou o 3º amarelo"}: suspenso no próximo jogo {da(p.comp.id)} {p.comp.name}
                    </li>
                  ))}
                </ul>
              )}
              {/* divulgação: espaço "match-end" (1 a cada 2 jogos; peça conforme o resultado) */}
              <PromoSlot espaco="match-end" ocasiao={`${p.comp.id}:${p.jogo.i}`} resultado={meus > deles ? "vitoria" : meus < deles ? "derrota" : undefined} className="mt-4 text-left" />
              {erro && <p className="mt-2 text-sm font-bold text-[var(--red)]">{erro}</p>}
              <button type="button" disabled={gravando} onClick={encerrar} className="btn btn-green btn-lg mt-4 w-full sm:w-auto">
                <Icon name="check" className="h-5 w-5" />
                {gravando ? "Salvando..." : "Voltar para a carreira"}
              </button>
            </div>
          )}

          <Feed
            events={visible}
            teams={[
              { tag: p.casa.clube.sigla, crest: p.casa.clube },
              { tag: p.fora.clube.sigla, crest: p.fora.clube },
            ]}
            mine={meu}
          />
        </section>

        <aside className="flex min-w-0 flex-col gap-4">
          <div className="rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--night-2)] p-4 text-white shadow-[0_5px_0_var(--ink)]">
            <p className="t-heading mb-3">Estatísticas</p>
            {(
              [
                ["Posse de bola", ended ? `${result.stats[0].possession}%` : "–", ended ? `${result.stats[1].possession}%` : "–"],
                ["Finalizações", stats[0].shots, stats[1].shots],
                ["No gol", stats[0].onTarget, stats[1].onTarget],
                ["Escanteios", stats[0].corners, stats[1].corners],
                ["Amarelos", stats[0].yellows, stats[1].yellows],
                ["Vermelhos", stats[0].reds, stats[1].reds],
              ] as const
            ).map(([label, a, b]) => (
              <div key={label} className="grid grid-cols-[3rem_1fr_3rem] items-center border-b border-white/10 py-1.5 text-sm last:border-0">
                <span className="t-num">{a}</span>
                <span className="text-center text-xs font-bold text-white/60">{label}</span>
                <span className="t-num text-right">{b}</span>
              </div>
            ))}
          </div>
          <div className="rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--night-2)] p-4 text-white shadow-[0_5px_0_var(--ink)]">
            <p className="t-heading">Seu time</p>
            <p className="mt-1 text-sm text-white/70">
              {formacao.name} · {POSTURES[agora.posture].label} · {MARKINGS[eu.lineup.marking].label}
            </p>
            <p className="mt-1 text-sm text-white/70">Substituições: {subs}/5</p>
            <p className="mt-1 text-sm text-white/70">Adversário: {ele.clube.nome}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={!podeMexer}
                onClick={() => {
                  setDraft({ ...agora });
                  setSheet("tatica");
                }}
                className="btn btn-paper btn-sm flex-1 disabled:opacity-50"
              >
                <Icon name="clipboard" className="h-4 w-4" />
                Tática
              </button>
              <button type="button" disabled={!podeMexer || subs >= 5} onClick={() => setSheet("subs")} className="btn btn-paper btn-sm flex-1 disabled:opacity-50">
                <Icon name="swap" className="h-4 w-4" />
                Substituir
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* controles */}
      {!ended && tick > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-[var(--ink)] bg-[var(--night-2)] px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-2.5 lg:static lg:mx-auto lg:mb-8 lg:w-full lg:max-w-5xl lg:rounded-[20px] lg:border-[3px] lg:px-4 lg:py-3">
          <div className="mx-auto flex max-w-3xl items-center gap-2">
            <IconButton
              icon={running ? "pause" : "play"}
              label={running ? "Pausar" : "Continuar"}
              tone="green"
              onClick={() => {
                if (halftime) setHalfDone(true);
                if (running) guardar({ tick }); // pausou: guarda onde parou
                setPlaying(!running);
              }}
            />
            <button
              type="button"
              onClick={() => setSpeed((speed + 1) % SPEEDS.length)}
              aria-label={`Velocidade ${SPEEDS[speed].label}`}
              className="t-num flex h-11 w-12 shrink-0 items-center justify-center rounded-xl border-[3px] border-[var(--ink)] bg-black/25 text-sm text-[var(--sun)]"
            >
              {SPEEDS[speed].label}
            </button>
            <div className="flex flex-1 justify-center gap-2 lg:hidden">
              <IconButton
                icon="clipboard"
                label="Tática"
                showLabel
                disabled={!podeMexer}
                onClick={() => {
                  setDraft({ ...agora });
                  setSheet("tatica");
                }}
              />
              <IconButton icon="swap" label="Substituir" showLabel disabled={!podeMexer || subs >= 5} onClick={() => setSheet("subs")} />
            </div>
            <span className="hidden flex-1 lg:block" />
            <IconButton
              icon="skip"
              label="Ir para o fim"
              tone="ghost"
              showLabel
              onClick={() => {
                setHalfDone(true);
                setTick(result.length);
              }}
            />
          </div>
        </div>
      )}

      {/* folhas: tática e substituição */}
      {sheet && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[rgba(27,16,56,0.7)] sm:items-center" onClick={() => setSheet(null)}>
          <div
            className="anim-pop max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-[24px] border-[3px] border-[var(--ink)] bg-[var(--night-2)] p-4 text-white sm:rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={sheet === "tatica" ? "Tática" : "Substituição"}
          >
            {sheet === "tatica" && draft ? (
              <>
                {planos.length > 1 && (
                  <div className="mb-4">
                    <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-white/60">Táticas salvas</p>
                    <div className="mt-1.5 flex gap-1.5">
                      {planos.map(({ k, t }) => {
                        const igual = CHAVES.every((x) => draft[x] === t[x]);
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setDraft({ ...t })}
                            aria-pressed={igual}
                            className={`flex-1 rounded-xl border-[3px] border-[var(--ink)] px-2 py-1.5 text-sm font-extrabold ${igual ? "bg-[var(--sun)] text-[var(--ink)]" : "bg-white/10 hover:bg-white/20"}`}
                          >
                            Tática {"ABC"[k]}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1 text-[0.7rem] text-white/60">Só as instruções mudam: formação e jogadores seguem os de agora.</p>
                  </div>
                )}
                <p className="t-heading text-lg">Postura</p>
                <div className="mt-3 grid gap-2" role="radiogroup" aria-label="Postura">
                  {POSTURES.map((o, i) => (
                    <button
                      key={o.label}
                      type="button"
                      role="radio"
                      aria-checked={i === draft.posture}
                      onClick={() => setDraft({ ...draft, posture: i })}
                      className={`rounded-xl border-[3px] border-[var(--ink)] px-3 py-2 text-left ${i === draft.posture ? "bg-[var(--sun)] text-[var(--ink)]" : "bg-white/10 hover:bg-white/20"}`}
                    >
                      <span className="block font-extrabold">{o.label}</span>
                      <span className="block text-xs opacity-75">{o.hint}</span>
                    </button>
                  ))}
                </div>
                {(
                  [
                    ["Marcação", "marking", MARKINGS],
                    ["Passe", "passing", PASSES],
                    ["Linha defensiva", "line", LINES],
                    ["Jogo", "width", WIDTHS],
                    ["Ritmo", "tempo", TEMPOS],
                  ] as const
                ).map(([label, key, options]) => (
                  <div key={key} className="mt-4">
                    <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-white/60">{label}</p>
                    <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border-[3px] border-[var(--ink)] bg-black/25 p-1" role="radiogroup" aria-label={label}>
                      {options.map((o, k) => (
                        <button
                          key={o.label}
                          type="button"
                          role="radio"
                          aria-checked={k === draft[key]}
                          onClick={() => setDraft({ ...draft, [key]: k })}
                          className={`min-h-9 rounded-lg px-1 text-xs font-extrabold ${k === draft[key] ? "bg-[var(--sun)] text-[var(--ink)]" : "text-white/80 hover:bg-white/10"}`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="sticky -bottom-4 -mx-4 mt-4 flex gap-2 border-t-[3px] border-[var(--ink)] bg-[var(--night-2)] px-4 pb-4 pt-3">
                  <button type="button" onClick={() => setSheet(null)} className="btn btn-paper flex-1">
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={!diff.length}
                    onClick={() => {
                      add({ minute: tick + 1, team: meu, kind: "tactic", ...Object.fromEntries(diff.map((k) => [k, draft[k]])) });
                      setSheet(null);
                      setPlaying(true);
                    }}
                    className="btn btn-green flex-[2] disabled:opacity-50"
                  >
                    <Icon name="check" className="h-5 w-5" />
                    {diff.length ? "Salvar" : "Nada mudou"}
                  </button>
                </div>
              </>
            ) : sheet === "tatica" ? null : (
              <>
                <p className="t-heading text-lg">Substituição ({subs}/5)</p>
                <p className="mt-1 text-xs text-white/70">{subOut === null ? "Quem sai?" : "Quem entra?"}</p>
                <ul className="mt-3 grid gap-1.5">
                  {(subOut === null
                    ? campo.filter((f) => !f.out).map((f) => ({ card: f.card, role: f.role }))
                    : banco.map((b) => ({ card: b, role: campo.find((f) => f.card === subOut)!.role }))
                  ).map(({ card, role }) => {
                    const carta = eu.squad[card];
                    const lvl = fitLevel(carta, role);
                    return (
                      <li key={card}>
                        <button
                          type="button"
                          onClick={() => {
                            if (subOut === null) return setSubOut(card);
                            add({ minute: tick + 1, team: meu, kind: "sub", out: subOut, in: card });
                            setSubOut(null);
                            setSheet(null);
                            setPlaying(true);
                          }}
                          className="flex w-full items-center gap-3 rounded-xl border-[3px] border-[var(--ink)] bg-white/10 px-3 py-2 text-left hover:bg-white/20"
                        >
                          <span className="t-num w-9 rounded bg-[var(--ink)] py-0.5 text-center text-[0.65rem]">{subOut === null ? role : carta.position}</span>
                          <span className="flex-1 truncate font-bold">{carta.name}</span>
                          {subOut !== null && lvl !== "ok" && (
                            <span className={`rounded px-1 text-[0.6rem] font-extrabold ${lvl === "bad" ? "bg-[var(--red)]" : "bg-[var(--sun)] text-[var(--ink)]"}`}>
                              {lvl === "bad" ? "improvisado" : "adaptado"}
                            </span>
                          )}
                          <span className="t-num">{carta.overall}</span>
                        </button>
                      </li>
                    );
                  })}
                  {subOut !== null && banco.length === 0 && <li className="text-sm text-white/70">Sem reservas disponíveis.</li>}
                </ul>
                <button type="button" onClick={() => (setSheet(null), setSubOut(null))} className="btn btn-ghost mt-4 w-full">
                  Fechar
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* GOL! */}
      {flash && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <div className={`anim-pop rounded-[24px] border-[4px] border-[var(--ink)] px-8 py-4 text-center shadow-[0_8px_0_var(--ink)] ${flash.team === meu ? "bg-[var(--sun)]" : "bg-[var(--paper)]"}`}>
            <p className="t-display text-5xl text-[var(--ink)] [text-shadow:none]">GOOOL!</p>
            <p className="mt-1 font-extrabold text-[var(--ink)]">
              {flash.team !== undefined && flash.player !== undefined ? nomeDe(flash.team, flash.player) : ""} · {sigla(flash.team)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
