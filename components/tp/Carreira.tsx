"use client";
/* eslint-disable @next/next/no-img-element -- arte já otimizada em WebP */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MascotTipInline } from "@/components/game/MascotTip";
import { AvatarSvg } from "@/components/tecnico/AvatarSvg";
import { Logo } from "@/components/ui/Logo";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ONLINE_URL } from "@/lib/clubs";
import { supabase } from "@/lib/supabase/cliente";
import { sair } from "@/lib/supabase/conta";
import { destinoCessao, emprestimosDoClube, motivoSemCessao } from "@/lib/tp/emprestimos";
import { INTERVALO_NUVEM_MS, PartidaEmAndamento, assinarDepoisDaDemissao, ceder, salvarBase, iniciarObra, avancar, carregar, decidir, enviarAgora, fazerCurso, responderOferta, renovar as renovarContrato, resolverConflito, salvarTreino, virar, type Carregada } from "@/lib/tp/carreira";
import { Renovacao } from "./Renovacao";
import { AvisoFlutuante, Confirmacao } from "./Feedback";
import { AvisoFaixa } from "./AvisoFaixa";
import { ehEmailAdmin, lerAviso, minhaSuspensao, type Aviso } from "@/lib/admin";
import { Demissao, PainelEmprego, PropostaEmprego } from "./Emprego";
import { Financas } from "./Financas";
import { custoBase, dinheiro, limites, livroCaixa, projecao } from "@/lib/tp/financas";
import { NIVEIS_BASE, baseDe } from "@/lib/tp/base";
import { analisar, carreiraDe, desempenho, ofertaAberta, type Oferta, type Pedido } from "@/lib/tp/emprego";
import { PromoSlot } from "./promo/PromoSlot";
import { TREINOS, condicao, desfalque, recuperar, textoMoral } from "@/lib/tp/fisico";
import { SETORES, fisicoEm, nivel, obraEmAndamento } from "@/lib/tp/estrutura";
import { Estrutura } from "./Estrutura";
import { Glossario } from "./Glossario";
import { JogadorModal } from "./JogadorModal";
import { artilharia, estatDe, notaMedia, recordes } from "@/lib/tp/estatisticas";
import { Tutorial } from "./Tutorial";
import { carreiraNova, gravarTutorial } from "@/lib/tp/tutorial";
import { StatusJogador } from "./StatusJogador";
import { dataCurta as diaCurto, mensagens, noticias, type Mensagem } from "@/lib/tp/caixa";
import type { Clube, Jogador } from "@/lib/tp/data/pacote";
import { NOME_POSICAO, POSICOES, idadeEm } from "@/lib/tp/data/rate";
import { janelaAberta, proximaJanela, reais } from "@/lib/tp/mercado";
import { ATRIBUTOS_TECNICO, cargoAtual, deDia } from "@/lib/tp/save/formato";
import { FORMACOES, POSTURAS, forcaDaEscalacao } from "@/lib/tp/tatica";
import { ESTILOS, pais, seloReputacao } from "@/lib/tp/tecnico";
import { ACAO, LIMITE_ELENCO, type JogadorNoAno } from "@/lib/tp/temporada/elencos";
import { estados, proximoJogo, temporadaAcabou, type EstadoCompeticao, type Jogo, type Placar } from "@/lib/tp/temporada/motor";
import { montarLiga, type Liga } from "@/lib/tp/temporada/mundo";
import { balanco, objetivo } from "@/lib/tp/temporada/virada";
import { aVendaNoAno, propostasRecebidas } from "@/lib/tp/vendas";
import { Campeonatos, suaPosicao } from "./Campeonatos";
import { CampoTitular } from "./CampoTitular";
import { EscudoClube } from "./EscudoClube";
import { LogoCompeticao } from "./LogoCompeticao";
import { RostoJogador } from "./RostoJogador";
import { Virada } from "./Virada";

type Aba = "inicio" | "elenco" | "campeonatos" | "carreira" | "caixa" | "financas" | "estrutura";

const NAV: { id: Aba; label: string; icon: string; fallback: IconName }[] = [
  { id: "inicio", label: "Início", icon: "icon-inicio", fallback: "home" },
  { id: "elenco", label: "Elenco", icon: "icon-elenco", fallback: "cards" },
  { id: "campeonatos", label: "Campeonatos", icon: "icon-liga", fallback: "trophy" },
  { id: "carreira", label: "Carreira", icon: "icon-ranking", fallback: "star" },
];

/** Como no online: ilustração com o ícone de reserva por baixo, caso a imagem não carregue. */
function NavIcon({ icon, fallback, className }: { icon: string; fallback: IconName; className: string }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou || !icon)
    return (
      <span className={`${className} flex items-center justify-center`}>
        <Icon name={fallback} className="h-[70%] w-[70%]" />
      </span>
    );
  return <img src={`/art/${icon}.webp`} alt="" className={`${className} object-contain`} onError={() => setFalhou(true)} />;
}

function Panel({ children, className = "", tut }: { children: ReactNode; className?: string; tut?: string }) {
  return <section data-tut={tut} className={`rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--night-2)] p-4 text-white shadow-[0_5px_0_var(--ink)] ${className}`}>{children}</section>;
}

function Papel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`overflow-hidden rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_5px_0_var(--ink)] ${className}`}>{children}</section>;
}

/** Último jogo do clube (qualquer competição). */
function ultimoJogo(es: EstadoCompeticao[], clube: number): { jogo: Jogo; placar: Placar } | null {
  let m: { jogo: Jogo; placar: Placar } | null = null;
  for (const e of es)
    for (const g of e.jogos) {
      const p = e.placares[g.i];
      if (p && (g.casa === clube || g.fora === clube) && (!m || g.data >= m.jogo.data)) m = { jogo: g, placar: p };
    }
  return m;
}


