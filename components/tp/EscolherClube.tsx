"use client";
/* eslint-disable @next/next/no-img-element -- arte já otimizada em WebP */

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MascotTipInline, MascotTipSide } from "@/components/game/MascotTip";
import { AvatarSvg } from "@/components/tecnico/AvatarSvg";
import { Icon } from "@/components/ui/Icon";
import { ONLINE_URL } from "@/lib/clubs";
import { supabase } from "@/lib/supabase/cliente";
import { novaCarreira, resumir, salvar, temCarreira } from "@/lib/tp/carreira";
import { estrelas, expectativa, orcamentoMensal, reais } from "@/lib/tp/clube";
import { carregarClubes, carregarIndice, carregarJogadores, type Clube, type Competicao } from "@/lib/tp/data/pacote";
import { RASCUNHO_TECNICO, validarTecnico, type NovoTecnico } from "@/lib/tp/tecnico";
import { EscudoClube } from "./EscudoClube";

type Ordem = "fortes" | "fracos" | "nome";

/** Escolha do primeiro clube: só divisões baixas (spec, seção 10.1). Hoje: Série D do Brasil. */
export function EscolherClube({ mascot }: { mascot: ReactNode }) {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [tecnico, setTecnico] = useState<NovoTecnico | null>(null);
  const [clubes, setClubes] = useState<Clube[]>([]);
  const [comp, setComp] = useState<Competicao | null>(null);
  const [temporada, setTemporada] = useState(0);
  const [erro, setErro] = useState<string | null>(null);

  const [busca, setBusca] = useState("");
  const [uf, setUf] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("fortes");
  const [escolhido, setEscolhido] = useState<Clube | null>(null);
  const [assinando, setAssinando] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data } = await supabase().auth.getSession();
      const s = data.session;
      if (!vivo) return;
      if (!s) return router.replace("/entrar");
      let t: NovoTecnico | null = null;
      try {
        t = validarTecnico(JSON.parse(localStorage.getItem(RASCUNHO_TECNICO) ?? "null"));
      } catch {}
      try {
        if (await temCarreira(s.user.id)) return router.replace("/carreira");
      } catch {
        // sem conexão: segue; o save fica no aparelho e sobe depois
      }
      if (!t) return router.replace("/tecnico/novo");
      try {
        const [indice, lista, jogadores] = await Promise.all([carregarIndice(), carregarClubes("br"), carregarJogadores("br")]);
        // só dá para começar em clube com elenco real cadastrado
        const comElenco = new Set(jogadores.map((j) => j.clube));
        if (!vivo) return;
        const serieD = indice.competitions.find((c) => c.id === "br-d") ?? null;
        setComp(serieD);
        setTemporada(indice.season);
        setClubes(lista.filter((c) => c.competicao === "br-d" && comElenco.has(c.id)));
      } catch {
        if (vivo) setErro("Não deu para carregar os clubes. Confira a internet e recarregue a página.");
      }
      if (!vivo) return;
      setUid(s.user.id);
      setTecnico(t);
    })();
    return () => {
      vivo = false;
    };
  }, [router]);

  const ufs = useMemo(() => [...new Set(clubes.map((c) => c.uf))].sort(), [clubes]);

  const lista = useMemo(() => {
    const q = busca
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .trim();
    const norm = (s: string) =>
      s
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();
    const l = clubes.filter((c) => (!uf || c.uf === uf) && (!q || norm(`${c.nome} ${c.cidade}`).includes(q)));
    return l.sort((a, b) =>
      ordem === "nome" ? a.nome.localeCompare(b.nome, "pt") : ordem === "fortes" ? b.reputacao - a.reputacao || a.nome.localeCompare(b.nome, "pt") : a.reputacao - b.reputacao || a.nome.localeCompare(b.nome, "pt"),
    );
  }, [clubes, busca, uf, ordem]);

  async function assinar() {
    if (!uid || !tecnico || !escolhido || !comp) return;
    setAssinando(true);
    setErro(null);
    try {
      const save = novaCarreira(tecnico, escolhido, temporada);
      await salvar(uid, save, resumir(save, new Map([[escolhido.id, escolhido]]), new Map([[comp.id, comp]])));
      try {
        localStorage.removeItem(RASCUNHO_TECNICO);
      } catch {}
      router.replace("/carreira");
    } catch {
      setAssinando(false);
      setErro("Não deu para salvar a carreira neste aparelho. Tente de novo.");
    }
  }

  const dica = escolhido
    ? `${escolhido.nome}! Objetivo da diretoria: ${expectativa(escolhido).texto}. Bora assinar?`
    : "Todo técnico começa por baixo. Escolha um clube da Série D para começar sua carreira.";

  if (!tecnico && !erro) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <span className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--ink)] border-t-[var(--sun)]" aria-label="Carregando" />
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_280px] lg:pt-4">
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        <MascotTipInline mascot={mascot} step="Primeiro clube">
          {dica}
        </MascotTipInline>

        <section className="overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
          <div className="relative h-24 border-b-[3px] border-[var(--ink)] sm:h-28">
            <img src="/art/banner-login-temporadas.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_30%]" />
            <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 sm:inset-x-5">
              <span className="tag !mt-0 !bg-white">
                {comp?.name ?? "Série D"} {temporada || ""}
              </span>
              <span className="tag !mt-0 !bg-white">{clubes.length} clubes</span>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            <h1 className="t-heading text-2xl">Onde sua carreira começa?</h1>

            <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_9rem]">
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar clube ou cidade"
                aria-label="Buscar clube ou cidade"
                className="h-11 w-full min-w-0 rounded-xl border-[3px] border-[var(--ink)] bg-white px-4 font-bold outline-none focus:shadow-[0_0_0_3px_var(--sky)]"
              />
              <select
                value={uf}
                onChange={(e) => setUf(e.target.value)}
                aria-label="Estado"
                className="h-11 w-full rounded-xl border-[3px] border-[var(--ink)] bg-white px-3 font-bold outline-none focus:shadow-[0_0_0_3px_var(--sky)]"
              >
                <option value="">Todos os estados</option>
                {ufs.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Ordenar">
              {(
                [
                  ["fortes", "Mais fortes"],
                  ["fracos", "Mais fracos"],
                  ["nome", "A–Z"],
                ] as const
              ).map(([id, rot]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={ordem === id}
                  onClick={() => setOrdem(id)}
                  className={`rounded-lg border-[3px] border-[var(--ink)] px-3 py-1 text-xs font-extrabold ${ordem === id ? "bg-[var(--sun)]" : "bg-white hover:bg-[var(--cream)]"}`}
                >
                  {rot}
                </button>
              ))}
            </div>

            {erro && (
              <p role="alert" className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[#ffe0e0] px-4 py-2.5 text-sm font-bold">
                {erro}
              </p>
            )}

            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {lista.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setEscolhido(c)}
                    className="flex w-full min-w-0 items-center gap-3 rounded-xl border-[3px] border-[var(--ink)] bg-white p-2.5 text-left transition-transform hover:bg-[var(--cream)] active:translate-y-0.5"
                  >
                    <EscudoClube clube={c} className="h-12 w-12 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="t-heading block truncate text-base">{c.nome}</span>
                      <span className="block truncate text-xs font-bold opacity-65">
                        {c.cidade} · {c.uf}
                      </span>
                      <Estrelas n={estrelas(c)} />
                    </span>
                    <Icon name="chevron-right" className="h-5 w-5 shrink-0 opacity-50" />
                  </button>
                </li>
              ))}
            </ul>
            {lista.length === 0 && !erro && <p className="mt-6 text-center font-bold opacity-60">Nenhum clube encontrado.</p>}

            <a
              href={ONLINE_URL("loading")}
              className="mt-6 flex items-center gap-3 rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--hot)] p-3 text-white shadow-[0_4px_0_var(--ink)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_var(--ink)]"
            >
              <img src="/art/icon-pvp.webp" alt="" className="h-11 w-11 shrink-0 object-contain" />
              <span className="min-w-0 flex-1">
                <span className="t-heading block text-sm">Sabia que no Prancheta Online...</span>
                <span className="block text-xs font-bold text-white/85">o adversário é outro técnico de verdade, mexendo no time ao vivo?</span>
              </span>
              <Icon name="chevron-right" className="h-5 w-5 shrink-0" />
            </a>
          </div>
        </section>

        <p className="mt-5 text-center">
          <button type="button" onClick={() => router.push("/tecnico/novo")} className="text-sm font-bold text-white/70 underline-offset-4 hover:text-white hover:underline">
            <Icon name="back" className="mr-1 inline h-4 w-4 align-[-3px]" />
            Voltar ao técnico
          </button>
        </p>
      </div>

      <MascotTipSide mascot={mascot} step="Primeiro clube">
        {dica}
      </MascotTipSide>

      {escolhido && tecnico && (
        <Contrato clube={escolhido} comp={comp} tecnico={tecnico} assinando={assinando} erro={erro} onAssinar={assinar} onFechar={() => !assinando && setEscolhido(null)} />
      )}
    </div>
  );
}

