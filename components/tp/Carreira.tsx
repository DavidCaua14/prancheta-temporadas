"use client";
/* eslint-disable @next/next/no-img-element -- arte já otimizada em WebP */

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { MascotTipInline, MascotTipSide } from "@/components/game/MascotTip";
import { AvatarSvg } from "@/components/tecnico/AvatarSvg";
import { Icon } from "@/components/ui/Icon";
import { ONLINE_URL } from "@/lib/clubs";
import { supabase } from "@/lib/supabase/cliente";
import { sair } from "@/lib/supabase/conta";
import { carregar, resolverConflito, type Carregada, type EstadoNuvem } from "@/lib/tp/carreira";
import { estrelas, expectativa } from "@/lib/tp/clube";
import { carregarClubes, carregarIndice, carregarJogadores, type Clube, type Jogador } from "@/lib/tp/data/pacote";
import { NOME_POSICAO, POSICOES, idadeEm } from "@/lib/tp/data/rate";
import { ATRIBUTOS_TECNICO, cargoAtual, deDia } from "@/lib/tp/save/formato";
import { ESTILOS, pais, seloReputacao } from "@/lib/tp/tecnico";
import { EscudoClube } from "./EscudoClube";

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

  // clube atual, do pacote de dados da carreira
  useEffect(() => {
    if (!c) return;
    const cargo = cargoAtual(c.save);
    if (!cargo) return;
    Promise.all([carregarIndice(c.save.pacote), carregarClubes("br", c.save.pacote), carregarJogadores("br", c.save.pacote)])
      .then(([indice, lista, jogadores]) => {
        const cl = lista.find((x) => x.id === cargo.clube) ?? null;
        setClube(cl);
        setDivisao(indice.competitions.find((x) => x.id === cl?.competicao)?.name ?? "");
        setElenco(
          jogadores
            .filter((j) => j.clube === cargo.clube)
            .sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || b.geral - a.geral),
        );
      })
      .catch(() => {});
  }, [c]);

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
  const dica = clube
    ? `Bem-vindo ao ${clube.nome}, professor! Objetivo da diretoria: ${expectativa(clube).texto}. A pré-temporada começa já já.`
    : "Carregando o vestiário...";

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
                  ["Objetivo", clube ? expectativa(clube).texto : "—"],
                  ["Elenco", clube ? `${"★".repeat(estrelas(clube))}${"☆".repeat(5 - estrelas(clube))}` : "—"],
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

              <button type="button" disabled className="btn btn-green btn-lg mt-5 w-full disabled:opacity-70">
                <Icon name="play" className="h-5 w-5" />
                Continuar
              </button>
              <p className="mt-2 text-center text-xs font-bold opacity-60">Elenco, partidas e calendário chegam nas próximas etapas.</p>
            </div>
          </div>
        </section>

        {/* elenco */}
        <section className="mt-5 overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
          <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--ink)] px-4 py-3 sm:px-6">
            <h2 className="t-heading text-xl">Elenco</h2>
            {elenco && elenco.length > 0 && <span className="tag !mt-0">{elenco.length} jogadores</span>}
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
                  <span className="t-heading w-10 shrink-0 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{j.geral}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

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