/** Sede da carreira: organizada como a tela inicial do Prancheta Online. */
export function Carreira({ mascot }: { mascot: ReactNode }) {
  const router = useRouter();
  const [aba, setAba] = useState<Aba>("inicio");
  const [uid, setUid] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [avisoGeral, setAvisoGeral] = useState<Aviso | null>(null);
  const [suspensao, setSuspensao] = useState<{ motivo: string; ate: string | null } | null>(null);
  const [c, setC] = useState<Carregada>(null);
  const [clube, setClube] = useState<Clube | null>(null);
  const [elenco, setElenco] = useState<Jogador[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [resolvendo, setResolvendo] = useState(false);
  const [liga, setLiga] = useState<Liga | null>(null);
  const [avancando, setAvancando] = useState(false);
  const [gerenciar, setGerenciar] = useState(false);
  const [confirmar, setConfirmar] = useState<number | null>(null);
  const [renovar, setRenovarJ] = useState<Jogador | null>(null);
  const [jogadorAberto, setJogadorAberto] = useState<number | null>(null);
  const [cedendo, setCedendo] = useState<number | null>(null);
  const setRenovar = setRenovarJ;
  const [lidaAte, setLidaAte] = useState(-1);
  const [destaqueAte, setDestaqueAte] = useState(-1);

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
        setAdmin(ehEmailAdmin(s.user.email));
        // aviso do admin e suspensão: não seguram a abertura da carreira
        lerAviso().then((a) => vivo && setAvisoGeral(a?.ativo ? a : null));
        minhaSuspensao(s.user.id).then((x) => vivo && setSuspensao(x));
        try {
          setLidaAte(Number(localStorage.getItem(`tp:caixa-lida:${s.user.id}`) ?? -1));
        } catch {
          /* sem armazenamento no aparelho */
        }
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
        setLiga(l);
        setClube(cargo ? (l.clubes.get(cargo.clube) ?? null) : null);
        setElenco([...(cargo ? (l.elencos.get(cargo.clube) ?? []) : [])].sort((a, b) => POSICOES.indexOf(a.posicao) - POSICOES.indexOf(b.posicao) || b.geral - a.geral));
      })
      .catch(() => vivo && setErro("Não deu para carregar os dados do jogo. Recarregue a página."));
    return () => {
      vivo = false;
    };
    // a liga só muda com o pacote/temporada/decisões; os placares vêm do save a cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacoteDoSave?.id, pacoteDoSave?.versao, temporadaDoSave, c?.save.decisoes.length, c?.save.cargos.length, Boolean(c)]);

  // checkpoint: ao sair ou esconder a aba, o save do aparelho sobe para a nuvem (se mudou)
  useEffect(() => {
    if (!uid) return;
    // cópia na nuvem sem o jogador perceber: ao sair/esconder a aba, quando a internet volta e a cada
    // 3 minutos com o jogo aberto (só envia se o save mudou). Só um conflito aparece na tela.
    const enviar = () =>
      void enviarAgora(uid).then((n) => {
        if (n) setC((atual) => (atual && atual.nuvem !== n ? { ...atual, nuvem: n } : atual));
      });
    const fora = () => {
      if (document.visibilityState === "hidden") enviar();
    };
    const relogio = window.setInterval(() => {
      if (document.visibilityState === "visible") enviar();
    }, INTERVALO_NUVEM_MS);
    document.addEventListener("visibilitychange", fora);
    window.addEventListener("pagehide", enviar);
    window.addEventListener("online", enviar);
    return () => {
      window.clearInterval(relogio);
      document.removeEventListener("visibilitychange", fora);
      window.removeEventListener("pagehide", enviar);
      window.removeEventListener("online", enviar);
    };
  }, [uid]);

  const es = useMemo(() => (liga && c ? estados({ ...liga.mundo, resultados: c.save.resultados }) : []), [liga, c]);
  const todosPorId = useMemo(() => new Map((liga?.todos ?? []).map((j) => [j.id, j])), [liga]);
  const acabou = es.length > 0 && temporadaAcabou(es);
  const prox = clube && es.length ? proximoJogo(es, clube.id) : null;
  const ult = clube && es.length ? ultimoJogo(es, clube.id) : null;
  const propostasVenda = useMemo(() => (liga && c ? propostasRecebidas(c.save, liga) : []), [liga, c]);
  const aVenda = useMemo(() => (c ? aVendaNoAno(c.save) : new Set<number>()), [c]);
  // emprego: propostas no meio da temporada e demissão (derivadas do save)
  const emprego = useMemo(() => (liga && c && clube && clube.id === cargoAtual(c.save)?.clube ? analisar(c.save, liga, es) : null), [liga, c, es, clube]);
  const oferta = emprego && !c?.save.partida ? ofertaAberta(emprego) : null;
  const demissao = emprego && !c?.save.partida && !temporadaAcabou(es) ? emprego.demissao : null;
  const [avisoOferta, setAvisoOferta] = useState<string | null>(null);
  // finanças do clube (livro-caixa derivado do jogo)
  const livro = useMemo(() => (liga && c && clube && clube.id === cargoAtual(c.save)?.clube ? livroCaixa(c.save, liga, es) : null), [liga, c, es, clube]);
  const confAoVivo = useMemo(() => (liga && c && clube && clube.id === cargoAtual(c.save)?.clube ? (desempenho(c.save, liga, es)?.confianca ?? c.save.confianca) : (c?.save.confianca ?? 60)), [liga, c, es, clube]);
  const [nota, setNota] = useState<string | null>(null);
  const [avisoJanela, setAvisoJanela] = useState<"jogar" | "semana" | "fim" | null>(null);
  const bal = useMemo(() => (acabou && liga && c ? balanco(c.save, liga, es) : null), [acabou, liga, c, es]);
  const compAtual = liga && clube ? (liga.divisaoDe.get(clube.id) ?? "") : "";
  const obj = liga && clube ? objetivo(clube, compAtual, liga) : null;
  const minhaComp = es.find((e) => e.comp.id === compAtual);
  const minhaTabela = minhaComp?.tabelas.find((t) => t.linhas.some((l) => l.clube === clube?.id));
  const posicao = minhaTabela ? minhaTabela.linhas.findIndex((l) => l.clube === clube?.id) + 1 : 0;

  // caixa de entrada e notícias (derivadas do jogo); "lidas até" fica só neste aparelho
  const caixa = useMemo(() => (liga && c && clube ? { m: mensagens(c.save, liga, es, ONLINE_URL), n: noticias(c.save, liga, es, ONLINE_URL) } : null), [liga, c, es, clube]);
  const [abaCaixa, setAbaCaixa] = useState<"mensagens" | "noticias">("mensagens");
  const novas = caixa ? caixa.m.filter((m) => m.dia > lidaAte).length : 0;
  const abrirCaixa = () => {
    // marca tudo como lido; a lista ainda destaca o que era novo ao abrir
    setDestaqueAte(lidaAte);
    if (c) {
      setLidaAte(c.save.dia);
      try {
        localStorage.setItem(`tp:caixa-lida:${uid}`, String(c.save.dia));
      } catch {
        /* sem armazenamento no aparelho: tudo volta a aparecer como novo */
      }
    }
    setAba("caixa");
    window.scrollTo({ top: 0 });
  };

  async function decisao(id: number, acao: number) {
    if (!uid || !c || !liga) return;
    setAvancando(true);
    try {
      const nome = liga.todos.find((j) => j.id === id)?.nome ?? (liga.base.get(cargoAtual(c.save)?.clube ?? -1) ?? []).find((j) => j.id === id)?.nome ?? "Jogador";
      setC(await decidir(uid, c.save, liga, id, acao));
      setConfirmar(null);
      const textos: Record<number, string> = {
        [ACAO.promover]: `${nome} foi promovido ao elenco principal.`,
        [ACAO.dispensar]: `${nome} foi dispensado. O salário sai da folha.`,
        [ACAO.listar]: `${nome} está à venda. As propostas chegam na caixa de entrada e no mercado.`,
        [ACAO.tirarDaVenda]: `${nome} saiu da lista de venda.`,
      };
      setNota(textos[acao] ?? "Decisão salva.");
    } catch (e) {
      setErro(e instanceof PartidaEmAndamento ? e.message : "Não deu para salvar a decisão. Tente de novo.");
    }
    setAvancando(false);
  }

  async function emprestar(j: Jogador, destino: number) {
    if (!uid || !c || !liga) return;
    setAvancando(true);
    try {
      setC(await ceder(uid, c.save, liga, j.id, destino));
      setCedendo(null);
      setNota(`${j.nome} foi emprestado ao ${liga.clubes.get(destino)?.nome} até dezembro. O salário sai da sua folha.`);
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
      setNota(escolha !== null ? `Temporada ${r.save.temporada} começou no novo clube. Boa sorte!` : `Temporada ${r.save.temporada} começou! Estaduais e Copa do Brasil vêm aí.`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErro("Não deu para começar a nova temporada. Tente de novo.");
    }
    setAvancando(false);
  }

  /** Sem jogo do seu time: avança o calendário (uma semana, ou até o fim da temporada). */
  async function avancarDias(dias?: number) {
    if (!uid || !c || !liga) return;
    setAvancando(true);
    try {
      const antes = c.save.dia;
      const r = await avancar(uid, c.save, { ...liga, mundo: { ...liga.mundo, resultados: c.save.resultados } }, dias);
      setC(r);
      const quando = deDia(r.save.dia).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
      const fechou = janelaAberta(antes) && !janelaAberta(r.save.dia);
      const vendidos = r.save.decisoes.length - c.save.decisoes.length;
      const venda = vendidos > 0 ? ` Com o caixa no vermelho, a diretoria vendeu ${vendidos} jogador${vendidos > 1 ? "es" : ""} no fim da janela (veja a caixa de entrada).` : "";
      setNota(
        dias === undefined
          ? `Calendário avançado até o fim da temporada.${venda}`
          : `Semana avançada: hoje é ${quando}.${fechou ? " A janela de transferências fechou." : ""}${venda}`,
      );
    } catch {
      setErro("Não deu para salvar neste aparelho. Tente de novo.");
    }
    setAvancando(false);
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

  async function responder(o: Oferta, acao: "aceitar" | "recusar" | "negociar", pedido?: Pedido) {
    if (!uid || !c || !liga) return;
    setAvancando(true);
    try {
      const r = await responderOferta(uid, c.save, { ...liga, mundo: { ...liga.mundo, resultados: c.save.resultados } }, o, acao, pedido);
      const trocou = r.save.cargos.length !== c.save.cargos.length;
      const pedi = pedido ? "Você pediu um contrato melhor. " : "";
      setAvisoOferta(r.negociacao === "contra" ? `${pedi}O clube não chegou lá, mas melhorou a proposta. Veja os novos termos.` : null);
      setNota(
        trocou
          ? `Contrato assinado com o ${o.clube.nome}! O elenco agora é seu.`
          : r.negociacao === "retirada"
            ? `${pedi}O ${o.clube.nome} não aceitou o pedido e desistiu da negociação.`
            : r.negociacao === "contra"
              ? `${pedi}O ${o.clube.nome} respondeu com uma nova proposta.`
              : acao === "recusar"
                ? `Você recusou a proposta do ${o.clube.nome}. Segue no ${clube?.nome ?? "clube"}.`
                : null,
      );
      if (trocou) {
        setLiga(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      setC(r);
    } catch (e) {
      setErro(e instanceof PartidaEmAndamento ? e.message : "Não deu para responder a proposta. Tente de novo.");
    }
    setAvancando(false);
  }

  async function assinar(id: number) {
    if (!uid || !c || !liga) return;
    setAvancando(true);
    try {
      const r = await assinarDepoisDaDemissao(uid, c.save, { ...liga, mundo: { ...liga.mundo, resultados: c.save.resultados } }, id);
      setLiga(null);
      setC(r);
      setNota(`Contrato assinado com o ${liga.clubes.get(id)?.nome}. Bola pra frente!`);
      setAba("inicio");
      window.scrollTo({ top: 0 });
    } catch {
      setErro("Não deu para assinar agora. Tente de novo.");
    }
    setAvancando(false);
  }

  async function curso() {
    if (!uid || !c || !liga) return;
    setAvancando(true);
    try {
      setC(await fazerCurso(uid, c.save, liga));
      setNota("Curso iniciado! O atributo sobe quando o curso terminar.");
    } catch {
      setErro("Não deu para começar o curso. Tente de novo.");
    }
    setAvancando(false);
  }

  async function investirBase(invest: number) {
    if (!uid || !c || !liga) return;
    try {
      setC(await salvarBase(uid, c.save, liga, invest));
      setNota(`Investimento na base: ${NIVEIS_BASE[invest]?.nome.toLowerCase()}. Vale para a turma da próxima temporada.`);
    } catch {
      setErro("Não deu para salvar o investimento. Tente de novo.");
    }
  }

  async function obra(setor: number) {
    if (!uid || !c || !liga || !livro) return;
    setAvancando(true);
    try {
      setC(await iniciarObra(uid, c.save, liga, setor, livro.saldo));
      setNota(`Obra iniciada: ${SETORES[setor].nome.toLowerCase()}. O valor já saiu do caixa.`);
    } catch (e) {
      setErro(e instanceof Error && e.message !== "sem clube" ? e.message : "Não deu para começar a obra. Tente de novo.");
    }
    setAvancando(false);
  }

  async function treinar(treino: number) {
    if (!uid || !c || !liga) return;
    try {
      setC(await salvarTreino(uid, c.save, liga, treino));
      setNota(`Treino ${TREINOS[treino]?.nome.toLowerCase()} a partir de hoje. ${TREINOS[treino]?.texto ?? ""}`);
    } catch {
      setErro("Não deu para salvar o treino. Tente de novo.");
    }
  }



  if (!c) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        {erro ? (
          <p className="panel max-w-sm p-5 text-center font-bold">{erro}</p>
        ) : (
          <span className="flex flex-col items-center gap-4">
            <span className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--ink)] border-t-[var(--sun)]" aria-label="Carregando" />
            <PromoSlot espaco="loading" className="max-w-xs" />
          </span>
        )}
      </div>
    );
  }

  if (suspensao) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        <Papel className="w-full max-w-md p-6 text-center">
          <Icon name="lock" className="mx-auto h-10 w-10" />
          <p className="t-heading mt-2 text-xl">Conta suspensa</p>
          <p className="mt-2 text-sm font-semibold">
            {suspensao.ate ? `Sua conta está suspensa até ${new Date(suspensao.ate).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.` : "Sua conta está suspensa."}
          </p>
          {suspensao.motivo && <p className="mt-2 rounded-xl bg-[var(--cream)] px-3 py-2 text-sm font-bold">Motivo: {suspensao.motivo}</p>}
          <button
            type="button"
            onClick={async () => {
              await sair();
              router.replace("/entrar");
            }}
            className="btn btn-sm btn-paper mt-5"
          >
            Sair da conta
          </button>
        </Papel>
      </div>
    );
  }

  const t = c.save.tecnico;
  const renovados = new Set(c.save.decisoes.filter((d) => d.ano === c.save.temporada && d.acao === ACAO.renovar).map((d) => d.id));
  // físico do elenco no dia do próximo jogo (lesionados e suspensos para ele ficam de fora)
  const diaRef = prox?.jogo.data ?? c.save.dia;
  const fis = liga ? fisicoEm(c.save, liga.clubes, diaRef) : recuperar(c.save.fisico, diaRef);
  const fora = (id: number) => desfalque(fis, id, diaRef, prox?.comp.id);
  const amarelosDe = (id: number) => (prox ? (fis.jogadores[id]?.amarelos?.[prox.comp.id] ?? 0) : 0);
  const nac = pais(t.nacionalidade);
  const fin = liga?.financas;
  const lim = liga ? limites(liga, livro) : null;
  const jogou = Object.values(c.save.resultados).some((r) => r.length > 0);
  const base = clube && liga ? (liga.base.get(clube.id) ?? []) : [];
  const emprestimos = clube && liga ? emprestimosDoClube(liga, clube.id) : { recebidos: [], cedidos: [] };
  const janela = janelaAberta(c.save.dia);
  // a janela fecha no meio do caminho? (jogar vai até a data do jogo; "avançar 1 semana" para na véspera dele)
  const fimDaJanela = deDia(c.save.dia).getUTCMonth() + 1 <= 3 ? "31 de março" : "31 de julho";
  const fechaAoJogar = janela && !!prox && !janelaAberta(prox.jogo.data);
  const fechaNaSemana = janela && !janelaAberta(Math.min(prox ? prox.jogo.data - 1 : c.save.dia + 7, c.save.dia + 7));
  const escalacao = liga?.escalacao;
  const porId = new Map((elenco ?? []).map((j) => [j.id, j]));
  const estat = estatDe(c.save);
  const titulares = escalacao ? escalacao.xi.map((id) => porId.get(id)) : [];
  const forca = escalacao ? forcaDaEscalacao(FORMACOES[escalacao.formacao], titulares).geral : 0;
  // mata-mata decidido nos pênaltis no seu último jogo
  const penaltis = (() => {
    if (!ult?.jogo.chave) return null;
    const cf = es.flatMap((e) => e.confrontos).find((x) => x.chave === ult.jogo.chave && (x.a === clube?.id || x.b === clube?.id));
    if (!cf?.vencedor || (cf.volta === undefined && ult.jogo.volta)) return null;
    const ga = (cf.ida?.[0] ?? 0) + (cf.volta?.[0] ?? 0);
    const gb = (cf.ida?.[1] ?? 0) + (cf.volta?.[1] ?? 0);
    return ga === gb ? cf.vencedor : null;
  })();
  const dataPartida = (d: number) => deDia(d).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" }).replace(/\./g, "");

  const dica = !clube
    ? "Carregando o vestiário..."
    : oferta
      ? `Olha só, professor: o ${oferta.clube.nome} quer você! Aceite, negocie ou recuse a proposta aqui embaixo.`
      : acabou
      ? bal?.demitido
        ? "Que fase, professor... A diretoria te demitiu. Escolha uma das propostas e bola pra frente!"
        : "Temporada encerrada! Veja o balanço, as propostas e comece a próxima temporada."
      : c.save.partida
        ? "Tem uma partida em andamento. Volte para ela e termine o jogo."
        : !prox
          ? "Acabaram os jogos do seu time nesta temporada. Aproveite a janela para reforçar o elenco ou vá direto para o fim da temporada."
        : jogou
          ? "Bora pro próximo jogo, professor! Confira a escalação e entre em campo."
          : `Temporada ${c.save.temporada} no ${clube.nome}! Objetivo da diretoria: ${obj?.texto}. Confira a escalação e entre em campo.`;

  const tiles: { label: string; icon: string; fallback: IconName; badge?: number; acao: () => void }[] = [
    { label: "Elenco", icon: "icon-elenco", fallback: "cards", acao: () => setAba("elenco") },
    { label: "Escalação", icon: "icon-tatica", fallback: "clipboard", acao: () => router.push("/escalacao") },
    { label: "Campeonatos", icon: "icon-liga", fallback: "trophy", acao: () => setAba("campeonatos") },
    { label: "Mercado", icon: "icon-leilao", fallback: "gavel", badge: propostasVenda.length, acao: () => router.push(propostasVenda.length ? "/mercado#propostas" : "/mercado") },
    { label: "Caixa de entrada", icon: "icon-caixa", fallback: "mail", badge: novas, acao: abrirCaixa },
    { label: "Carreira", icon: "icon-ranking", fallback: "star", acao: () => setAba("carreira") },
  ];

  /* ─── cartão do próximo jogo (ou do fim da temporada) ─── */
  const proximoJogoCard =
    acabou && bal && clube && liga ? (
      <Papel className="p-4 sm:p-5">
        <Virada b={bal} es={es} clube={clube} liga={liga} ano={c.save.temporada} ocupado={avancando} onComecar={comecar} />
      </Papel>
    ) : (
      <Panel tut="proximo-jogo" className="relative overflow-hidden !p-0">
        <div className="pitch absolute inset-0 opacity-25" aria-hidden />
        <div className="relative p-4 sm:p-5">
          {prox && liga ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className={`tag ${c.save.partida ? "!bg-[var(--red)] text-white" : "!bg-[var(--sky)]"}`}>{c.save.partida ? "Partida em andamento" : "Próximo jogo"}</span>
                <span className="flex min-w-0 items-center gap-1.5 text-xs font-extrabold text-white/70">
                  <LogoCompeticao id={prox.comp.id} className="h-7 w-7" />
                  <span className="truncate">{prox.comp.name} · {prox.jogo.fase}</span>
                </span>
              </div>
              <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                {[prox.jogo.casa, null, prox.jogo.fora].map((id, k) =>
                  id ? (
                    <div key={k} className="flex min-w-0 flex-col items-center text-center">
                      <EscudoClube clube={liga.clubes.get(id)!} tamanho={128} className="h-20 w-20 sm:h-24 sm:w-24" />
                      <p className="mt-1.5 line-clamp-2 text-sm font-extrabold leading-tight">{liga.clubes.get(id)?.nome}</p>
                      {id !== clube?.id && <span className="mt-0.5 rounded bg-white/15 px-1 text-[0.55rem] font-extrabold uppercase">CPU</span>}
                    </div>
                  ) : (
                    <div key={k} className="flex flex-col items-center">
                      <span className="t-display text-3xl text-[var(--sun)]">VS</span>
                      <span className="t-num mt-1 rounded-lg bg-[var(--ink)] px-2 py-0.5 text-xs capitalize">{dataPartida(prox.jogo.data)}</span>
                      <span className="mt-1 text-[0.7rem] font-extrabold text-[var(--sun)]">{prox.jogo.casa === clube?.id ? "em casa" : "fora de casa"}</span>
                    </div>
                  ),
                )}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <Link href="/escalacao" data-tut="btn-escalacao" className="btn btn-paper">
                  Escalação
                </Link>
                <Link
                  href="/partida"
                  data-tut="btn-jogar"
                  onClick={(e) => {
                    // jogar agora passa do fim da janela: avisa antes
                    if (!c.save.partida && fechaAoJogar) {
                      e.preventDefault();
                      setAvisoJanela("jogar");
                    }
                  }}
                  className={`btn btn-green ${c.nuvem === "conflito" ? "pointer-events-none opacity-60" : ""}`}
                >
                  <Icon name="play" className="h-5 w-5" />
                  {c.save.partida ? "Voltar ao jogo" : "Jogar"}
                </Link>
              </div>
              <Link href="/escalacao#adversario" className="mt-2 block text-center text-xs font-extrabold text-[var(--sun)] underline-offset-2 hover:underline">
                Ver relatório do adversário
              </Link>
              {janela && !c.save.partida && prox.jogo.data - 1 > c.save.dia && (
                <button type="button" onClick={() => (fechaNaSemana ? setAvisoJanela("semana") : avancarDias(7))} disabled={avancando || c.nuvem === "conflito"} className="mt-2 w-full rounded-xl border-[3px] border-white/20 py-2 text-sm font-extrabold text-white/85 hover:bg-white/10 disabled:opacity-60">
                  {avancando ? "Avançando..." : "Avançar 1 semana (janela de transferências)"}
                </button>
              )}
            </>
          ) : (
            <div className="text-center">
              <span className="tag !bg-[var(--sky)]">Temporada {c.save.temporada}</span>
              <p className="mt-3 font-bold">{liga ? "Seu clube já fez todos os jogos da temporada. Os outros campeonatos ainda estão rolando." : "Carregando o calendário..."}</p>
              {liga && (
                <>
                  <button type="button" onClick={() => (janela ? setAvisoJanela("fim") : avancarDias())} disabled={avancando} className="btn btn-green mt-4">
                    <Icon name="play" className="h-5 w-5" />
                    {avancando ? "Avançando..." : "Ir para o fim da temporada"}
                  </button>
                  {janela && (
                    <button type="button" onClick={() => (fechaNaSemana ? setAvisoJanela("semana") : avancarDias(7))} disabled={avancando} className="mx-auto mt-2 block w-full max-w-sm rounded-xl border-[3px] border-white/20 py-2 text-sm font-extrabold text-white/85 hover:bg-white/10 disabled:opacity-60">
                      Avançar 1 semana (janela de transferências)
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {ult && liga && (
            <p className="mt-3 flex items-center justify-center gap-2 border-t border-white/10 pt-3 text-xs font-bold text-white/70">
              Último jogo:
              <span className="flex items-center gap-1.5 text-white">
                <EscudoClube clube={liga.clubes.get(ult.jogo.casa)!} className="h-5 w-5" />
                <span className="t-num">
                  {ult.placar[0]} × {ult.placar[1]}
                </span>
                <EscudoClube clube={liga.clubes.get(ult.jogo.fora)!} className="h-5 w-5" />
              </span>
              {penaltis && <span className="text-[var(--sun)]">· {liga.clubes.get(penaltis)?.nome} avançou nos pênaltis</span>}
            </p>
          )}
        </div>
      </Panel>
    );

  return (
    <div className="flex min-h-dvh flex-col">
      {/* barra de status */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[var(--ink)] bg-[var(--night-2)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-3 sm:px-6">
          <span className="hidden 2xl:block">
            <Logo />
          </span>
          <span className="hidden h-8 w-px bg-white/15 2xl:block" />
          {clube && <EscudoClube clube={clube} className="h-10 w-10 shrink-0" />}
          <div className="min-w-0 flex-1">
            <p className="t-heading truncate text-white">{clube?.nome ?? c.local.resumo.c}</p>
            <p className="flex min-w-0 items-center gap-1 text-xs font-bold text-white/60">
              {minhaComp && <LogoCompeticao id={minhaComp.comp.id} className="h-5 w-5 !rounded-md !border-[1.5px] !p-px" />}
              <span className="truncate">
              {minhaComp?.comp.name ?? c.local.resumo.l}
              {minhaComp && clube ? ((x) => (x ? ` · ${x}` : ""))(suaPosicao(minhaComp, clube.id)) : posicao ? ` · ${posicao}º lugar` : ""}
              </span>
            </p>
          </div>
          {livro && (
            <button type="button" onClick={() => { setAba("financas"); window.scrollTo({ top: 0 }); }} className="hidden h-10 shrink-0 items-center gap-1.5 rounded-xl border-[3px] border-[var(--ink)] bg-white/10 px-2 text-white hover:bg-white/20 sm:flex" title="Caixa do clube">
              <img src="/art/icon-moeda.webp" alt="" className="h-5 w-5 object-contain" />
              <span className={`t-num text-sm leading-none ${livro.saldo < 0 ? "text-[#ff8a8a]" : "text-[var(--sun)]"}`}>{dinheiro(livro.saldo).replace("R$ ", "")}</span>
            </button>
          )}
          {admin && (
            <Link href="/admin" title="Painel do admin" className="flex h-10 shrink-0 items-center gap-1 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--purple)] px-2 text-xs font-extrabold text-white hover:brightness-110">
              <Icon name="lock" className="h-4 w-4" />
              <span className="max-[379px]:hidden">Admin</span>
            </Link>
          )}
          <button type="button" onClick={abrirCaixa} aria-label={`Caixa de entrada${novas ? `: ${novas} nova${novas > 1 ? "s" : ""}` : ""}`} className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border-[3px] border-[var(--ink)] bg-white/10 text-white hover:bg-white/20">
            <img src="/art/icon-caixa.webp" alt="" className="h-7 w-7 object-contain" />
            {novas > 0 && <span className="t-num absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--red)] px-1 text-[0.6rem] text-white">{novas > 9 ? "9+" : novas}</span>}
          </button>
          <span className="flex shrink-0 flex-col items-center rounded-xl border-[3px] border-[var(--ink)] bg-[var(--sun)] px-2.5 py-0.5 text-[var(--ink)]" title={`Reputação: ${seloReputacao(t.reputacao)}`}>
            <span className="text-[0.55rem] font-extrabold uppercase leading-none tracking-wider">Rep</span>
            <span className="t-num text-lg leading-none">{t.reputacao}</span>
          </span>
          <nav aria-label="Seções" className="ml-2 hidden gap-1 lg:flex">
            {NAV.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setAba(n.id)}
                aria-current={aba === n.id ? "page" : undefined}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-extrabold transition-colors ${aba === n.id ? "bg-[var(--sun)] text-[var(--ink)]" : "text-white/80 hover:bg-white/10"}`}
              >
                <NavIcon icon={n.icon} fallback={n.fallback} className="h-6 w-6" />
                {n.label}
              </button>
            ))}
            {/* divulgação: espaço "nav-online" (spec, seção 4.2) */}
            <a href={ONLINE_URL("nav-online")} className="flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-extrabold text-white/80 hover:bg-white/10">
              <NavIcon icon="icon-pvp" fallback="swap" className="h-6 w-6" />
              Online
            </a>
          </nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 px-3 pb-28 pt-4 sm:px-6 lg:pb-10">
        <AvisoFlutuante texto={erro} tipo="erro" onFechar={() => setErro(null)} ms={10000} />
        <AvisoFlutuante texto={nota} onFechar={() => setNota(null)} />
        {c.nuvem === "conflito" && (
          <div className="mb-4 rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--orange)] p-4 text-[var(--ink)] shadow-[0_5px_0_var(--ink)]">
            <p className="t-heading">Esta carreira foi alterada em outro aparelho</p>
            <p className="mt-1 text-sm font-semibold">Escolha qual versão continua. A outra será descartada.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button type="button" disabled={resolvendo} onClick={() => resolver("aparelho")} className="btn btn-paper btn-sm">
                Ficar com a deste aparelho
              </button>
              <button type="button" disabled={resolvendo} onClick={() => resolver("nuvem")} className="btn btn-paper btn-sm">
                Ficar com a da nuvem
              </button>
            </div>
          </div>
        )}

        {/* fora da tela inicial: voltar sempre no mesmo lugar, no topo */}
        {aba !== "inicio" && (
          <button
            type="button"
            onClick={() => {
              setAba("inicio");
              window.scrollTo({ top: 0 });
            }}
            className="mb-4 flex w-fit items-center gap-1 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--paper)] px-3 py-1.5 text-sm font-extrabold text-[var(--ink)] shadow-[0_3px_0_var(--ink)]"
          >
            <Icon name="back" className="h-4 w-4" />
            Voltar para a sede
          </button>
        )}

        {aba === "inicio" && (
          <>
            {avisoGeral && <AvisoFaixa texto={avisoGeral.texto} tipo={avisoGeral.tipo} />}
            <MascotTipInline mascot={mascot} always>
              {dica}
            </MascotTipInline>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
              <div className="flex min-w-0 flex-col gap-4">
                {oferta && liga && <PropostaEmprego key={`${oferta.clube.id}:${oferta.dia}:${oferta.tent}`} o={oferta} liga={liga} ocupado={avancando} aviso={avisoOferta} onResponder={(acao, pedido) => responder(oferta, acao, pedido)} />}
                {proximoJogoCard}

                {propostasVenda.length > 0 && (
                  <Link href="/mercado#propostas" className="flex items-center gap-3 rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--sun)] px-4 py-3 text-sm font-extrabold text-[var(--ink)] shadow-[0_4px_0_var(--ink)]">
                    <Icon name="bolt" className="h-5 w-5 shrink-0" />
                    <span className="min-w-0 flex-1">{propostasVenda.length === 1 ? "1 proposta" : `${propostasVenda.length} propostas`} pelos seus jogadores</span>
                    <Icon name="chevron-right" className="h-5 w-5 shrink-0" />
                  </Link>
                )}

                {/* atalhos */}
                <div data-tut="atalhos" className="grid grid-cols-3 gap-2 sm:gap-3">
                  {tiles.map((x) => (
                    <button
                      key={x.label}
                      type="button"
                      onClick={x.acao}
                      className="relative flex flex-col items-center rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--paper)] px-1 pb-2.5 pt-3 text-[var(--ink)] shadow-[0_4px_0_var(--ink)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_var(--ink)]"
                    >
                      {!!x.badge && (
                        <span className="t-num absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[var(--ink)] bg-[var(--red)] px-1 text-[0.6rem] text-white">{x.badge}</span>
                      )}
                      <NavIcon icon={x.icon} fallback={x.fallback} className="h-10 w-10 sm:h-14 sm:w-14" />
                      <span className="mt-1.5 text-[0.7rem] font-extrabold sm:text-sm">{x.label}</span>
                    </button>
                  ))}
                </div>

                {/* divulgação: espaço "home-hero" (spec, seção 4.2) */}
                <PromoSlot espaco="home-hero" />
              </div>

              {/* coluna do clube: time titular, técnico e save */}
              <div className="flex min-w-0 flex-col gap-4">
                <Panel>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="t-heading">Time titular</p>
                    <Link href="/escalacao" className="text-xs font-extrabold text-[var(--sun)]">
                      Editar escalação <Icon name="arrow-right" className="inline h-3.5 w-3.5 align-[-2px]" />
                    </Link>
                  </div>
                  {escalacao ? (
                    <>
                      <CampoTitular formacao={FORMACOES[escalacao.formacao]} titulares={titulares} cores={clube ? [clube.cor1, clube.cor2] : undefined} className="mx-auto max-w-[380px]" />
                      <p className="mt-2 text-center text-xs font-bold text-white/60">
                        {FORMACOES[escalacao.formacao].name} · {POSTURAS[escalacao.postura]?.label} · Força {forca}
                      </p>
                      <p className="mt-1 text-center text-xs font-bold text-white/60">
                        Moral {textoMoral(fis.moral).toLowerCase()} · Treino {TREINOS[fis.treino]?.nome.toLowerCase()}
                      </p>
                      {(() => {
                        const desf = escalacao.xi.filter((id) => fora(id));
                        if (!desf.length) return null;
                        return (
                          <Link href="/escalacao" className="mt-2 block rounded-xl border-2 border-[var(--sun)] bg-black/20 px-3 py-2 text-xs font-bold text-[var(--sun)]">
                            {desf.map((id) => porId.get(id)?.nome).join(", ")} não {desf.length > 1 ? "podem" : "pode"} jogar o próximo jogo ({desf.map((id) => (fora(id)!.motivo === "lesao" ? "lesão" : "suspensão")).join(", ")}). Ajuste a escalação →
                          </Link>
                        );
                      })()}
                    </>
                  ) : (
                    <p className="py-8 text-center text-sm text-white/60">Carregando...</p>
                  )}
                </Panel>

                <Panel tut="diretoria" className="flex items-center gap-3">
                  <AvatarSvg avatar={t.avatar} className="h-16 w-16 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="t-heading truncate">{t.nome}</p>
                    <p className="truncate text-xs font-bold text-white/60">
                      Rep. {t.reputacao} · {seloReputacao(t.reputacao)} · {obj?.texto ?? ""}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2" title="Confiança da diretoria">
                      <span className="text-[0.6rem] font-extrabold uppercase text-white/55">Diretoria</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
                        <span className={`block h-full ${confAoVivo >= 50 ? "bg-[var(--grass)]" : confAoVivo >= 30 ? "bg-[var(--sun)]" : "bg-[var(--red)]"}`} style={{ width: `${confAoVivo}%` }} />
                      </span>
                    </div>
                  </div>
                </Panel>

                {livro && (
                  <button type="button" data-tut="caixa-clube" onClick={() => { setAba("financas"); window.scrollTo({ top: 0 }); }} className="flex items-center gap-3 rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--night-2)] p-4 text-left text-white shadow-[0_5px_0_var(--ink)] hover:bg-[#2a2170]">
                    <img src="/art/icon-moeda.webp" alt="" className="h-10 w-10 shrink-0 object-contain" />
                    <span className="min-w-0 flex-1">
                      <span className="t-heading block">Caixa do clube</span>
                      <span className={`block text-sm font-extrabold ${livro.saldo < 0 ? "text-[#ff8a8a]" : "text-[var(--sun)]"}`}>{dinheiro(livro.saldo)}</span>
                      <span className="block truncate text-xs font-bold text-white/60">Verba para contratar: {reais(lim?.verbaLivre ?? 0)}</span>
                    </span>
                    <Icon name="chevron-right" className="h-5 w-5 shrink-0 opacity-60" />
                  </button>
                )}

                {livro && clube && (
                  <button type="button" onClick={() => { setAba("estrutura"); window.scrollTo({ top: 0 }); }} className="flex items-center gap-3 rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--night-2)] p-4 text-left text-white shadow-[0_5px_0_var(--ink)] hover:bg-[#2a2170]">
                    <img src="/art/icon-treino.webp" alt="" className="h-10 w-10 shrink-0 object-contain" />
                    <span className="min-w-0 flex-1">
                      <span className="t-heading block">Estrutura do clube</span>
                      <span className="block truncate text-xs font-bold text-white/70">
                        {SETORES.map((st, k) => `${st.curto} ${nivel(c.save, clube, k, c.save.dia)}`).join(" · ")}
                        {SETORES.some((_, k) => obraEmAndamento(c.save, clube.id, k, c.save.dia)) ? " · em obras" : ""}
                      </span>
                    </span>
                    <Icon name="chevron-right" className="h-5 w-5 shrink-0 opacity-60" />
                  </button>
                )}

                {caixa && caixa.n.filter((n) => !n.online).length > 0 && (
                  <Panel>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="t-heading">Notícias</p>
                      <button
                        type="button"
                        onClick={() => {
                          setAbaCaixa("noticias");
                          abrirCaixa();
                        }}
                        className="text-xs font-extrabold text-[var(--sun)]"
                      >
                        Ver todas <Icon name="arrow-right" className="inline h-3.5 w-3.5 align-[-2px]" />
                      </button>
                    </div>
                    <ul className="grid gap-2">
                      {caixa.n
                        .filter((n) => !n.online)
                        .slice(0, 4)
                        .map((n) => (
                          <li key={n.id} className="flex items-start gap-2">
                            {n.clubes?.[0] && liga?.clubes.get(n.clubes[0]) && <EscudoClube clube={liga.clubes.get(n.clubes[0])!} className="mt-0.5 h-6 w-6 shrink-0" />}
                            <span className="min-w-0">
                              <span className="block text-sm font-bold leading-snug">{n.titulo}</span>
                              <span className="block text-[0.7rem] font-bold text-white/55">
                                {diaCurto(n.dia)}
                                {n.texto ? ` · ${n.texto}` : ""}
                              </span>
                            </span>
                          </li>
                        ))}
                    </ul>
                  </Panel>
                )}

                {/* divulgação: espaço "home-side" (coluna lateral; no celular, fim da página) */}
                <PromoSlot espaco="home-side" />

              </div>
            </div>
          </>
        )}

        {aba === "elenco" && (
          <div className="flex flex-col gap-4">
            {/* treino da semana (spec, Fase 3) */}
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="t-heading">Treino</p>
                <span className="text-xs font-bold text-white/60">Moral do time: {textoMoral(fis.moral)}</span>
              </div>
              <div role="radiogroup" aria-label="Intensidade do treino" className="mt-2 grid grid-cols-3 gap-2">
                {TREINOS.map((x, i) => (
                  <button key={x.nome} type="button" role="radio" aria-checked={fis.treino === i} onClick={() => treinar(i)} className={`rounded-xl border-[3px] border-[var(--ink)] py-1.5 text-sm font-extrabold ${fis.treino === i ? "bg-[var(--sun)] text-[var(--ink)]" : "bg-white/10 text-white hover:bg-white/20"}`}>
                    {x.nome}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-white/70">{TREINOS[fis.treino]?.texto} Na virada do ano, a evolução dos jovens conta a média do treino na temporada. O % ao lado de cada jogador é a condição física: cansado rende menos e se recupera dia a dia.</p>
            </Panel>
            <Papel>
              <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--ink)] px-4 py-3 sm:px-6">
                <h2 className="t-heading text-xl">Elenco</h2>
                <span className="flex items-center gap-2">
                  {elenco && elenco.length > 0 && <span className="tag !mt-0">{elenco.length} jogadores</span>}
                  <Glossario />
                  {elenco && elenco.length > 0 && (
                    <button type="button" onClick={() => setGerenciar((g) => !g)} aria-pressed={gerenciar} className="btn btn-paper btn-sm">
                      {gerenciar ? "Pronto" : "Gerenciar"}
                    </button>
                  )}
                </span>
              </div>
              {elenco === null ? (
                <p className="p-5 text-center font-bold opacity-60">Carregando...</p>
              ) : (
                <ul className="divide-y-2 divide-[var(--cream)]">
                  {elenco.map((j) => (
                    <li key={j.id} className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-3 py-2 sm:flex-nowrap sm:gap-3 sm:px-6">
                      <span title={NOME_POSICAO[j.posicao]} className="w-11 shrink-0 rounded-md border-2 border-[var(--ink)] bg-[var(--cream)] py-0.5 text-center text-xs font-extrabold">
                        {j.posicao}
                      </span>
                      <RostoJogador id={j.id} cor1={clube?.cor1} cor2={clube?.cor2} className="h-9 w-9 shrink-0" />
                      <span className={`min-w-0 flex-1 ${fora(j.id) ? "opacity-50" : ""}`}>
                        {gerenciar ? (
                          <span className="block truncate font-bold">{j.nome}</span>
                        ) : (
                          <button type="button" onClick={() => setJogadorAberto(j.id)} className="block max-w-full truncate text-left font-bold hover:underline">
                            {j.nome}
                          </button>
                        )}
                        <span className="flex gap-1.5 truncate text-[0.65rem] font-bold">
                          {(j as JogadorNoAno).emprestimo ? (
                            <span className="text-[#1a7fb0]">emprestado pelo {liga?.clubes.get((j as JogadorNoAno).emprestimo!.de)?.sigla ?? "clube"} até dez</span>
                          ) : null}
                          {!(j as JogadorNoAno).emprestimo && (() => {
                            const ate = (j as JogadorNoAno).contratoAte;
                            return ate ? <span className={ate <= c.save.temporada ? "text-[var(--orange)]" : "opacity-55"}>{ate <= c.save.temporada ? "contrato acaba este ano" : `contrato até ${ate}`}</span> : null;
                          })()}
                          {!!((fis.jogadores[j.id]?.tit ?? 0) + (fis.jogadores[j.id]?.ent ?? 0)) && <span className="opacity-55">· {(fis.jogadores[j.id]?.tit ?? 0) + (fis.jogadores[j.id]?.ent ?? 0)} jogos</span>}
                          {!!estat.meus[j.id]?.g && <span className="opacity-55">· {estat.meus[j.id]!.g} gol{estat.meus[j.id]!.g === 1 ? "" : "s"}</span>}
                          {fis.jogadores[j.id]?.prom && <span className={fis.jogadores[j.id]!.prom![2] ? "text-[var(--red)]" : "text-[var(--grass-2)]"}>{fis.jogadores[j.id]!.prom![2] ? "· promessa quebrada" : "· prometido titular"}</span>}
                        </span>
                      </span>
                      <StatusJogador cond={condicao(fis, j.id)} fora={fora(j.id)} amarelos={amarelosDe(j.id)} compacto={gerenciar} />
                      <span className="hidden w-14 shrink-0 text-right text-sm font-semibold opacity-60 min-[400px]:block">{idadeEm(j.nascimento, c.save.temporada) || "—"} anos</span>
                      {j.variacao !== undefined && (
                        <span title="Desde a temporada passada" className={`w-8 shrink-0 text-right text-xs font-extrabold ${j.variacao > 0 ? "text-[var(--grass-2)]" : j.variacao < 0 ? "text-[var(--red)]" : "opacity-40"}`}>
                          {j.variacao > 0 ? `▲${j.variacao}` : j.variacao < 0 ? `▼${-j.variacao}` : "="}
                        </span>
                      )}
                      <span className="t-heading w-10 shrink-0 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{j.geral}</span>
                      {!gerenciar && aVenda.has(j.id) && <span className="shrink-0 rounded-md bg-[var(--sun)] px-1.5 text-[0.6rem] font-extrabold uppercase">À venda</span>}
                      {gerenciar && (
                      <div className="flex w-full flex-wrap justify-end gap-1.5 sm:w-auto sm:flex-nowrap">
                      {!(j as JogadorNoAno).emprestimo && janela && liga && (() => {
                        const motivo = motivoSemCessao(c.save, liga, j as JogadorNoAno);
                        const destino = motivo ? null : destinoCessao(c.save, liga, j);
                        if (cedendo === j.id && destino)
                          return (
                            <button type="button" disabled={avancando} onClick={() => emprestar(j, destino.id)} title={`Emprestar ao ${destino.nome} até dezembro`} className="shrink-0 rounded-lg border-2 border-[var(--ink)] bg-[var(--sky)] px-2 py-0.5 text-xs font-extrabold">
                              Confirmar → {destino.sigla}
                            </button>
                          );
                        return (
                          <button type="button" disabled={!destino} onClick={() => setCedendo(j.id)} title={motivo ?? (destino ? "Emprestar até dezembro a um clube onde ele joga sempre" : "Nenhum clube quer ele emprestado agora")} className="shrink-0 rounded-lg border-2 border-[var(--ink)] bg-white px-2 py-0.5 text-xs font-extrabold hover:bg-[var(--cream)] disabled:opacity-40">
                            Emprestar
                          </button>
                        );
                      })()}
                      {!(j as JogadorNoAno).emprestimo && ((j as JogadorNoAno).contratoAte ?? 9999) <= c.save.temporada && !renovados.has(j.id) && (
                        <button type="button" onClick={() => setRenovar(j)} className="shrink-0 rounded-lg border-2 border-[var(--ink)] bg-[var(--grass)] px-2 py-0.5 text-xs font-extrabold">
                          Renovar
                        </button>
                      )}
                      {!(j as JogadorNoAno).emprestimo && (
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
                      {!(j as JogadorNoAno).emprestimo &&
                        (confirmar === j.id ? (
                          <button type="button" disabled={avancando} onClick={() => decisao(j.id, ACAO.dispensar)} className="shrink-0 rounded-lg border-2 border-[var(--ink)] bg-[var(--red)] px-2 py-0.5 text-xs font-extrabold text-white">
                            Confirmar
                          </button>
                        ) : (
                          <button type="button" onClick={() => setConfirmar(j.id)} className="shrink-0 rounded-lg border-2 border-[var(--ink)] bg-white px-2 py-0.5 text-xs font-extrabold hover:bg-[var(--cream)]">
                            Dispensar
                          </button>
                        ))}
                      </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Papel>

            {/* emprestados a outros clubes (voltam na virada) */}
            {emprestimos.cedidos.length > 0 && (
              <Papel>
                <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--ink)] px-4 py-3 sm:px-6">
                  <h2 className="t-heading text-xl">Emprestados a outros clubes</h2>
                  <span className="tag !mt-0">voltam em janeiro</span>
                </div>
                <ul className="divide-y-2 divide-[var(--cream)]">
                  {emprestimos.cedidos.map((j) => {
                    const onde = liga?.clubes.get(j.emprestimo!.para);
                    return (
                      <li key={j.id} className="flex items-center gap-2.5 px-3 py-2 sm:gap-3 sm:px-6">
                        <span className="w-11 shrink-0 rounded-md border-2 border-[var(--ink)] bg-[var(--cream)] py-0.5 text-center text-xs font-extrabold">{j.posicao}</span>
                        <RostoJogador id={j.id} cor1={clube?.cor1} cor2={clube?.cor2} className="h-9 w-9 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">{j.nome}</span>
                          <span className="block truncate text-[0.65rem] font-bold opacity-60">
                            jogando no {onde?.nome ?? "outro clube"}
                            {(j.contratoAte ?? 9999) <= c.save.temporada ? " · contrato acaba: volta e sai livre" : ""}
                          </span>
                        </span>
                        {onde && <EscudoClube clube={onde} className="h-8 w-8 shrink-0" />}
                        <span className="t-heading w-10 shrink-0 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{j.geral}</span>
                      </li>
                    );
                  })}
                </ul>
              </Papel>
            )}

            {/* estatísticas da temporada (jogos ao vivo) */}
            {elenco && elenco.length > 0 && (
              <Papel>
                <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--ink)] px-4 py-3 sm:px-6">
                  <h2 className="t-heading text-xl">Estatísticas da temporada</h2>
                  <span className="tag !mt-0">{c.save.temporada}</span>
                </div>
                {(() => {
                  const linhas = elenco
                    .map((j) => ({ j, l: estat.meus[j.id] }))
                    .filter((x) => x.l && x.l.j > 0)
                    .sort((a, b) => b.l!.g - a.l!.g || b.l!.a - a.l!.a || b.l!.j - a.l!.j);
                  if (!linhas.length) return <p className="p-5 text-center text-sm font-bold opacity-70">Jogue partidas ao vivo para ver gols, assistências e notas aqui.</p>;
                  return (
                    <div className="px-3 py-2 sm:px-6">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-[0.65rem] uppercase opacity-60">
                            <th className="py-1 font-extrabold">Jogador</th>
                            <th className="w-8 text-right font-extrabold" title="Jogos">J</th>
                            <th className="w-8 text-right font-extrabold" title="Gols">G</th>
                            <th className="w-8 text-right font-extrabold" title="Assistências">A</th>
                            <th className="w-12 text-right font-extrabold" title="Nota média">Nota</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y-2 divide-[var(--cream)]">
                          {linhas.map(({ j, l }) => (
                            <tr key={j.id} className="font-bold">
                              <td className="max-w-0 py-1.5">
                                <button type="button" onClick={() => setJogadorAberto(j.id)} className="block max-w-full truncate text-left hover:underline">
                                  <span className="mr-1.5 text-[0.65rem] opacity-55">{j.posicao}</span>
                                  {j.nome}
                                </button>
                              </td>
                              <td className="text-right">{l!.j}</td>
                              <td className="text-right">{l!.g}</td>
                              <td className="text-right">{l!.a}</td>
                              <td className="text-right">{notaMedia(l!).toFixed(1).replace(".", ",")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </Papel>
            )}

            {/* categorias de base (spec, seção 10.8) */}
            <Papel>
              <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--ink)] px-4 py-3 sm:px-6">
                <h2 className="t-heading text-xl">Categorias de base</h2>
                <span className="tag !mt-0">{base.length} jovens</span>
              </div>
              {base.length === 0 ? (
                <p className="p-5 text-center text-sm font-bold opacity-70">Nenhum jovem esperando. Uma nova turma chega no começo de cada temporada.</p>
              ) : (
                <ul className="divide-y-2 divide-[var(--cream)]">
                  {[...base]
                    .sort((a, b) => b.potencial - a.potencial)
                    .map((j) => {
                      const cheio = (elenco?.length ?? 0) >= LIMITE_ELENCO;
                      return (
                        <li key={j.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
                          <span title={NOME_POSICAO[j.posicao]} className="w-11 shrink-0 rounded-md border-2 border-[var(--ink)] bg-[var(--cream)] py-0.5 text-center text-xs font-extrabold">
                            {j.posicao}
                          </span>
                          <RostoJogador id={j.id} cor1={clube?.cor1} cor2={clube?.cor2} className="h-9 w-9 shrink-0" />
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
              <p className="border-t-[3px] border-[var(--cream)] px-4 py-2 text-xs font-semibold opacity-60 sm:px-6">Quem não for promovido até os 21 anos deixa o clube. Elenco principal: até {LIMITE_ELENCO} jogadores.</p>
              {clube && (
                <div className="border-t-[3px] border-[var(--ink)] px-4 py-3 sm:px-6">
                  <p className="t-heading">Investimento na base</p>
                  <p className="text-xs font-semibold opacity-65">Vale para a turma que chega na próxima temporada. O custo sai do caixa todo mês.</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {NIVEIS_BASE.map((n, i) => {
                      const ativo = baseDe(c.save).invest === i;
                      return (
                        <button key={n.nome} type="button" aria-pressed={ativo} disabled={avancando} onClick={() => investirBase(i)} className={`rounded-xl border-[3px] border-[var(--ink)] px-2 py-2 text-left disabled:opacity-60 ${ativo ? "bg-[var(--sun)] shadow-[0_3px_0_var(--ink)]" : "bg-white hover:bg-[var(--cream)]"}`}>
                          <span className="t-heading block text-sm">{n.nome}</span>
                          <span className="block text-[0.7rem] font-bold opacity-70">{n.texto}</span>
                          <span className="mt-1 block text-[0.7rem] font-extrabold">{n.custo ? `${reais(custoBase({ ...c.save, base: { ...baseDe(c.save), invest: i } }, clube))}/mês` : "Sem custo"}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs font-semibold opacity-65">Jovem que joga cresce mais; quem fica no banco estagna. Treino forte acelera os jovens e desgasta os veteranos. A partir dos 34 anos, os jogadores podem se aposentar.</p>
                </div>
              )}
            </Papel>
          </div>
        )}

        {aba === "financas" && liga && livro && lim && fin && <Financas livro={livro} previsao={projecao(c.save, liga, livro)} verbaLivre={lim.verbaLivre} folhaLivre={lim.folhaLivre} teto={fin.tetoFolha} temporada={c.save.temporada} onEstrutura={() => { setAba("estrutura"); window.scrollTo({ top: 0 }); }} />}

        {aba === "estrutura" && clube && livro && <Estrutura save={c.save} clube={clube} saldo={livro.saldo} ocupado={avancando || !!c.save.partida || c.nuvem === "conflito"} onObra={obra} />}

        {aba === "campeonatos" && liga && clube && es.length > 0 && <Campeonatos es={es} clube={clube.id} clubes={liga.clubes} temporada={c.save.temporada} artilharia={(e) => artilharia(c.save, liga, e)} nomeJogador={(id) => todosPorId.get(id)?.nome ?? "—"} onJogador={(id) => porId.has(id) && setJogadorAberto(id)} />}

        {aba === "caixa" && caixa && (
          <div className="flex flex-col gap-3">
          <Papel>
            <div className="flex items-center gap-2 border-b-[3px] border-[var(--ink)] p-2.5 sm:px-4" role="tablist">
              {(
                [
                  ["mensagens", `Mensagens${novas ? ` (${novas})` : ""}`],
                  ["noticias", "Notícias"],
                ] as const
              ).map(([id, nome]) => (
                <button key={id} type="button" role="tab" aria-selected={abaCaixa === id} onClick={() => setAbaCaixa(id)} className={`flex-1 rounded-xl border-[3px] border-[var(--ink)] px-3 py-1.5 text-sm font-extrabold sm:flex-none ${abaCaixa === id ? "bg-[var(--sun)]" : "bg-white hover:bg-[var(--cream)]"}`}>
                  {nome}
                </button>
              ))}
            </div>
            {abaCaixa === "mensagens" ? (
              caixa.m.length ? (
                <ul className="divide-y-2 divide-[var(--cream)]">
                  {caixa.m.map((m) => (
                    <ItemMensagem key={m.id} m={m} nova={m.dia > destaqueAte} clubes={liga?.clubes} abrir={(x) => { setAba(x as Aba); window.scrollTo({ top: 0 }); }} />
                  ))}
                </ul>
              ) : (
                <p className="p-6 text-center text-sm font-bold opacity-70">Nenhuma mensagem ainda.</p>
              )
            ) : caixa.n.length ? (
              <ul className="divide-y-2 divide-[var(--cream)]">
                {caixa.n.map((n) =>
                  n.online ? (
                    <li key={n.id}>
                      <a href={n.link} className="flex items-center gap-3 bg-[var(--hot)]/10 px-4 py-3 sm:px-5">
                        <img src="/art/icon-pvp.webp" alt="" className="h-8 w-8 shrink-0 object-contain" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.6rem] font-extrabold uppercase tracking-[0.14em] text-[var(--hot)]">Prancheta Online</span>
                          <span className="block font-bold">{n.titulo}</span>
                        </span>
                        <Icon name="chevron-right" className="h-5 w-5 shrink-0 opacity-60" />
                      </a>
                    </li>
                  ) : (
                    <li key={n.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                      <span className="flex shrink-0 gap-1">
                        {(n.clubes ?? []).slice(0, 2).map((id) => liga?.clubes.get(id) && <EscudoClube key={id} clube={liga.clubes.get(id)!} className="h-8 w-8" />)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-extrabold leading-snug">{n.titulo}</span>
                        <span className="block text-xs font-bold opacity-60">
                          {diaCurto(n.dia)}
                          {n.texto ? ` · ${n.texto}` : ""}
                        </span>
                      </span>
                    </li>
                  ),
                )}
              </ul>
            ) : (
              <p className="p-6 text-center text-sm font-bold opacity-70">As notícias aparecem conforme a temporada anda.</p>
            )}
          </Papel>
          </div>
        )}

        {aba === "carreira" && (
          <div className="flex flex-col gap-4">
            <Papel className="p-4 sm:p-6">
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <AvatarSvg avatar={t.avatar} className="h-32 w-32 shrink-0" />
                <div className="min-w-0 flex-1">
                  <h2 className="t-display text-2xl">{t.nome}</h2>
                  <p className="text-sm font-bold opacity-70">
                    {nac.bandeira} {nac.nome} · {t.idade} anos · {ESTILOS[t.estilo]?.nome}
                  </p>
                  <p className="mt-1 text-sm font-extrabold">
                    Reputação {t.reputacao} · {seloReputacao(t.reputacao)}
                  </p>
                  <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">Atributos do técnico</p>
                  <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                    {ATRIBUTOS_TECNICO.map((nome, i) => (
                      <li key={nome} className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold">{nome}</span>
                        <span className="t-heading w-8 rounded-md bg-[var(--ink)] text-center text-sm text-[var(--sun)]">{t.atributos[i] ?? "—"}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Papel>

            {clube && liga && (() => {
              const rec = recordes(c.save, clube.id, es, (id) => todosPorId.get(id)?.nome ?? "Ex-jogador", (id) => liga.clubes.get(id)?.nome ?? "—", (id) => liga.comps.get(id)?.name ?? id);
              return (
                <Papel>
                  <div className="flex items-center justify-between gap-3 border-b-[3px] border-[var(--ink)] px-4 py-3 sm:px-6">
                    <h2 className="t-heading text-xl">Recordes com você</h2>
                    <span className="tag !mt-0">{clube.sigla}</span>
                  </div>
                  {rec.length === 0 ? (
                    <p className="p-5 text-center text-sm font-bold opacity-70">Nenhum recorde ainda. Jogue partidas ao vivo e eles aparecem aqui.</p>
                  ) : (
                    <ul className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4">
                      {rec.map((r) => (
                        <li key={r.titulo} className="rounded-xl bg-white p-3">
                          <p className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] opacity-60">{r.titulo}</p>
                          <p className="t-heading text-lg leading-tight">{r.valor}</p>
                          {r.jogador !== undefined && porId.has(r.jogador) ? (
                            <button type="button" onClick={() => setJogadorAberto(r.jogador!)} className="block max-w-full truncate text-left text-sm font-extrabold hover:underline">
                              {r.quem}
                            </button>
                          ) : (
                            <p className="truncate text-sm font-extrabold">{r.quem}</p>
                          )}
                          <p className="truncate text-xs font-bold opacity-60">{r.detalhe}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </Papel>
              );
            })()}

            <Papel className="flex flex-wrap items-center gap-3 p-4 sm:px-6">
              <div className="min-w-0 flex-1">
                <p className="t-heading">Ajuda</p>
                <p className="text-sm font-semibold opacity-70">Reveja o passo a passo do começo ou o que significa cada número.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!uid) return;
                  gravarTutorial(uid, 0);
                  setAba("inicio");
                  window.scrollTo({ top: 0 });
                }}
                className="btn btn-paper btn-sm"
              >
                Rever o tutorial
              </button>
              <Glossario />
            </Papel>

            {clube && liga && (
              <PainelEmprego clube={clube} cs={carreiraDe(c.save, liga.clubes)} d={desempenho(c.save, liga, es)} rep={t.reputacao} hoje={c.save.dia} temporada={c.save.temporada} ocupado={avancando || Boolean(c.save.partida)} onCurso={curso} />
            )}

            <Papel className="p-4 sm:p-6">
              <h2 className="t-heading text-xl">Histórico</h2>
              {c.save.historico.length === 0 ? (
                <p className="mt-2 text-sm font-semibold opacity-70">A primeira temporada ainda está em andamento.</p>
              ) : (
                <ul className="mt-3 grid gap-2">
                  {[...c.save.historico].reverse().map((h) => {
                    const cl = liga?.clubes.get(h.clube);
                    const marcas = [h.marcos & 1 ? "Campeão" : "", h.marcos & 2 ? "Acesso" : "", h.marcos & 4 ? "Rebaixado" : "", h.marcos & 16 ? (h.marcos & 32 ? "Demitido no meio da temporada" : "Demitido") : h.marcos & 32 ? "Saiu para outro clube" : ""].filter(Boolean);
                    return (
                      <li key={`${h.ano}:${h.clube}`} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2">
                        <span className="t-heading w-12 shrink-0 text-sm">{h.ano}</span>
                        {cl && <EscudoClube clube={cl} className="h-8 w-8 shrink-0" />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-extrabold">{cl?.nome}</span>
                          <span className="block truncate text-xs font-bold opacity-65">
                            {liga?.comps.get(h.comp)?.name} · {marcas.length ? marcas.join(" · ") : h.marcos & 8 ? "Objetivo cumprido" : "Objetivo não cumprido"}
                          </span>
                        </span>
                        <LogoCompeticao id={h.comp} className="h-8 w-8" />
                        <span className="shrink-0 text-xs font-extrabold opacity-70">Rep. {h.rep}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Papel>

            {/* divulgação: espaço "career" (spec, seção 4.2) */}
            <PromoSlot espaco="career" />

            <p className="text-center">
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
              <span className="mx-3 text-white/30">·</span>
              <Link href="/creditos" className="text-sm font-bold text-white/70 underline-offset-4 hover:text-white hover:underline">
                Créditos e fontes dos dados
              </Link>
              {admin && (
                <>
                  <span className="mx-3 text-white/30">·</span>
                  <Link href="/admin" className="text-sm font-extrabold text-[var(--sun)] underline-offset-4 hover:underline">
                    Painel do admin
                  </Link>
                </>
              )}
            </p>
          </div>
        )}
      </div>

      {jogadorAberto !== null && porId.get(jogadorAberto) && liga && (
        <JogadorModal j={porId.get(jogadorAberto) as JogadorNoAno} save={c.save} clube={clube ?? undefined} clubes={liga.clubes} comps={liga.comps} onFechar={() => setJogadorAberto(null)} />
      )}
      <Tutorial uid={uid} pagina="sede" nova={carreiraNova(c.save)} ativo={aba === "inicio" && !acabou && !demissao && !oferta && !nota} />
      {demissao && clube && liga && <Demissao clube={clube} propostas={demissao.propostas} liga={liga} rep={t.reputacao} ocupado={avancando} onEscolher={assinar} />}

      {avisoJanela && (
        <Confirmacao
          titulo="A janela de transferências vai fechar"
          confirmar={avisoJanela === "jogar" ? "Jogar mesmo assim" : avisoJanela === "fim" ? "Ir para o fim mesmo assim" : "Avançar mesmo assim"}
          cancelar="Ficar na janela"
          ocupado={avancando}
          extra={
            <Link href="/mercado" className="btn btn-paper">
              Ir ao mercado
            </Link>
          }
          onCancelar={() => setAvisoJanela(null)}
          onConfirmar={() => {
            const qual = avisoJanela;
            setAvisoJanela(null);
            if (qual === "jogar") router.push("/partida");
            else avancarDias(qual === "fim" ? undefined : 7);
          }}
        >
          <p>
            A janela fecha em <strong>{fimDaJanela}</strong>.{" "}
            {avisoJanela === "jogar" && prox
              ? `O próximo jogo é em ${deDia(prox.jogo.data).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" })}, depois disso.`
              : avisoJanela === "fim"
                ? "Ir para o fim da temporada passa direto por ela, até 31 de dezembro."
                : "Avançar uma semana passa dessa data."}
          </p>
          {propostasVenda.length > 0 && (
            <p className="mt-2 rounded-xl border-2 border-[var(--ink)] bg-[var(--sun)] px-3 py-2 font-extrabold">
              Você tem {propostasVenda.length} proposta{propostasVenda.length > 1 ? "s" : ""} pelos seus jogadores esperando resposta. {propostasVenda.length > 1 ? "Elas expiram" : "Ela expira"} quando a janela fechar.
            </p>
          )}
          <p className="mt-2">Depois, só dá para contratar jogador sem clube, e propostas pelos seus jogadores só voltam na próxima janela ({proximaJanela(c.save.dia)}).</p>
        </Confirmacao>
      )}

      {renovar && liga && fin && uid && (
        <Renovacao
          j={renovar}
          temporada={c.save.temporada}
          semente={c.save.semente}
          salarioAtual={liga.salarioDe(renovar)}
          folhaLivre={lim?.folhaLivre ?? 0}
          onFechar={() => setRenovar(null)}
          onRenovar={async (sal, anos) => {
            setC(await renovarContrato(uid, c.save, liga, renovar.id, sal, anos));
            setNota(`${renovar.nome} renovou por ${anos} ano${anos > 1 ? "s" : ""}, ganhando ${reais(sal)}/mês.`);
            setRenovar(null);
          }}
        />
      )}

      {/* menu inferior no celular (spec, seção 11) */}
      <nav aria-label="Seções" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t-[3px] border-[var(--ink)] bg-[var(--night-2)] px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => {
              setAba(n.id);
              window.scrollTo({ top: 0 });
            }}
            aria-current={aba === n.id ? "page" : undefined}
            className={`flex flex-col items-center gap-0.5 py-1.5 text-[0.65rem] font-extrabold ${aba === n.id ? "text-[var(--sun)]" : "text-white/70"}`}
          >
            <NavIcon icon={n.icon} fallback={n.fallback} className="h-7 w-7" />
            {n.label}
          </button>
        ))}
        <a href={ONLINE_URL("nav-online")} className="flex flex-col items-center gap-0.5 py-1.5 text-[0.65rem] font-extrabold text-white/70">
          <NavIcon icon="icon-pvp" fallback="swap" className="h-7 w-7" />
          Online
        </a>
      </nav>
    </div>
  );
}

