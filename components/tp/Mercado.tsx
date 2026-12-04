"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MascotTipInline, MascotTipSide } from "@/components/game/MascotTip";
import { Icon } from "@/components/ui/Icon";
import { supabase } from "@/lib/supabase/cliente";
import { PartidaEmAndamento, carregar, contratar, decidir, enviarAgora, observar, pegarEmprestado, type Carregada } from "@/lib/tp/carreira";
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { NOME_POSICAO, POSICOES, idadeEm, type Posicao } from "@/lib/tp/data/rate";
import { DESCONTO_PROMESSA, estrelas, olheiroDe } from "@/lib/tp/contratos";
import { janelaAberta, pedidoDoClube, proximaJanela, reais, responderOferta, respostaDoJogador, valorDeMercado, type Resposta, type RespostaJogador } from "@/lib/tp/mercado";
import { cargoAtual, deDia } from "@/lib/tp/save/formato";
import { MORAL_RECUSA_EXTERIOR, propostasRecebidas, type PropostaRecebida } from "@/lib/tp/vendas";
import { motivoSemEmprestimo, pedidoEmprestimo } from "@/lib/tp/emprestimos";
import { ACAO, LIMITE_ELENCO, LIVRE, type JogadorNoAno } from "@/lib/tp/temporada/elencos";
import { montarLiga, type Liga } from "@/lib/tp/temporada/mundo";
import { estados } from "@/lib/tp/temporada/motor";
import { dinheiro, limites, livroCaixa } from "@/lib/tp/financas";
import { EscudoClube } from "./EscudoClube";
import { RostoJogador } from "./RostoJogador";
import { PromoSlot } from "./promo/PromoSlot";
import { AvisoFlutuante } from "./Feedback";

const POR_PAGINA = 40;

