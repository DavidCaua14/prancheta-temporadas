"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MascotTipInline, MascotTipSide } from "@/components/game/MascotTip";
import { Icon } from "@/components/ui/Icon";
import { supabase } from "@/lib/supabase/cliente";
import { carregar, enviarAgora, salvarEscalacao, type Carregada } from "@/lib/tp/carreira";
import type { Jogador } from "@/lib/tp/data/pacote";
import { NOME_POSICAO, POSICOES } from "@/lib/tp/data/rate";
import { cargoAtual } from "@/lib/tp/save/formato";
import { AMPLITUDES, FORMACOES, INSTRUCOES, LINHAS, MARCACOES, PASSES, POSTURAS, RITMOS, efetivo, escalacaoValida, escalarAutomatico, forcaDaEscalacao, instrucaoAtual, lideres, nivelEncaixe, type Escalacao as Esc } from "@/lib/tp/tatica";
import { relatorioAdversario } from "@/lib/tp/relatorio";
import { RelatorioAdversario } from "./RelatorioAdversario";
import { Glossario } from "./Glossario";
import { Tutorial } from "./Tutorial";
import { carreiraNova } from "@/lib/tp/tutorial";
import { montarLiga, type Liga } from "@/lib/tp/temporada/mundo";
import { EscudoClube } from "./EscudoClube";
import { RostoJogador } from "./RostoJogador";
import { StatusJogador } from "./StatusJogador";
import { condicao, desfalque, textoMoral, TREINOS } from "@/lib/tp/fisico";
import { fisicoEm } from "@/lib/tp/estrutura";
import { estados, proximoJogo } from "@/lib/tp/temporada/motor";
import { AvisoFlutuante } from "./Feedback";

const COR = { ok: "bg-[var(--grass)]", adaptado: "bg-[var(--sun)]", ruim: "bg-[var(--red)] text-white" } as const;
const ANEL = { ok: "", adaptado: "outline outline-[3px] outline-[var(--sun)]", ruim: "outline outline-[3px] outline-[var(--red)]" } as const;
const curto = (nome: string) => (nome.length <= 11 ? nome : (nome.split(" ").find((p) => p.length > 2) ?? nome).slice(0, 11));