const COR_MSG: Record<Mensagem["tipo"], string> = { diretoria: "bg-[var(--night-2)] text-[var(--sun)]", proposta: "bg-[var(--sun)]", medico: "bg-[var(--red)] text-white", competicao: "bg-[var(--grass)]", mercado: "bg-[var(--sky)]", online: "bg-[var(--hot)] text-white" };
const ARTE_MSG: Record<Mensagem["tipo"], string> = { diretoria: "icon-clube", proposta: "icon-moeda", medico: "icon-medico", competicao: "icon-liga", mercado: "icon-leilao", online: "icon-pvp" };
const ROTULO_MSG: Record<Mensagem["tipo"], string> = { diretoria: "Diretoria", proposta: "Proposta", medico: "Depto. médico", competicao: "Competição", mercado: "Mercado", online: "Prancheta Online" };

function ItemMensagem({ m, nova, clubes, abrir }: { m: Mensagem; nova: boolean; clubes?: Map<number, Clube>; abrir?: (aba: string) => void }) {
  const escudo = m.clubes?.map((id) => clubes?.get(id)).find(Boolean);
  const corpo = (
    <span className="flex items-start gap-3 px-4 py-3 sm:px-5">
      {escudo ? <EscudoClube clube={escudo} className="mt-0.5 h-9 w-9 shrink-0" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-[var(--ink)] bg-white p-0.5 shadow-[0_2px_0_var(--ink)]"><img src={`/art/${ARTE_MSG[m.tipo] ?? "icon-caixa"}.webp`} alt="" className="h-full w-full object-contain" /></span>}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={`rounded-md border-2 border-[var(--ink)] px-1.5 text-[0.6rem] font-extrabold uppercase ${COR_MSG[m.tipo]}`}>{ROTULO_MSG[m.tipo]}</span>
          <span className="text-xs font-bold opacity-60">{diaCurto(m.dia)}</span>
          {nova && <span className="h-2.5 w-2.5 rounded-full bg-[var(--red)]" title="Nova" />}
        </span>
        <span className={`mt-0.5 block leading-snug ${nova ? "font-extrabold" : "font-bold"}`}>{m.titulo}</span>
        <span className="block text-sm opacity-75">{m.texto}</span>
      </span>
      {m.link && <Icon name="chevron-right" className="mt-2 h-5 w-5 shrink-0 opacity-50" />}
    </span>
  );
  if (!m.link) return <li>{corpo}</li>;
  // "aba:x": abre uma aba da própria sede
  if (m.link.startsWith("aba:"))
    return (
      <li>
        <button type="button" onClick={() => abrir?.(m.link!.slice(4))} className="block w-full text-left hover:bg-[var(--cream)]">
          {corpo}
        </button>
      </li>
    );
  return <li>{m.link.startsWith("http") ? <a href={m.link} className="block hover:bg-[var(--cream)]">{corpo}</a> : <Link href={m.link} className="block hover:bg-[var(--cream)]">{corpo}</Link>}</li>;
}