/** Mercado: buscar jogadores, negociar com o clube dono e acertar o salário com o jogador. */
export function Mercado({ mascot }: { mascot: ReactNode }) {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [c, setC] = useState<Carregada>(null);
  const [liga, setLiga] = useState<Liga | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const [busca, setBusca] = useState("");
  const [pos, setPos] = useState<Posicao | "">("");
  const [soLivres, setSoLivres] = useState(false);
  const [cabe, setCabe] = useState(true);
  const [limite, setLimite] = useState(POR_PAGINA);
  const [alvo, setAlvo] = useState<JogadorNoAno | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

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
        setLiga(await montarLiga(r.save));
      } catch {
        if (vivo) setErro("Não deu para abrir o mercado. Recarregue a página.");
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
  const meuClube = meu && liga ? liga.clubes.get(meu) : undefined;
  // verba e folha: o que a diretoria libera, limitado pelo dinheiro em caixa (no vermelho, a folha não cresce)
  const livro = useMemo(() => (c && liga ? livroCaixa(c.save, liga, estados({ ...liga.mundo, resultados: c.save.resultados })) : null), [c, liga]);
  const { verbaLivre, folhaLivre, vermelho } = liga ? limites(liga, livro) : { verbaLivre: 0, folhaLivre: 0, vermelho: false };
  const elencoTam = meu && liga ? (liga.elencos.get(meu)?.length ?? 0) : 0;
  const aberta = c ? janelaAberta(c.save.dia) : false;
  const propostas = useMemo(() => (c && liga ? propostasRecebidas(c.save, liga) : []), [c, liga]);
  const [vendendo, setVendendo] = useState(false);

  async function responder(p: PropostaRecebida, como: "aceitar" | "mais" | "recusar") {
    if (!uid || !c || !liga) return;
    setVendendo(true);
    try {
      let r;
      if (como === "recusar") {
        r = await decidir(uid, c.save, liga, p.jogador.id, ACAO.recusarProposta, { clube: p.comprador.id });
        setAviso(p.exterior ? `Proposta do ${p.comprador.nome} recusada. ${p.jogador.nome} ficou chateado, e o vestiário sentiu (moral −${MORAL_RECUSA_EXTERIOR}).` : `Proposta do ${p.comprador.nome} por ${p.jogador.nome} recusada.`);
      } else {
        const pedido = como === "mais" ? Math.round((p.valor * 1.2) / 10_000) * 10_000 : p.valor;
        const pedi = como === "mais" ? `Você pediu 20% a mais (${reais(pedido)}). ` : "";
        if (pedido <= p.maximo) {
          r = await decidir(uid, c.save, liga, p.jogador.id, ACAO.vender, { valor: pedido, clube: p.comprador.id });
          setAviso(pedi + (p.exterior ? `${p.jogador.nome} vendido ao ${p.comprador.nome} (${p.exterior.pais}) por ${reais(pedido)}. Ele vai jogar fora do Brasil!` : `${como === "mais" ? `O ${p.comprador.nome} topou! ` : ""}${p.jogador.nome} vendido ao ${p.comprador.nome} por ${reais(pedido)}. O dinheiro já está na sua verba.`));
        } else {
          r = await decidir(uid, c.save, liga, p.jogador.id, ACAO.recusarProposta, { clube: p.comprador.id }, { semCastigo: true });
          setAviso(`${pedi}O ${p.comprador.nome} achou caro e desistiu de ${p.jogador.nome}.`);
        }
      }
      setC(r);
      setLiga(await montarLiga(r.save));
    } catch (e) {
      setAviso(e instanceof PartidaEmAndamento ? e.message : "Não deu para salvar. Tente de novo.");
    }
    setVendendo(false);
  }

  const lista = useMemo(() => {
    if (!liga || !c) return [];
    const norm = (s: string) =>
      s
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();
    const q = norm(busca.trim());
    return liga.todos
      .filter((j) => !j.base && j.clube !== meu && !j.emprestimo)
      .filter((j) => (!soLivres || j.clube === LIVRE) && (!pos || j.posicao === pos))
      .filter((j) => !q || norm(`${j.nome} ${liga.clubes.get(j.clube)?.nome ?? "livre"}`).includes(q))
      .filter((j) => {
        if (!cabe) return true;
        if (!meuClube) return false;
        // "possível reforço": o jogador aceitaria vir, o salário que ele pede cabe e o preço do clube cabe na verba
        const r = respostaDoJogador(j, liga.clubes.get(j.clube), meuClube);
        if (!r.aceita || r.salario > folhaLivre) return false;
        return j.clube === LIVRE || pedidoDoClube(j, liga.elencos.get(j.clube) ?? [], c.save.temporada, c.save.semente) <= verbaLivre;
      })
      .sort((a, b) => b.geral - a.geral || a.id - b.id);
  }, [liga, c, busca, pos, soLivres, cabe, meu, meuClube, verbaLivre, folhaLivre]);

  if (!c || !liga || !meuClube) {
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

  const dica = c.save.partida ? "Tem uma partida em andamento. Termine o jogo antes de negociar." : aviso ?? (aberta ? "Janela aberta! Faça sua proposta ao clube, depois acerte o salário com o jogador." : `Janela fechada até ${proximaJanela(c.save.dia)}. Jogador livre dá para contratar a qualquer hora.`);

  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_280px] lg:pt-4">
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        <MascotTipInline mascot={mascot}>{dica}</MascotTipInline>

        <section className="overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
          <div className="flex items-center gap-3 border-b-[3px] border-[var(--ink)] p-4 sm:p-5">
            <EscudoClube clube={meuClube} className="h-12 w-12 shrink-0" />
            <div className="min-w-0 flex-1">
              <h1 className="t-heading truncate text-lg sm:text-xl">{meuClube.nome}</h1>
            </div>
            <span className={`tag !mt-0 shrink-0 ${aberta ? "!bg-[var(--grass)]" : "!bg-white"}`}>{aberta ? "Janela aberta" : "Janela fechada"}</span>
          </div>

          <dl className="grid grid-cols-3 gap-2 border-b-[3px] border-[var(--ink)] p-3 text-center text-xs sm:p-4">
            {[
              ["Verba", reais(verbaLivre)],
              ["Folha livre/mês", reais(Math.max(0, folhaLivre))],
              ["Elenco", `${elencoTam}/${LIMITE_ELENCO}`],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0 rounded-xl bg-[var(--cream)] px-2 py-2">
                <dt className="font-extrabold uppercase tracking-[0.1em] opacity-55">{k}</dt>
                <dd className="t-heading truncate text-base">{v}</dd>
              </div>
            ))}
          </dl>

          {vermelho && (
            <p className="border-b-[3px] border-[var(--ink)] bg-[#ffe0e0] px-4 py-2.5 text-sm font-bold">
              O caixa do clube está no vermelho ({dinheiro(livro?.saldo ?? 0)}). Contratação com custo está travada, e a folha não pode passar da do começo da temporada (dá para repor quem saiu com um livre). Vender ajuda a sair do buraco.
              {deDia(c.save.dia).getUTCMonth() === 6 && " Atenção: se julho terminar no vermelho, a diretoria vende quem vale mais por conta própria."}
            </p>
          )}

          {/* propostas pelos seus jogadores */}
          {propostas.length > 0 && (
            <div id="propostas" className="border-b-[3px] border-[var(--ink)] bg-[var(--sun)] p-3 sm:p-4">
              <p className="t-heading text-lg">Propostas pelos seus jogadores</p>
              <ul className="mt-2 grid grid-cols-1 gap-2 [&>*]:min-w-0">
                {propostas.map((p) => (
                  <li key={p.chave} className="rounded-xl border-[3px] border-[var(--ink)] bg-white p-2.5">
                    {p.exterior && (
                      <p className="mb-1.5 rounded-lg bg-[var(--sky)] px-2 py-1 text-xs font-extrabold">
                        Proposta do exterior ({p.exterior.pais}). Ele quer ir: recusar baixa a moral do time.
                      </p>
                    )}
                    <div className="flex min-w-0 items-center gap-3">
                      <EscudoClube clube={p.comprador} className="h-10 w-10 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-extrabold">
                          {p.comprador.nome} quer {p.jogador.nome}
                        </span>
                        <span className="block truncate text-xs font-bold opacity-65">
                          {p.jogador.posicao} · {idadeEm(p.jogador.nascimento, c.save.temporada) || "—"} anos · nota {p.jogador.geral} · vale até{" "}
                          {deDia(p.expira).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" })}
                        </span>
                      </span>
                      <span className="t-heading shrink-0 text-base">{reais(p.valor)}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      <button type="button" disabled={vendendo} onClick={() => responder(p, "aceitar")} className="btn btn-green btn-sm">
                        Aceitar
                      </button>
                      <button type="button" disabled={vendendo} onClick={() => responder(p, "mais")} className="btn btn-paper btn-sm" title="O clube paga se puder; se não, desiste">
                        Pedir +20%
                      </button>
                      <button type="button" disabled={vendendo} onClick={() => responder(p, "recusar")} className="btn btn-paper btn-sm">
                        Recusar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-2 p-3 sm:p-4">
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <input
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value);
                  setLimite(POR_PAGINA);
                }}
                placeholder="Buscar jogador ou clube"
                aria-label="Buscar jogador ou clube"
                className="h-11 w-full min-w-0 rounded-xl border-[3px] border-[var(--ink)] bg-white px-4 font-bold outline-none focus:shadow-[0_0_0_3px_var(--sky)]"
              />
              <select
                value={pos}
                onChange={(e) => {
                  setPos(e.target.value as Posicao | "");
                  setLimite(POR_PAGINA);
                }}
                aria-label="Posição"
                className="h-11 w-full rounded-xl border-[3px] border-[var(--ink)] bg-white px-3 font-bold outline-none"
              >
                <option value="">Todas as posições</option>
                {POSICOES.map((p) => (
                  <option key={p} value={p}>
                    {NOME_POSICAO[p]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Filtro ativo={cabe} onClick={() => setCabe((v) => !v)}>
                Possíveis reforços
              </Filtro>
              <Filtro ativo={soLivres} onClick={() => setSoLivres((v) => !v)}>
                Só livres
              </Filtro>
            </div>
          </div>

          <ul className="divide-y-2 divide-[var(--cream)] border-t-[3px] border-[var(--ink)]">
            {lista.slice(0, limite).map((j) => {
              const clube = liga.clubes.get(j.clube);
              return (
                <li key={j.id}>
                  <button type="button" onClick={() => { setAviso(null); setAlvo(j); }} className="flex w-full min-w-0 items-center gap-3 px-3 py-2 text-left hover:bg-[var(--cream)] sm:px-4">
                    <span className="w-10 shrink-0 rounded-md border-2 border-[var(--ink)] bg-[var(--cream)] py-0.5 text-center text-xs font-extrabold">{j.posicao}</span>
                    <span className="relative shrink-0">
                      <RostoJogador id={j.id} cor1={clube?.cor1 ?? "#cfd6e0"} cor2={clube?.cor2 ?? "#fffaf0"} className="h-10 w-10" />
                      {clube && <EscudoClube clube={clube} className="absolute -bottom-1 -right-1.5 h-5 w-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{j.nome}</span>
                      <span className="block truncate text-xs font-semibold opacity-60">
                        {idadeEm(j.nascimento, c.save.temporada) || "—"} anos · {clube ? clube.nome : "sem clube"} · {j.clube === LIVRE ? "sem custo" : reais(valorDeMercado(j, c.save.temporada))}
                      </span>
                    </span>
                    <span className="t-heading w-10 shrink-0 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{j.geral}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {lista.length === 0 && <p className="p-5 text-center font-bold opacity-60">Ninguém com esses filtros.</p>}
          {lista.length > limite && (
            <div className="p-3 text-center">
              <button type="button" onClick={() => setLimite((l) => l + POR_PAGINA)} className="btn btn-paper btn-sm">
                Ver mais ({lista.length - limite})
              </button>
            </div>
          )}
        </section>

        {/* divulgação: espaço "market" (spec, seção 4.2) */}
        <PromoSlot espaco="market" className="mt-4" />

      </div>

      <MascotTipSide mascot={mascot}>{dica}</MascotTipSide>
      <AvisoFlutuante texto={aviso} onFechar={() => setAviso(null)} ms={9000} />

      {alvo && uid && (
        <Negociacao
          j={alvo}
          liga={liga}
          c={c}
          meuClube={meuClube}
          verbaLivre={verbaLivre}
          folhaLivre={folhaLivre}
          elencoCheio={elencoTam >= LIMITE_ELENCO}
          aberta={aberta}
          onFechar={() => setAlvo(null)}
          onObservar={async () => {
            const r = await observar(uid, c.save, liga, alvo.id);
            setC(r);
            setAviso(`O olheiro vai observar ${alvo.nome}. O relatório chega na caixa de entrada em 7 dias.`);
          }}
          onEmprestar={async (taxa, sal) => {
            const r = await pegarEmprestado(uid, c.save, liga, alvo.id, alvo.clube, taxa, sal);
            setC(r);
            setLiga(await montarLiga(r.save));
            setAviso(`${alvo.nome} chegou emprestado até dezembro!`);
            setAlvo(null);
          }}
          onContratar={async (valor, sal, anos, promessa) => {
            const r = await contratar(uid, c.save, liga, alvo.id, valor, sal, anos, promessa);
            setC(r);
            setLiga(await montarLiga(r.save));
            setAviso(`${alvo.nome} é o novo reforço do ${meuClube.nome}!`);
            setAlvo(null);
          }}
        />
      )}
    </div>
  );
}

function Filtro({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={`rounded-lg border-[3px] border-[var(--ink)] px-3 py-1 text-xs font-extrabold ${ativo ? "bg-[var(--sun)]" : "bg-white hover:bg-[var(--cream)]"}`}
    >
      {children}
    </button>
  );
}

function Negociacao({
  j,
  liga,
  c,
  meuClube,
  verbaLivre,
  folhaLivre,
  elencoCheio,
  aberta,
  onFechar,
  onObservar,
  onContratar,
  onEmprestar,
}: {
  j: JogadorNoAno;
  liga: Liga;
  c: NonNullable<Carregada>;
  meuClube: Clube;
  verbaLivre: number;
  folhaLivre: number;
  elencoCheio: boolean;
  aberta: boolean;
  onFechar: () => void;
  onContratar: (valor: number, salario: number, anos: number, promessa: boolean) => Promise<void>;
  onObservar: () => Promise<void>;
  onEmprestar: (taxa: number, salario: number) => Promise<void>;
}) {
  const ano = c.save.temporada;
  const clube = liga.clubes.get(j.clube);
  const livre = j.clube === LIVRE;
  const valor = valorDeMercado(j, ano);
  const pedido = useMemo(() => (clube ? pedidoDoClube(j, (liga.elencos.get(j.clube) ?? []) as Jogador[], ano, c.save.semente) : 0), [clube, j, liga, ano, c.save.semente]);
  const [oferta, setOferta] = useState(() => Math.min(valor, Math.max(10_000, verbaLivre)));
  const [tentativa, setTentativa] = useState(1);
  const [resposta, setResposta] = useState<Resposta | null>(null);
  const [ofereceu, setOfereceu] = useState(0);
  const [fechadoValor, setFechadoValor] = useState<number | null>(livre ? 0 : null);
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const [anos, setAnos] = useState(3);
  const [promessa, setPromessa] = useState(false);
  const olheiro = olheiroDe(c.save, j, meuClube.id);
  // o empresário avisa logo se o jogador não quer vir (antes de negociar com o clube)
  const interesse = respostaDoJogador(j, clube, meuClube);
  const jogador: RespostaJogador | null = fechadoValor !== null ? interesse : null;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onFechar]);

  function propor(v: number) {
    if (v > verbaLivre) {
      setFalha(`Sua verba é de ${reais(verbaLivre)}.`);
      return;
    }
    setFalha(null);
    const r = responderOferta(v, pedido, tentativa);
    setOfereceu(v);
    setTentativa((t) => t + 1);
    setResposta(r);
    if (r.tipo === "aceita") setFechadoValor(r.valor);
  }

  const passo = (v: number) => setOferta((o) => Math.max(10_000, Math.round((o + v) / 10_000) * 10_000));
  const encerrada = resposta?.tipo === "recusa";
  const idade = idadeEm(j.nascimento, ano) || "—";
  const salarioFinal = jogador?.aceita ? (promessa ? Math.round((jogador.salario * DESCONTO_PROMESSA) / 1000) * 1000 : jogador.salario) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(27,16,56,0.6)] p-3 sm:items-center" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="neg-titulo"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[0_6px_0_var(--ink)]"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="tag !mt-0">{livre ? "Jogador livre" : "Negociação"}</span>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded-lg p-1 hover:bg-[var(--cream)]">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <span className="t-display grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[var(--ink)] text-2xl text-[var(--sun)]">{j.geral}</span>
          <div className="min-w-0">
            <h2 id="neg-titulo" className="t-display truncate text-2xl">
              {j.nome}
            </h2>
            <p className="text-sm font-bold opacity-70">
              {NOME_POSICAO[j.posicao]} · {idade} anos
            </p>
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          {[
            ["Clube", clube?.nome ?? "Sem clube"],
            ["Valor de mercado", livre ? "Sem custo" : reais(valor)],
            ["Contrato até", j.contratoAte && !livre ? String(j.contratoAte) : "—"],
            ["Potencial", olheiro.tipo === "conhecido" ? "★".repeat(estrelas(j.potencial)) + "☆".repeat(5 - estrelas(j.potencial)) : olheiro.tipo === "observando" ? `Relatório em ${olheiro.dias} dia(s)` : "?"],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0 rounded-xl bg-[var(--cream)] px-3 py-2">
              <dt className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-55">{k}</dt>
              <dd className="truncate font-extrabold">{v}</dd>
            </div>
          ))}
        </dl>

        {olheiro.tipo === "livre" && (
          <button type="button" disabled={!olheiro.pode || ocupado} onClick={() => onObservar()} className="btn btn-paper btn-sm mt-3 w-full whitespace-normal text-center leading-tight disabled:opacity-60">
            <Icon name="star" className="h-4 w-4 shrink-0" />
            {olheiro.pode ? "Mandar o olheiro (relatório do potencial em 7 dias)" : "O olheiro já está com 3 jogadores"}
          </button>
        )}

        {c.save.partida ? (
          <p className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--cream)] px-4 py-3 text-sm font-bold">Termine a partida em andamento antes de negociar.</p>
        ) : !interesse.aceita ? (
          <p className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[#ffe0e0] px-4 py-3 text-sm font-bold">O empresário avisou: {interesse.texto}</p>
        ) : elencoCheio ? (
          <p className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--cream)] px-4 py-3 text-sm font-bold">Seu elenco está cheio ({LIMITE_ELENCO}). Dispense alguém antes de contratar.</p>
        ) : !livre && !aberta ? (
          <p className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--cream)] px-4 py-3 text-sm font-bold">Janela fechada. Dá para negociar de novo a partir de {proximaJanela(c.save.dia)}.</p>
        ) : fechadoValor === null ? (
          /* passo 1: proposta ao clube */
          <div className="mt-4">
            <p className="text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">Sua proposta ao {clube?.nome}</p>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" disabled={encerrada} onClick={() => passo(-Math.max(10_000, Math.round(oferta * 0.1)))} className="btn btn-paper btn-sm shrink-0" aria-label="Diminuir">
                −
              </button>
              <span className="t-display min-w-0 flex-1 rounded-xl border-[3px] border-[var(--ink)] bg-white py-2 text-center text-xl">{reais(oferta)}</span>
              <button type="button" disabled={encerrada} onClick={() => passo(Math.max(10_000, Math.round(oferta * 0.1)))} className="btn btn-paper btn-sm shrink-0" aria-label="Aumentar">
                +
              </button>
            </div>
            {resposta && resposta.tipo !== "aceita" && (
              <p className={`mt-3 rounded-xl border-[3px] border-[var(--ink)] px-4 py-2.5 text-sm font-bold ${resposta.tipo === "recusa" ? "bg-[#ffe0e0]" : "bg-[var(--sun)]"}`}>
                <span className="block text-xs font-extrabold uppercase tracking-[0.1em] opacity-70">Você ofereceu {reais(ofereceu)}</span>
                {resposta.texto}
                {resposta.tipo === "contraproposta" && <> Pedem {reais(resposta.valor)}.</>}
              </p>
            )}
            {falha && <p className="mt-2 text-sm font-bold text-[var(--red)]">{falha}</p>}
            <div className="mt-4 flex flex-col gap-2">
              {resposta?.tipo === "contraproposta" && (
                <button type="button" onClick={() => (resposta.valor <= verbaLivre ? setFechadoValor(resposta.valor) : setFalha(`Sua verba é de ${reais(verbaLivre)}.`))} className="btn btn-green">
                  Aceitar {reais(resposta.valor)}
                </button>
              )}
              <button type="button" disabled={encerrada} onClick={() => propor(oferta)} className={`btn ${resposta?.tipo === "contraproposta" ? "btn-paper" : "btn-green"} disabled:opacity-60`}>
                {encerrada ? "Negociação encerrada" : `Oferecer ${reais(oferta)}`}
              </button>
              <p className="text-center text-xs font-bold opacity-60">Tentativas: {Math.min(3, tentativa - 1)} de 3 · Verba: {reais(verbaLivre)}</p>
            </div>
          </div>
        ) : jogador && !jogador.aceita ? (
          <p className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[#ffe0e0] px-4 py-3 text-sm font-bold">
            {livre ? "" : `O ${clube?.nome} aceitou ${reais(fechadoValor)}, mas o jogador recusou: `}
            {jogador.texto}
          </p>
        ) : (
          jogador?.aceita && (
            /* passo 2: salário com o jogador */
            <div className="mt-4">
              {!livre && <p className="rounded-xl border-[3px] border-[var(--ink)] bg-[var(--grass)] px-4 py-2.5 text-sm font-bold">O {clube?.nome} aceitou {reais(fechadoValor)}.</p>}
              <p className="mt-3 text-sm font-bold">{jogador.texto}</p>
              <div className="mt-2 rounded-xl bg-[var(--cream)] px-4 py-3">
                <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-55">Salário pedido</p>
                <p className="t-display text-2xl">{reais(salarioFinal)}/mês</p>
                <p className="text-xs font-bold opacity-60">Folha livre: {reais(Math.max(0, folhaLivre))}/mês</p>
              </div>
              <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">Contrato</p>
              <div className="mt-1 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Anos de contrato">
                {[1, 2, 3, 4].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={anos === n} onClick={() => setAnos(n)} className={`rounded-lg border-2 border-[var(--ink)] py-1 text-sm font-extrabold ${anos === n ? "bg-[var(--sun)]" : "bg-white"}`}>
                    {n} ano{n > 1 ? "s" : ""}
                  </button>
                ))}
              </div>
              <label className="mt-3 flex items-start gap-2 text-sm font-bold">
                <input type="checkbox" checked={promessa} onChange={(e) => setPromessa(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--grass-2)]" />
                <span>
                  Prometer vaga de titular <span className="font-semibold opacity-70">(ele aceita 15% a menos; se for titular em menos da metade dos próximos 6 jogos, a moral do time cai)</span>
                </span>
              </label>
              {salarioFinal > folhaLivre && <p className="mt-2 text-sm font-bold text-[var(--red)]">Não cabe na folha. Dispense alguém do elenco para abrir espaço.</p>}
              {falha && <p className="mt-2 text-sm font-bold text-[var(--red)]">{falha}</p>}
              <button
                type="button"
                disabled={ocupado || salarioFinal > folhaLivre}
                onClick={async () => {
                  setOcupado(true);
                  try {
                    await onContratar(fechadoValor, salarioFinal, anos, promessa);
                  } catch {
                    setFalha("Não deu para salvar. Tente de novo.");
                    setOcupado(false);
                  }
                }}
                className="btn btn-green btn-lg mt-4 w-full disabled:opacity-60"
              >
                <Icon name="check" className="h-5 w-5" />
                {ocupado ? "Assinando..." : "Contratar"}
              </button>
            </div>
          )
        )}

        {/* alternativa: empréstimo até dezembro */}
        {!c.save.partida && !livre && aberta && !elencoCheio && fechadoValor === null && interesse.aceita && (
          <Emprestimo j={j} liga={liga} c={c} meuClube={meuClube} verbaLivre={verbaLivre} folhaLivre={folhaLivre} onEmprestar={onEmprestar} />
        )}
      </div>
    </div>
  );
}