function Estrelas({ n }: { n: number }) {
  return (
    <span className="mt-0.5 flex gap-0.5" aria-label={`Força ${n} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" className={`h-3.5 w-3.5 ${i <= n ? "text-[var(--sun-2)]" : "text-[var(--ink)] opacity-15"}`} />
      ))}
    </span>
  );
}

function Contrato({
  clube,
  comp,
  tecnico,
  assinando,
  erro,
  onAssinar,
  onFechar,
}: {
  clube: Clube;
  comp: Competicao | null;
  tecnico: NovoTecnico;
  assinando: boolean;
  erro: string | null;
  onAssinar: () => void;
  onFechar: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onFechar]);

  const meta = expectativa(clube);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(27,16,56,0.6)] p-3 sm:items-center" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contrato-titulo"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[0_6px_0_var(--ink)]"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="tag !mt-0">Proposta de contrato</span>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded-lg p-1 hover:bg-[var(--cream)]">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-4">
          <EscudoClube clube={clube} tamanho={128} className="h-20 w-20 shrink-0" />
          <div className="min-w-0">
            <h2 id="contrato-titulo" className="t-display truncate text-2xl">
              {clube.nome}
            </h2>
            <p className="text-sm font-bold opacity-70">
              {clube.cidade} · {clube.uf}
            </p>
            <Estrelas n={estrelas(clube)} />
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
          {[
            ["Divisão", comp?.name ?? "Série D"],
            ["Estádio", clube.capacidade ? `${clube.estadio} (${clube.capacidade.toLocaleString("pt-BR")})` : clube.estadio],
            ["Folha salarial", `${reais(orcamentoMensal(clube))}/mês`],
            ["Reputação do clube", String(clube.reputacao)],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0 rounded-xl bg-[var(--cream)] px-3 py-2">
              <dt className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-55">{k}</dt>
              <dd className="truncate font-extrabold" title={v}>
                {v}
              </dd>
            </div>
          ))}
        </dl>

        <div className={`mt-3 rounded-xl border-[3px] border-[var(--ink)] px-3 py-2 ${meta.nivel === 2 ? "bg-[var(--sun)]" : meta.nivel === 1 ? "bg-[var(--sky)]" : "bg-[var(--grass)]"}`}>
          <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-70">Objetivo da diretoria</p>
          <p className="t-heading text-lg">{meta.texto}</p>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-xl bg-[var(--cream)] p-2">
          <AvatarSvg avatar={tecnico.avatar} className="h-12 w-12 shrink-0" />
          <p className="min-w-0 text-sm font-semibold leading-snug">
            <strong>{tecnico.nome}</strong> assina por 1 temporada como técnico do {clube.nome}.
          </p>
        </div>

        {erro && (
          <p role="alert" className="mt-3 rounded-xl border-[3px] border-[var(--ink)] bg-[#ffe0e0] px-4 py-2.5 text-sm font-bold">
            {erro}
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <button type="button" onClick={onFechar} disabled={assinando} className="btn btn-paper">
            Ver outros
          </button>
          <button type="button" onClick={onAssinar} disabled={assinando} className="btn btn-green btn-lg">
            {!assinando && <Icon name="whistle" className="h-5 w-5" />}
            {assinando ? "Assinando..." : "Assinar contrato"}
          </button>
        </div>
      </div>
    </div>
  );
}
