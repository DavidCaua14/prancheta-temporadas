"use client";

import { Icon } from "@/components/ui/Icon";
import type { Clube } from "@/lib/tp/data/pacote";
import { deDia, type Dia } from "@/lib/tp/save/formato";
import { proximoJogo, type EstadoCompeticao, type Jogo, type Linha, type Placar } from "@/lib/tp/temporada/motor";
import { EscudoClube } from "./EscudoClube";

const dataCurta = (d: Dia) => deDia(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }).replace(".", "");

/** Último jogo já disputado do clube, em qualquer competição. */
function ultimoJogo(es: EstadoCompeticao[], clube: number): { e: EstadoCompeticao; jogo: Jogo; placar: Placar } | null {
  let m: { e: EstadoCompeticao; jogo: Jogo; placar: Placar } | null = null;
  for (const e of es)
    for (const g of e.jogos) {
      const p = e.placares[g.i];
      if (p && (g.casa === clube || g.fora === clube) && (!m || g.data >= m.jogo.data)) m = { e, jogo: g, placar: p };
    }
  return m;
}

function Lado({ clube, destaque }: { clube?: Clube; destaque: boolean }) {
  if (!clube) return <span className="flex-1" />;
  return (
    <span className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
      <EscudoClube clube={clube} className="h-14 w-14" />
      <span className={`w-full truncate text-sm font-extrabold ${destaque ? "" : "opacity-75"}`}>{clube.nome}</span>
    </span>
  );
}

/** Próximo jogo, último resultado e tabela do grupo/liga do seu clube. */
export function Temporada({ es, clube, clubes }: { es: EstadoCompeticao[]; clube: number; clubes: Map<number, Clube> }) {
  const minha = es.find((e) => e.jogos.some((g) => g.casa === clube || g.fora === clube)) ?? null;
  const prox = proximoJogo(es, clube);
  const ult = ultimoJogo(es, clube);
  const tab = minha?.tabelas.find((t) => t.linhas.some((l) => l.clube === clube)) ?? minha?.tabelas[0];
  const meusConfrontos = (minha?.confrontos ?? []).filter((x) => x.a === clube || x.b === clube);
  const cf = meusConfrontos[meusConfrontos.length - 1];

  let resultado: { texto: string; cor: string } | null = null;
  if (ult) {
    const [a, b] = ult.placar;
    const meu = ult.jogo.casa === clube ? a - b : b - a;
    resultado = meu > 0 ? { texto: "Vitória", cor: "bg-[var(--grass)]" } : meu < 0 ? { texto: "Derrota", cor: "bg-[var(--red)] text-white" } : { texto: "Empate", cor: "bg-[var(--sun)]" };
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 [&>*]:min-w-0">
      {prox ? (
        <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-white p-3 shadow-[0_4px_0_var(--ink)]">
          <p className="text-center text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-60">
            Próximo jogo · {dataCurta(prox.jogo.data)} · {prox.comp.name}
          </p>
          <p className="text-center text-xs font-bold opacity-70">{prox.jogo.fase}</p>
          <div className="mt-2 flex items-center gap-2">
            <Lado clube={clubes.get(prox.jogo.casa)} destaque={prox.jogo.casa === clube} />
            <span className="t-display shrink-0 text-xl opacity-60">×</span>
            <Lado clube={clubes.get(prox.jogo.fora)} destaque={prox.jogo.fora === clube} />
          </div>
          <p className="mt-1 text-center text-xs font-extrabold">{prox.jogo.casa === clube ? "Em casa" : "Fora de casa"}</p>
        </div>
      ) : (
        <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--cream)] p-3 text-center text-sm font-bold">Seu clube não tem mais jogos nesta temporada.</div>
      )}

      {ult && resultado && (
        <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-60">
              Último jogo · {dataCurta(ult.jogo.data)} · {ult.jogo.fase}
            </p>
            <span className={`shrink-0 rounded-md border-2 border-[var(--ink)] px-2 text-xs font-extrabold ${resultado.cor}`}>{resultado.texto}</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Lado clube={clubes.get(ult.jogo.casa)} destaque={ult.jogo.casa === clube} />
            <span className="t-display shrink-0 text-3xl">
              {ult.placar[0]} <span className="opacity-40">×</span> {ult.placar[1]}
            </span>
            <Lado clube={clubes.get(ult.jogo.fora)} destaque={ult.jogo.fora === clube} />
          </div>
        </div>
      )}

      {cf && (
        <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-white p-3 text-sm">
          <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-60">{cf.fase}</p>
          <p className="mt-1 font-bold">
            {clubes.get(cf.a)?.nome} × {clubes.get(cf.b)?.nome}
            {cf.ida && ` · ida ${cf.ida[0]}–${cf.ida[1]}`}
            {cf.volta && ` · volta ${cf.volta[0]}–${cf.volta[1]}`}
          </p>
          {cf.vencedor && (
            <p className={`mt-1 font-extrabold ${cf.vencedor === clube ? "text-[var(--grass-2)]" : "text-[var(--red)]"}`}>
              {cf.vencedor === clube ? "Classificado!" : `Eliminado. Passou o ${clubes.get(cf.vencedor)?.nome}.`}
            </p>
          )}
        </div>
      )}

      {tab && <Tabela nome={tab.nome} linhas={tab.linhas} clube={clube} clubes={clubes} />}
    </div>
  );
}

