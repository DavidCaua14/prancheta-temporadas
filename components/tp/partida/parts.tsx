"use client";

import { memo, useState, type ReactNode } from "react";
import { EscudoClube } from "@/components/tp/EscudoClube";
import { EventIcon, Icon } from "@/components/ui/Icon";
import type { Clube } from "@/lib/tp/data/pacote";
import type { MatchEvent } from "@/lib/tp/sim/engine";

export function clockText(e: { minute: number; extra?: number }) {
  return e.extra ? `${e.minute}+${e.extra}'` : `${e.minute}'`;
}

/** Minuto do relógio para um "tique" do motor (com acréscimos: 45+2', 90+3'). */
export function tickClock(tick: number, secondHalfTick: number, length: number) {
  const extra1 = secondHalfTick - 46;
  const t = Math.max(0, Math.min(length, Math.floor(tick)));
  if (t <= 45 + extra1) return t <= 45 ? `${t}'` : `45+${t - 45}'`;
  const m = t - extra1;
  return m <= 90 ? `${m}'` : `90+${m - 90}'`;
}

export function liveStats(events: MatchEvent[]) {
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

type Crest = Pick<Clube, "nome" | "sigla" | "cor1" | "cor2" | "escudo">;
type Side = { name: string; tag: string; crest: Crest };

export function Scoreboard({
  home,
  away,
  score,
  status,
  left,
  progress,
}: {
  home: Side;
  away: Side;
  score: [number, number];
  status: ReactNode;
  left?: ReactNode;
  progress?: number;
}) {
  return (
    <header className="sticky top-0 z-30 border-b-[3px] border-[var(--ink)] bg-[var(--night-2)]">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-2 sm:px-6">
        {left}
        <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2">
          <div className="flex min-w-0 items-center justify-end gap-1.5 sm:gap-2">
            <span className="truncate text-right text-sm font-extrabold text-white sm:text-base">
              <span className="whitespace-nowrap sm:hidden">{home.tag}</span>
              <span className="hidden sm:inline">{home.name}</span>
            </span>
            <EscudoClube clube={home.crest} className="h-8 w-8 shrink-0 sm:h-10 sm:w-10" />
          </div>
          <div className="flex flex-col items-center">
            <span className="t-num whitespace-nowrap rounded-lg bg-[var(--ink)] px-2 py-0.5 text-xl leading-tight text-white sm:px-3 sm:text-3xl" aria-live="polite">
              {score[0]}
              <span className="mx-1 text-[var(--sun)] sm:mx-1.5">×</span>
              {score[1]}
            </span>
            <span className="t-num mt-0.5 text-xs text-[var(--sun)]">{status}</span>
          </div>
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <EscudoClube clube={away.crest} className="h-8 w-8 shrink-0 sm:h-10 sm:w-10" />
            <span className="truncate text-sm font-extrabold text-white sm:text-base">
              <span className="whitespace-nowrap sm:hidden">{away.tag}</span>
              <span className="hidden sm:inline">{away.name}</span>
            </span>
          </div>
        </div>
      </div>
      {progress !== undefined && (
        <div className="h-1.5 bg-black/30">
          <div className="h-full bg-[var(--grass)] transition-[width] duration-500" style={{ width: `${Math.min(100, progress * 100)}%` }} />
        </div>
      )}
    </header>
  );
}

/** Time na narração: escudo + sigla (padrão do jogo em toda lista de lances). */
export type FeedTeam = { tag: string; crest: Crest };

/**
 * Narração lance a lance, no estilo dos manager clássicos: o lance mais novo
 * em cima. Cada lance de um time mostra o escudo e a sigla de quem fez a
 * jogada; lances neutros (apito, intervalo) deixam o espaço vazio.
 *
 * Leve: recebe os lances em ordem (do 1º ao último) e cada linha tem chave
 * fixa (a posição do lance na partida), então um lance novo desenha UMA linha
 * — as outras não mudam. Mostra os 40 mais recentes; o resto num toque.
 */
type FeedProps = { events: MatchEvent[]; teams: [FeedTeam, FeedTeam]; mine?: 0 | 1 };

const FEED_LIMIT = 40;

const FeedRow = memo(function FeedRow({ e, team, good }: { e: MatchEvent; team: FeedTeam | null; good: boolean }) {
  const goal = e.type === "goal" || e.type === "penalty_goal";
  return (
    <li
      className={`flex items-start gap-2 border-b border-[var(--ink)]/10 px-3 py-2 text-sm last:border-0 sm:gap-3 sm:px-4 ${
        goal ? (good ? "bg-[var(--grass)]/30 font-extrabold" : "bg-[var(--red)]/15 font-extrabold") : e.type === "halftime" || e.type === "fulltime" ? "bg-[var(--cream)] font-bold" : ""
      }`}
    >
      <span className="t-num w-9 shrink-0 text-[var(--hot)] sm:w-11">{e.type === "kickoff" && e.tick === 0 ? "" : clockText(e)}</span>
      {team ? <EscudoClube clube={team.crest} className="-my-0.5 h-6 w-[22px] shrink-0" /> : <span className="w-[22px] shrink-0" aria-hidden />}
      <EventIcon type={e.type} className="mt-px h-[18px] w-[18px] shrink-0" />
      <span className="min-w-0 flex-1">
        {team && <span className={`mr-1.5 rounded px-1 text-[0.62rem] font-extrabold ${e.team === 0 ? "bg-[var(--sky)]" : "bg-[var(--hot)] text-white"}`}>{team.tag}</span>}
        {goal && e.score && <span className="t-num mr-1.5">{e.score[0]}×{e.score[1]}</span>}
        {e.text}
      </span>
    </li>
  );
});

export const Feed = memo(function Feed({ events, teams, mine }: FeedProps) {
  const [all, setAll] = useState(false);
  const from = all ? 0 : Math.max(0, events.length - FEED_LIMIT);
  const rows: number[] = [];
  for (let i = events.length - 1; i >= from; i--) rows.push(i);
  return (
    <ol className="overflow-hidden rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_5px_0_var(--ink)]" aria-label="Narração">
      {events.length === 0 && <li className="px-4 py-6 text-center text-sm opacity-60">A narração aparece aqui, lance a lance.</li>}
      {rows.map((i) => {
        const e = events[i];
        return <FeedRow key={i} e={e} team={e.team === undefined ? null : teams[e.team]} good={mine === undefined ? e.team === 0 : e.team === mine} />;
      })}
      {from > 0 && (
        <li>
          <button type="button" onClick={() => setAll(true)} className="w-full px-4 py-2.5 text-center text-sm font-extrabold text-[var(--hot)] hover:bg-[var(--ink)]/5">
            Ver os {from} lances anteriores
          </button>
        </li>
      )}
    </ol>
  );
});

type StatRows = [string, string | number, string | number][];
export const StatsPanel = memo(function StatsPanel({ rows }: { rows: StatRows }) {
  return (
    <div className="rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--night-2)] p-4 text-white shadow-[0_5px_0_var(--ink)]">
      <p className="t-heading mb-3">Estatísticas</p>
      {rows.map(([label, a, b]) => (
        <div key={label} className="grid grid-cols-[3rem_1fr_3rem] items-center border-b border-white/10 py-1.5 text-sm last:border-0">
          <span className="t-num">{a}</span>
          <span className="text-center text-xs font-bold text-white/60">{label}</span>
          <span className="t-num text-right">{b}</span>
        </div>
      ))}
    </div>
  );
}, (a, b) => a.rows.length === b.rows.length && a.rows.every((r, i) => r[0] === b.rows[i][0] && r[1] === b.rows[i][1] && r[2] === b.rows[i][2]));

/** Botão quadrado só com ícone (barras de controle no celular). */
export function IconButton({
  icon,
  label,
  onClick,
  disabled,
  tone = "paper",
  showLabel = false,
}: {
  icon: Parameters<typeof Icon>[0]["name"];
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "paper" | "green" | "ghost";
  showLabel?: boolean;
}) {
  const tones = {
    paper: "bg-[var(--paper)] text-[var(--ink)] border-[var(--ink)] shadow-[0_3px_0_var(--ink)]",
    green: "bg-[var(--grass)] text-[var(--ink)] border-[var(--ink)] shadow-[0_3px_0_var(--ink)]",
    ghost: "bg-transparent text-white border-white/35",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border-[3px] px-2.5 text-sm font-extrabold transition-transform active:translate-y-0.5 disabled:opacity-45 ${tones[tone]}`}
    >
      <Icon name={icon} className="h-5 w-5" />
      {showLabel && <span className="hidden sm:inline">{label}</span>}
    </button>
  );
}