/** Escalação e tática: formação, titulares, reservas, instruções de equipe, capitão e batedores, táticas A/B/C e o relatório do adversário. */
export function Escalacao({ mascot }: { mascot: ReactNode }) {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [c, setC] = useState<Carregada>(null);
  const [liga, setLiga] = useState<Liga | null>(null);
  const [esc, setEsc] = useState<Esc | null>(null);
  const [planos, setPlanos] = useState<{ ativa: number; planos: (Esc | null)[] }>({ ativa: 0, planos: [null, null, null] });
  const [sel, setSel] = useState<number | null>(null); // vaga selecionada
  const [mudou, setMudou] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [retorno, setRetorno] = useState<{ t: string; erro?: boolean } | null>(null);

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
        const l = await montarLiga(r.save);
        if (!vivo) return;
        setUid(s.user.id);
        setC(r);
        setLiga(l);
        setEsc(l.escalacao ?? null);
        const t = r.save.taticas;
        setPlanos(t ? { ativa: t.ativa, planos: [0, 1, 2].map((k) => t.planos[k] ?? null) } : { ativa: 0, planos: [l.escalacao ?? null, null, null] });
      } catch {
        if (vivo) setErro("Não deu para abrir a escalação. Recarregue a página.");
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

  const meu = c ? cargoAtual(c.save)?.clube : undefined;
  const elenco = useMemo(() => (liga && meu ? (liga.elencos.get(meu) ?? []) : []), [liga, meu]);
  const porId = useMemo(() => new Map(elenco.map((j) => [j.id, j])), [elenco]);
  // próximo jogo: quem está lesionado ou suspenso para ele não pode ser escalado
  const es = useMemo(() => (liga && c ? estados({ ...liga.mundo, resultados: c.save.resultados }) : null), [liga, c]);
  const prox = useMemo(() => (es && meu ? proximoJogo(es, meu) : null), [es, meu]);
  const relatorio = useMemo(() => (c && liga && es && meu && prox && esc ? relatorioAdversario(c.save, liga, es, meu, prox, esc) : null), [c, liga, es, meu, prox, esc]);
  // vindo do card do próximo jogo (/escalacao#adversario): rola até o relatório quando ele aparece
  const temRelatorio = !!relatorio;
  useEffect(() => {
    if (!temRelatorio || window.location.hash !== "#adversario") return;
    // depois do primeiro pintar (o roteador do Next mexe na rolagem ao hidratar)
    const t = window.setTimeout(() => document.getElementById("adversario")?.scrollIntoView({ block: "start" }), 120);
    return () => window.clearTimeout(t);
  }, [temRelatorio]);

  if (!c || !liga || !esc || !meu) {
    return (
      <div className="flex flex-1 items-center justify-center">
        {erro ? <p className="panel max-w-sm p-5 text-center font-bold">{erro}</p> : <span className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--ink)] border-t-[var(--sun)]" aria-label="Carregando" />}
      </div>
    );
  }

  const clube = liga.clubes.get(meu)!;
  const f = FORMACOES[esc.formacao];
  const titulares = esc.xi.map((id) => porId.get(id));
  const forca = forcaDaEscalacao(f, titulares);
  const reservas = elenco.filter((j) => !esc.xi.includes(j.id)).sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || b.geral - a.geral);
  const vagaSel = sel !== null ? f.slots[sel] : null;
  const diaJogo = prox?.jogo.data ?? c.save.dia;
  const fis = fisicoEm(c.save, liga.clubes, diaJogo);
  const fora = (id: number) => desfalque(fis, id, diaJogo, prox?.comp.id);
  const amarelosDe = (id: number) => (prox ? (fis.jogadores[id]?.amarelos?.[prox.comp.id] ?? 0) : 0);
  const aptos = elenco.filter((j) => !fora(j.id));
  const titularesFora = esc.xi.filter((id) => fora(id)).map((id) => porId.get(id)?.nome).filter(Boolean);
  const lid = lideres(esc, porId, c.save.temporada);
  const preset = instrucaoAtual(esc);

  const mudar = (novo: Esc) => {
    setEsc(novo);
    setMudou(true);
    setAviso(null);
  };

  function tocarVaga(i: number) {
    if (sel === null) return setSel(i);
    if (sel === i) return setSel(null);
    const xi = [...esc!.xi];
    [xi[sel], xi[i]] = [xi[i], xi[sel]]; // troca de posição entre dois titulares
    mudar({ ...esc!, xi });
    setSel(null);
  }

  function tocarReserva(j: Jogador) {
    const d = fora(j.id);
    if (d) return setAviso(`${j.nome} não pode jogar o próximo jogo: ${d.motivo === "lesao" ? `lesionado (volta em ${d.dias} dia${d.dias > 1 ? "s" : ""})` : "suspenso"}.`);
    if (sel === null) return setAviso("Toque primeiro numa posição do campo, depois no reserva que vai entrar.");
    const xi = [...esc!.xi];
    xi[sel] = j.id;
    mudar({ ...esc!, xi });
    setSel(null);
  }

  function trocarFormacao(id: number) {
    // mantém quem já estava escalado, reposicionando pela escalação automática da nova formação
    const nova = FORMACOES[id];
    const atuais = esc!.xi.map((x) => porId.get(x)).filter((j): j is Jogador => !!j);
    const xi = escalarAutomatico(nova, atuais.length === nova.slots.length ? atuais : elenco);
    mudar({ ...esc!, formacao: id, xi });
    setSel(null);
  }

  function trocarPlano(k: number) {
    if (k === planos.ativa) return;
    const lista = [...planos.planos];
    lista[planos.ativa] = esc!;
    // tática vazia começa como cópia da atual
    const nova = lista[k] ? escalacaoValida(lista[k]!, elenco) : esc!;
    lista[k] = nova;
    setPlanos({ ativa: k, planos: lista });
    mudar(nova);
    setSel(null);
  }

  async function salvar() {
    if (!uid || !c || !liga || !esc) return;
    setSalvando(true);
    try {
      const lista = [...planos.planos];
      lista[planos.ativa] = esc;
      const r = await salvarEscalacao(uid, c.save, liga, esc, { ativa: planos.ativa, planos: lista });
      setC(r);
      setMudou(false);
      setAviso("Escalação salva! Ela vale a partir do próximo jogo.");
      setRetorno({ t: "Escalação salva! Ela vale a partir do próximo jogo." });
    } catch {
      setAviso("Não deu para salvar. Tente de novo.");
      setRetorno({ t: "Não deu para salvar a escalação. Tente de novo.", erro: true });
    }
    setSalvando(false);
  }

  const emJogo = !!c.save.partida;
  const dica = emJogo
    ? "Tem uma partida em andamento. Termine o jogo antes de mudar a escalação (dá para mexer no time dentro da partida)."
    : aviso ??
    (sel !== null
      ? `Escolha quem joga de ${NOME_POSICAO[vagaSel!.role].toLowerCase()}: toque num reserva, ou em outro titular para trocar de lugar.`
      : titularesFora.length
        ? `${titularesFora.join(", ")} não ${titularesFora.length > 1 ? "podem" : "pode"} jogar o próximo jogo (lesão ou suspensão). Se não trocar, o jogo escala outro no lugar.`
        : `Toque numa posição do campo para trocar o jogador. Moral do time: ${textoMoral(fis.moral).toLowerCase()} · treino ${TREINOS[fis.treino]?.nome.toLowerCase()}. O % é a condição física: cansado rende menos.`);

  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_280px] lg:pt-4">
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        <MascotTipInline mascot={mascot}>{dica}</MascotTipInline>

        <section className="overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
          <div className="flex items-center gap-3 border-b-[3px] border-[var(--ink)] p-4 sm:p-5">
            <EscudoClube clube={clube} className="h-12 w-12 shrink-0" />
            <div className="min-w-0 flex-1">
              <h1 className="t-heading truncate text-lg sm:text-xl">{clube.nome}</h1>
            </div>
            {emJogo ? (
              <Link href="/partida" className="btn btn-green shrink-0">
                Voltar à partida
              </Link>
            ) : (
              <button type="button" data-tut="salvar-escalacao" onClick={salvar} disabled={!mudou || salvando} className="btn btn-green shrink-0 disabled:opacity-60">
                {salvando ? "Salvando..." : mudou ? "Salvar" : "Salvo"}
              </button>
            )}
          </div>

          {/* táticas salvas */}
          <div className="flex items-center gap-1.5 border-b-[3px] border-[var(--ink)] bg-[var(--cream)] p-3" role="radiogroup" aria-label="Táticas salvas">
            <span className="mr-1 text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-60">Táticas</span>
            {[0, 1, 2].map((k) => {
              const p = k === planos.ativa ? esc : planos.planos[k];
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={k === planos.ativa}
                  disabled={emJogo}
                  onClick={() => trocarPlano(k)}
                  className={`min-w-0 flex-1 rounded-lg border-[3px] border-[var(--ink)] px-2 py-1 text-left disabled:opacity-60 ${k === planos.ativa ? "bg-[var(--sun)]" : "bg-white hover:bg-[var(--paper)]"}`}
                >
                  <span className="t-heading block text-sm">Tática {"ABC"[k]}</span>
                  <span className="block truncate text-[0.65rem] font-bold opacity-65">{p ? `${FORMACOES[p.formacao]?.name} · ${POSTURAS[p.postura]?.label}` : "vazia: copia a atual"}</span>
                </button>
              );
            })}
          </div>

          {/* formações */}
          <div className="flex gap-1.5 overflow-x-auto border-b-[3px] border-[var(--ink)] p-3" role="radiogroup" aria-label="Formação">
            {FORMACOES.map((x) => (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={esc.formacao === x.id}
                onClick={() => trocarFormacao(x.id)}
                className={`shrink-0 rounded-lg border-[3px] border-[var(--ink)] px-3 py-1 text-sm font-extrabold ${esc.formacao === x.id ? "bg-[var(--sun)]" : "bg-white hover:bg-[var(--cream)]"}`}
                title={x.nick}
              >
                {x.name}
              </button>
            ))}
          </div>

          <div className="grid gap-4 p-3 sm:p-5 md:grid-cols-[minmax(0,1fr)_14rem]">
            {/* campinho */}
            <div data-tut="campinho" className="pitch relative mx-auto aspect-[68/90] w-full max-w-[26rem] overflow-hidden rounded-2xl border-[3px] border-[var(--ink)]">
              <svg viewBox="0 0 68 90" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
                <g fill="none" stroke="#fff" strokeWidth="0.5" opacity="0.85">
                  <rect x="2" y="2" width="64" height="86" />
                  <line x1="2" y1="45" x2="66" y2="45" />
                  <circle cx="34" cy="45" r="7" />
                  <rect x="18" y="2" width="32" height="12" />
                  <rect x="18" y="76" width="32" height="12" />
                </g>
              </svg>
              {f.slots.map((s, i) => {
                const j = titulares[i];
                const nivel = j ? nivelEncaixe(j, s.role) : "ruim";
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => tocarVaga(i)}
                    aria-pressed={sel === i}
                    aria-label={`${NOME_POSICAO[s.role]}: ${j?.nome ?? "vazio"}`}
                    className="absolute flex w-[22%] -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                    style={{ left: `${s.spot[0]}%`, top: `${s.spot[1]}%` }}
                  >
                    <span className={`relative transition-transform ${sel === i ? "scale-110" : ""}`}>
                      {j ? (
                        <RostoJogador id={j.id} cor1={clube.cor1} cor2={clube.cor2} className={`h-10 w-10 bg-white sm:h-12 sm:w-12 ${sel === i ? "ring-4 ring-white" : ""}`} />
                      ) : (
                        <span className="t-heading grid h-10 w-10 place-items-center rounded-full border-2 border-[var(--ink)] bg-white sm:h-12 sm:w-12">?</span>
                      )}
                      <span className={`t-heading absolute -bottom-1 -right-2 grid h-5 min-w-5 place-items-center rounded-full border-2 border-[var(--ink)] px-0.5 text-[0.62rem] ${COR[nivel]} ${ANEL[nivel]}`}>{j ? efetivo(j, s.role) : "?"}</span>
                      {j && lid.capitao === j.id && (
                        <span title="Capitão" className="t-heading absolute -right-2 -top-1 grid h-5 w-5 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--sun)] text-[0.6rem]">
                          C
                        </span>
                      )}
                      {j && fora(j.id) && (
                        <span title={fora(j.id)!.motivo === "lesao" ? "Lesionado" : "Suspenso"} className={`absolute -left-2 -top-1 grid h-5 w-5 place-items-center rounded-full border-2 border-[var(--ink)] text-[0.6rem] font-extrabold ${fora(j.id)!.motivo === "lesao" ? "bg-[var(--red)] text-white" : "bg-[var(--sun)]"}`}>
                          {fora(j.id)!.motivo === "lesao" ? "✚" : "S"}
                        </span>
                      )}
                      {j && !fora(j.id) && condicao(fis, j.id) < 75 && (
                        <span title={`Cansado: ${condicao(fis, j.id)}%`} className="absolute -left-2 -top-1 rounded-full border-2 border-[var(--ink)] bg-[var(--orange)] px-0.5 text-[0.5rem] font-extrabold">
                          {condicao(fis, j.id)}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 max-w-full truncate rounded bg-[var(--ink)]/80 px-1 text-[0.6rem] font-extrabold text-white sm:text-[0.68rem]">
                      {s.role} · {j ? curto(j.nome) : "—"}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* força e tática */}
            <div className="grid content-start gap-3">
              <div className="rounded-xl border-[3px] border-[var(--ink)] bg-white p-3">
                <p className="flex items-center justify-between text-[0.65rem] font-extrabold uppercase tracking-[0.12em]">
                  <span className="opacity-60">Força do time</span>
                  <Glossario className="!h-6 !w-6 !text-xs" />
                </p>
                {(
                  [
                    ["DEF", forca.def],
                    ["MEI", forca.mei],
                    ["ATA", forca.ata],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="mt-1.5 flex items-center gap-2">
                    <span className="w-8 text-xs font-extrabold opacity-70">{k}</span>
                    <span className="h-3 flex-1 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--cream)]">
                      <span className="block h-full bg-[var(--grass)]" style={{ width: `${Math.min(100, (v / 90) * 100)}%` }} />
                    </span>
                    <span className="t-heading w-7 text-right text-sm">{v}</span>
                  </div>
                ))}
                <p className="mt-2 text-sm font-extrabold">Geral: {forca.geral}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  mudar({ ...esc, xi: escalarAutomatico(f, aptos) });
                  setSel(null);
                }}
                data-tut="escalar-melhores"
                className="btn btn-paper btn-sm"
              >
                <Icon name="dice" className="h-4 w-4" />
                Escalar os melhores
              </button>
              <div className="grid gap-2 rounded-xl border-[3px] border-[var(--ink)] bg-white p-3">
                <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-60">Capitão e batedores</p>
                {(
                  [
                    ["capitao", "Capitão", true],
                    ["penalti", "Pênalti", false],
                    ["falta", "Falta", false],
                    ["escanteio", "Escanteio", false],
                  ] as const
                ).map(([k, rotulo, comGoleiro]) => (
                  <label key={k} className="grid gap-0.5 text-xs font-extrabold">
                    {rotulo}
                    <select
                      value={esc[k] && esc.xi.includes(esc[k]!) ? esc[k] : 0}
                      onChange={(ev) => {
                        const v = +ev.target.value;
                        const novo = { ...esc };
                        if (v) novo[k] = v;
                        else delete novo[k];
                        mudar(novo);
                      }}
                      className="w-full min-w-0 rounded-lg border-2 border-[var(--ink)] bg-[var(--cream)] px-2 py-1 text-sm font-bold"
                    >
                      <option value={0}>Automático · {curto(porId.get(lid[k])?.nome ?? "—")}</option>
                      {titulares
                        .filter((j): j is Jogador => !!j && (comGoleiro || j.posicao !== "GOL"))
                        .map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.posicao} · {j.nome}
                          </option>
                        ))}
                    </select>
                  </label>
                ))}
                <p className="text-[0.7rem] leading-snug opacity-65">Capitão em campo segura os nervos (menos cartão). Bom batedor de falta arrisca o chute direto; bom cobrador de escanteio acha mais cabeçadas.</p>
              </div>
            </div>
          </div>

          {/* instruções de equipe */}
          <div data-tut="instrucoes" className="border-t-[3px] border-[var(--ink)] p-3 sm:p-5">
            <p className="text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">Instruções de equipe</p>
            <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Instruções prontas">
              {INSTRUCOES.map((x, i) => (
                <button
                  key={x.nome}
                  type="button"
                  role="radio"
                  aria-checked={preset === i}
                  title={x.texto}
                  onClick={() => mudar({ ...esc, ...x.campos })}
                  className={`rounded-full border-2 border-[var(--ink)] px-3 py-1 text-xs font-extrabold ${preset === i ? "bg-[var(--sun)]" : "bg-white hover:bg-[var(--cream)]"}`}
                >
                  {x.nome}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs font-bold opacity-65">{preset !== null ? INSTRUCOES[preset].texto : "Tática personalizada."}</p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Opcoes rotulo="Postura" opcoes={POSTURAS} valor={esc.postura} onChange={(v) => mudar({ ...esc, postura: v })} />
              <Opcoes rotulo="Marcação" opcoes={MARCACOES} valor={esc.marcacao} onChange={(v) => mudar({ ...esc, marcacao: v })} />
              <Opcoes rotulo="Passe" opcoes={PASSES} valor={esc.passe ?? 1} onChange={(v) => mudar({ ...esc, passe: v })} />
              <Opcoes rotulo="Linha defensiva" opcoes={LINHAS} valor={esc.linha ?? 1} onChange={(v) => mudar({ ...esc, linha: v })} />
              <Opcoes rotulo="Jogo" opcoes={AMPLITUDES} valor={esc.amplitude ?? 1} onChange={(v) => mudar({ ...esc, amplitude: v })} />
              <Opcoes rotulo="Ritmo" opcoes={RITMOS} valor={esc.ritmo} onChange={(v) => mudar({ ...esc, ritmo: v })} />
            </div>
          </div>

          {/* reservas */}
          <div className="border-t-[3px] border-[var(--ink)]">
            <p className="px-4 pt-3 text-xs font-extrabold uppercase tracking-[0.12em] opacity-60 sm:px-5">
              Reservas {vagaSel ? `· rendimento como ${NOME_POSICAO[vagaSel.role].toLowerCase()}` : ""}
            </p>
            <ul className="mt-1 divide-y-2 divide-[var(--cream)]">
              {reservas.map((j) => {
                const nivel = vagaSel ? nivelEncaixe(j, vagaSel.role) : null;
                return (
                  <li key={j.id}>
                    <button type="button" onClick={() => tocarReserva(j)} className="flex w-full min-w-0 items-center gap-3 px-4 py-2 text-left hover:bg-[var(--cream)] sm:px-5">
                      <span className="w-10 shrink-0 rounded-md border-2 border-[var(--ink)] bg-[var(--cream)] py-0.5 text-center text-xs font-extrabold">{j.posicao}</span>
                      <RostoJogador id={j.id} cor1={clube.cor1} cor2={clube.cor2} className="h-9 w-9 shrink-0" />
                      <span className={`min-w-0 flex-1 truncate font-bold ${fora(j.id) ? "opacity-50" : ""}`}>{j.nome}</span>
                      <StatusJogador cond={condicao(fis, j.id)} fora={fora(j.id)} amarelos={amarelosDe(j.id)} />
                      {vagaSel && nivel && <span className={`t-heading w-10 shrink-0 rounded-md border-2 border-[var(--ink)] text-center text-sm ${COR[nivel]}`}>{efetivo(j, vagaSel.role)}</span>}
                      <span className="t-heading w-10 shrink-0 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{j.geral}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {relatorio && <RelatorioAdversario r={relatorio} />}
      </div>

      <MascotTipSide mascot={mascot}>{dica}</MascotTipSide>
      <AvisoFlutuante texto={retorno?.t ?? null} tipo={retorno?.erro ? "erro" : "ok"} onFechar={() => setRetorno(null)} />
      <Tutorial uid={uid} pagina="escalacao" nova={carreiraNova(c.save)} />
    </div>
  );
}

function Opcoes({ rotulo, opcoes, valor, onChange }: { rotulo: string; opcoes: readonly { label: string; hint: string }[]; valor: number; onChange: (v: number) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-60">{rotulo}</legend>
      <div className="mt-1 flex flex-wrap gap-1" role="radiogroup" aria-label={rotulo}>
        {opcoes.map((o, i) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={valor === i}
            onClick={() => onChange(i)}
            className={`rounded-lg border-2 border-[var(--ink)] px-2 py-1 text-xs font-extrabold ${valor === i ? "bg-[var(--sun)]" : "bg-white hover:bg-[var(--cream)]"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs leading-snug opacity-65">{opcoes[valor]?.hint}</p>
    </fieldset>
  );
}