/** Pedir emprestado até dezembro: taxa pequena e o salário todo por sua conta. */
function Emprestimo({ j, liga, c, meuClube, verbaLivre, folhaLivre, onEmprestar }: { j: JogadorNoAno; liga: Liga; c: NonNullable<Carregada>; meuClube: Clube; verbaLivre: number; folhaLivre: number; onEmprestar: (taxa: number, salario: number) => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const motivo = motivoSemEmprestimo(c.save, liga, j);
  const r = pedidoEmprestimo(j, liga.clubes.get(j.clube), (liga.elencos.get(j.clube) ?? []) as Jogador[], meuClube, c.save.temporada);
  const semVerba = r.ok && r.taxa > verbaLivre;
  const semFolha = r.ok && r.salario > folhaLivre;
  return (
    <div className="mt-4 rounded-xl border-[3px] border-dashed border-[var(--ink)] bg-white p-3">
      <p className="text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">Ou: pegar emprestado até dezembro</p>
      {motivo ? (
        <p className="mt-1 text-sm font-bold">{motivo}</p>
      ) : !r.ok ? (
        <p className="mt-1 text-sm font-bold">{r.texto}</p>
      ) : (
        <>
          <p className="mt-1 text-sm font-bold">{r.texto}</p>
          <p className="mt-1 text-sm font-semibold opacity-75">
            Taxa de {reais(r.taxa)} e o salário de {reais(r.salario)}/mês por sua conta. Na virada ele volta para o {liga.clubes.get(j.clube)?.nome}.
          </p>
          {(semVerba || semFolha) && <p className="mt-1 text-sm font-bold text-[var(--red)]">{semVerba ? `A taxa não cabe na verba (${reais(verbaLivre)}).` : "O salário não cabe na folha."}</p>}
          {falha && <p className="mt-1 text-sm font-bold text-[var(--red)]">{falha}</p>}
          <button
            type="button"
            disabled={ocupado || semVerba || semFolha}
            onClick={async () => {
              setOcupado(true);
              try {
                await onEmprestar(r.taxa, r.salario);
              } catch {
                setFalha("Não deu para salvar. Tente de novo.");
                setOcupado(false);
              }
            }}
            className="btn btn-paper btn-sm mt-2 w-full disabled:opacity-60"
          >
            {ocupado ? "Acertando..." : "Pegar emprestado"}
          </button>
        </>
      )}
    </div>
  );
}