export function Tabela({ nome, linhas, clube, clubes }: { nome: string; linhas: Linha[]; clube?: number; clubes: Map<number, Clube> }) {
  return (
    <div className="overflow-hidden rounded-2xl border-[3px] border-[var(--ink)] bg-white">
      <p className="border-b-[3px] border-[var(--ink)] bg-[var(--cream)] px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.12em]">{nome}</p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[0.65rem] font-extrabold uppercase opacity-60">
            <th className="w-7 py-1 text-right">#</th>
            <th className="py-1 pl-2 text-left">Clube</th>
            <th className="w-8 py-1">P</th>
            <th className="w-8 py-1">J</th>
            <th className="hidden w-8 py-1 min-[400px]:table-cell">V</th>
            <th className="w-9 py-1 pr-2">SG</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, k) => {
            const c = clubes.get(l.clube);
            return (
              <tr key={l.clube} className={`border-t-2 border-[var(--cream)] ${l.clube === clube ? "bg-[var(--sun)] font-extrabold" : ""}`}>
                <td className="py-1 text-right font-bold opacity-70">{k + 1}</td>
                <td className="max-w-0 py-1 pl-2">
                  <span className="flex items-center gap-1.5">
                    {c && <EscudoClube clube={c} className="h-5 w-5 shrink-0" />}
                    <span className="truncate font-bold">{c?.nome ?? "?"}</span>
                  </span>
                </td>
                <td className="py-1 text-center font-extrabold">{l.pts}</td>
                <td className="py-1 text-center">{l.j}</td>
                <td className="hidden py-1 text-center min-[400px]:table-cell">{l.v}</td>
                <td className="py-1 pr-2 text-center">{l.gp - l.gc}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Fim da temporada: campeões e o que aconteceu com o seu clube. */
export function FimDeTemporada({ es, clube, clubes }: { es: EstadoCompeticao[]; clube: number; clubes: Map<number, Clube> }) {
  const minha = es.find((e) => e.jogos.some((g) => g.casa === clube || g.fora === clube));
  const nome = (id?: number) => (id ? (clubes.get(id)?.nome ?? "?") : "—");
  let destino = "Terminou a temporada.";
  if (minha?.campeao === clube) destino = `Campeão da ${minha.comp.name}!`;
  else if (minha?.sobem.includes(clube)) destino = `Subiu! Acesso conquistado na ${minha.comp.name}.`;
  else if (minha?.descem.includes(clube)) destino = `Rebaixado na ${minha.comp.name}.`;
  return (
    <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--sun)] p-4 shadow-[0_4px_0_var(--ink)]">
      <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] opacity-70">Temporada encerrada</p>
      <p className="t-display mt-1 text-2xl">{destino}</p>
      <ul className="mt-3 grid gap-1 text-sm font-bold">
        {es.map((e) => (
          <li key={e.comp.id} className="flex items-center gap-2">
            <Icon name="trophy" className="h-4 w-4 shrink-0" />
            <span className="min-w-0 truncate">
              {e.comp.name}: {nome(e.campeao)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
