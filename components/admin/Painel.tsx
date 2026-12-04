"use client";

/* eslint-disable @next/next/no-img-element -- foto do Google vem de fora */
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AvisoFaixa } from "@/components/tp/AvisoFaixa";
import { AvisoFlutuante, Confirmacao } from "@/components/tp/Feedback";
import { Icon } from "@/components/ui/Icon";
import {
  apagarSaveNuvem,
  baixarSave,
  ehEmailAdmin,
  gravarAviso,
  lerAviso,
  lerResumo,
  listarUsuarios,
  reativar,
  souAdmin,
  suspender,
  type Aviso,
  type Contagem,
  type Ordem,
  type PorDia,
  type ResumoAdmin,
  type UsuarioAdmin,
} from "@/lib/admin";
import { supabase } from "@/lib/supabase/cliente";
import { carregarClubes } from "@/lib/tp/data/pacote";
import { desempacotar } from "@/lib/tp/save/codec";
import { ATRIBUTOS_TECNICO, cargoAtual, deDia, MARCO, type Save } from "@/lib/tp/save/formato";

// ─── formatação ───────────────────────────────────────────────────────────────
const num = (n: number | null | undefined) => (n ?? 0).toLocaleString("pt-BR");
const dataHora = (s: string | null) => (s ? new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const tamanho = (b: number | null | undefined) => (!b ? "—" : b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`);
function haQuanto(s: string | null) {
  if (!s) return "nunca";
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d < 60 ? `há ${d} dia${d > 1 ? "s" : ""}` : dataHora(s).slice(0, 8);
}

function Papel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-4 text-[var(--ink)] shadow-[0_5px_0_var(--ink)] sm:p-5 ${className}`}>{children}</section>;
}

function Numero({ titulo, valor, nota }: { titulo: string; valor: ReactNode; nota?: ReactNode }) {
  return (
    <div className="rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--paper)] px-4 py-3 text-[var(--ink)] shadow-[0_4px_0_var(--ink)]">
      <p className="text-xs font-extrabold uppercase tracking-wide opacity-60">{titulo}</p>
      <p className="t-display mt-1 text-3xl leading-none">{valor}</p>
      {nota && <p className="mt-1 text-xs font-bold opacity-70">{nota}</p>}
    </div>
  );
}

/** Barras dos últimos 30 dias (uma por dia). */
function Barras({ titulo, dados, cor }: { titulo: string; dados: PorDia[]; cor: string }) {
  const max = Math.max(1, ...dados.map((d) => d.n));
  const total = dados.reduce((a, d) => a + d.n, 0);
  const dia = (s: string) => s.slice(8, 10) + "/" + s.slice(5, 7);
  return (
    <Papel>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="t-heading text-lg">{titulo}</h3>
        <span className="text-xs font-extrabold opacity-60">30 dias · {num(total)}</span>
      </div>
      <div className="mt-3 flex h-32 items-end gap-[3px]" role="img" aria-label={`${titulo}: ${dados.map((d) => `${dia(d.dia)} ${d.n}`).join(", ")}`}>
        {dados.map((d) => (
          <div key={d.dia} className="group relative flex h-full flex-1 items-end">
            <div className="w-full rounded-t-[4px]" style={{ height: `${d.n ? Math.max(4, (d.n / max) * 100) : 0}%`, background: cor }} />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--ink)] px-2 py-1 text-xs font-bold text-white group-hover:block">
              {dia(d.dia)}: {d.n}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] font-bold opacity-60">
        <span>{dados[0] && dia(dados[0].dia)}</span>
        <span>hoje</span>
      </div>
    </Papel>
  );
}

/** Lista com barra proporcional (séries, clubes, temporadas). */
function Ranking({ titulo, dados, vazio = "Ninguém ainda." }: { titulo: string; dados: Contagem[]; vazio?: string }) {
  const max = Math.max(1, ...dados.map((d) => d.n));
  return (
    <Papel>
      <h3 className="t-heading text-lg">{titulo}</h3>
      {dados.length === 0 ? (
        <p className="mt-2 text-sm font-semibold opacity-60">{vazio}</p>
      ) : (
        <ul className="mt-3 grid gap-1.5">
          {dados.map((d) => (
            <li key={String(d.nome)} className="relative overflow-hidden rounded-lg bg-[var(--cream)] px-3 py-1.5 text-sm font-bold">
              <span className="absolute inset-y-0 left-0 bg-[var(--sun)]" style={{ width: `${(d.n / max) * 100}%` }} />
              <span className="relative flex justify-between gap-2">
                <span className="truncate">{d.nome}</span>
                <span className="shrink-0">{num(d.n)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Papel>
  );
}

// ─── abas ─────────────────────────────────────────────────────────────────────
function VisaoGeral({ r }: { r: ResumoAdmin }) {
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero titulo="Contas" valor={num(r.usuarios)} nota={`+${num(r.novos_7d)} na semana · +${num(r.novos_24h)} hoje`} />
        <Numero titulo="Com carreira" valor={num(r.com_save)} nota={`${pct(r.com_save, r.usuarios)} das contas`} />
        <Numero titulo="Jogaram (7 dias)" valor={num(r.ativos_7d)} nota={`${num(r.ativos_24h)} em 24 h · ${num(r.ativos_30d)} em 30 dias`} />
        <Numero titulo="Entraram (7 dias)" valor={num(r.login_7d)} nota={`${num(r.login_24h)} em 24 h`} />
        <Numero titulo="Reputação" valor={r.rep_media ?? "—"} nota={`média · maior ${r.rep_max ?? "—"}`} />
        <Numero titulo="Títulos" valor={num(r.titulos)} nota="somando todas as carreiras" />
        <Numero titulo="Temporada mais longe" valor={r.temporada_max ?? "—"} />
        <Numero titulo="Saves na nuvem" valor={tamanho(r.bytes)} nota={`${num(r.suspensos)} conta${r.suspensos === 1 ? "" : "s"} suspensa${r.suspensos === 1 ? "" : "s"}`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Barras titulo="Contas novas por dia" dados={r.cadastros_dia} cor="var(--grass)" />
        <Barras titulo="Último save na nuvem, por dia" dados={r.jogando_dia} cor="var(--sky)" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Ranking titulo="Em que série estão" dados={r.por_liga} />
        <Ranking titulo="Clubes mais escolhidos" dados={r.top_clubes} />
        <Ranking titulo="Em que temporada estão" dados={r.por_temporada} />
      </div>
      <p className="text-center text-xs font-bold text-white/60">
        Atualizado em {dataHora(r.gerado_em)}. &ldquo;Jogaram&rdquo; conta o último envio do save para a nuvem (vai no fim de cada partida e a cada 3 min de jogo). Formatos de save:{" "}
        {r.formatos.map((f) => `${f.nome} (${f.n})`).join(", ") || "—"}.
      </p>
    </div>
  );
}

type Acao = { tipo: "suspender" | "reativar" | "apagar"; u: UsuarioAdmin };

function Jogadores({ meuId, avisar }: { meuId: string; avisar: (t: string, erro?: boolean) => void }) {
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const [pagina, setPagina] = useState(0);
  const [lista, setLista] = useState<UsuarioAdmin[] | null>(null);
  const [aberto, setAberto] = useState<UsuarioAdmin | null>(null);
  const [acao, setAcao] = useState<Acao | null>(null);
  const [motivo, setMotivo] = useState("");
  const [dias, setDias] = useState("7");
  const [ocupado, setOcupado] = useState(false);
  const [versao, setVersao] = useState(0);
  const POR_PAGINA = 25;

  useEffect(() => {
    let vivo = true;
    listarUsuarios(termo, ordem, pagina, POR_PAGINA)
      .then((l) => vivo && setLista(l))
      .catch((e: Error) => vivo && (setLista([]), avisar(e.message, true)));
    return () => {
      vivo = false;
    };
  }, [termo, ordem, pagina, versao, avisar]);

  const total = lista?.[0]?.total ?? 0;
  const recarregar = () => setVersao((v) => v + 1);

  async function executar() {
    if (!acao) return;
    setOcupado(true);
    try {
      if (acao.tipo === "suspender") {
        await suspender(acao.u.user_id, motivo, dias === "0" ? null : Number(dias));
        avisar(`${acao.u.email} suspenso.`);
      } else if (acao.tipo === "reativar") {
        await reativar(acao.u.user_id);
        avisar(`${acao.u.email} reativado.`);
      } else {
        await apagarSaveNuvem(acao.u.user_id);
        avisar(`Save na nuvem de ${acao.u.email} apagado.`);
      }
      setAcao(null);
      setAberto(null);
      recarregar();
    } catch (e) {
      avisar((e as Error).message, true);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="grid gap-4">
      <Papel>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            setPagina(0);
            setTermo(busca);
          }}
        >
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por e-mail, nome ou clube"
            className="h-11 min-w-0 flex-1 rounded-xl border-[3px] border-[var(--ink)] bg-white px-3 text-sm font-bold outline-none focus:bg-[var(--cream)]"
          />
          <select
            value={ordem}
            onChange={(e) => {
              setPagina(0);
              setOrdem(e.target.value as Ordem);
            }}
            aria-label="Ordenar"
            className="h-11 rounded-xl border-[3px] border-[var(--ink)] bg-white px-2 text-sm font-bold"
          >
            <option value="recentes">Contas mais novas</option>
            <option value="jogando">Jogou por último</option>
            <option value="login">Entrou por último</option>
            <option value="reputacao">Maior reputação</option>
          </select>
          <button type="submit" className="btn btn-sm btn-green">
            Buscar
          </button>
        </form>
        <p className="mt-2 text-xs font-bold opacity-60">
          {lista === null ? "Carregando…" : `${num(total)} conta${total === 1 ? "" : "s"}${termo ? ` para “${termo}”` : ""}`}
        </p>
      </Papel>

      <div className="grid gap-2">
        {lista?.map((u) => (
          <button
            key={u.user_id}
            type="button"
            onClick={() => setAberto(u)}
            className="flex w-full items-center gap-3 rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--paper)] px-3 py-2.5 text-left text-[var(--ink)] shadow-[0_4px_0_var(--ink)] active:translate-y-0.5 active:shadow-none"
          >
            {u.avatar ? (
              <img src={u.avatar} alt="" referrerPolicy="no-referrer" className="h-10 w-10 shrink-0 rounded-full border-2 border-[var(--ink)] object-cover" />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[var(--ink)] bg-[var(--cream)]">
                <Icon name="users" className="h-5 w-5" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate text-sm font-extrabold">{u.email ?? "(sem e-mail)"}</span>
                {u.suspenso && <span className="shrink-0 rounded-md bg-[var(--red)] px-1.5 text-[11px] font-extrabold text-white">SUSPENSO</span>}
                {ehEmailAdmin(u.email) && <span className="shrink-0 rounded-md bg-[var(--purple)] px-1.5 text-[11px] font-extrabold text-white">ADMIN</span>}
              </span>
              <span className="block truncate text-xs font-bold opacity-70">
                {u.clube ? `${u.clube} · ${u.liga} ${u.temporada} · rep. ${u.reputacao}` : "Sem carreira na nuvem"}
              </span>
            </span>
            <span className="hidden shrink-0 text-right text-xs font-bold opacity-70 sm:block">
              jogou {haQuanto(u.salvo_em)}
              <br />
              conta de {dataHora(u.criado_em).slice(0, 8)}
            </span>
          </button>
        ))}
      </div>

      {total > POR_PAGINA && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" className="btn btn-sm btn-paper" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)}>
            Anterior
          </button>
          <span className="text-sm font-extrabold text-white">
            {pagina + 1} de {Math.ceil(total / POR_PAGINA)}
          </span>
          <button type="button" className="btn btn-sm btn-paper" disabled={(pagina + 1) * POR_PAGINA >= total} onClick={() => setPagina((p) => p + 1)}>
            Próxima
          </button>
        </div>
      )}

      {aberto && !acao && (
        <Detalhe
          u={aberto}
          eu={aberto.user_id === meuId}
          avisar={avisar}
          onFechar={() => setAberto(null)}
          onAcao={(tipo) => {
            setMotivo(aberto.motivo ?? "");
            setDias("7");
            setAcao({ tipo, u: aberto });
          }}
        />
      )}

      {acao && (
        <Confirmacao
          titulo={acao.tipo === "suspender" ? "Suspender conta" : acao.tipo === "reativar" ? "Reativar conta" : "Apagar save na nuvem"}
          confirmar={acao.tipo === "suspender" ? "Suspender" : acao.tipo === "reativar" ? "Reativar" : "Apagar"}
          ocupado={ocupado}
          onConfirmar={executar}
          onCancelar={() => setAcao(null)}
        >
          {acao.tipo === "suspender" ? (
            <div className="grid gap-3">
              <p>
                <b>{acao.u.email}</b> não vai conseguir abrir a carreira nem salvar na nuvem enquanto estiver suspenso. Ele verá o motivo.
              </p>
              <label className="grid gap-1">
                <span className="text-xs font-extrabold uppercase opacity-70">Motivo (aparece para o jogador)</span>
                <input value={motivo} maxLength={200} onChange={(e) => setMotivo(e.target.value)} className="h-10 rounded-xl border-[3px] border-[var(--ink)] bg-white px-3 text-sm font-bold" />
              </label>
              <label className="grid gap-1">
                <span className="text-xs font-extrabold uppercase opacity-70">Por quanto tempo</span>
                <select value={dias} onChange={(e) => setDias(e.target.value)} className="h-10 rounded-xl border-[3px] border-[var(--ink)] bg-white px-2 text-sm font-bold">
                  <option value="1">1 dia</option>
                  <option value="7">7 dias</option>
                  <option value="30">30 dias</option>
                  <option value="0">Sem prazo</option>
                </select>
              </label>
            </div>
          ) : acao.tipo === "reativar" ? (
            <p>
              <b>{acao.u.email}</b> volta a jogar e a salvar na nuvem.
            </p>
          ) : (
            <p>
              Apaga o save de <b>{acao.u.email}</b> guardado na nuvem ({acao.u.clube}, {acao.u.temporada}). Não volta atrás. A cópia no aparelho do jogador continua lá e pode ser enviada de novo quando ele jogar.
            </p>
          )}
        </Confirmacao>
      )}
    </div>
  );
}

function Linha({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-b border-dashed border-[var(--ink)]/20 py-1 text-sm">
      <span className="shrink-0 font-bold opacity-60">{k}</span>
      <span className="min-w-0 break-all text-right font-extrabold">{v}</span>
    </div>
  );
}

function Detalhe({ u, eu, avisar, onFechar, onAcao }: { u: UsuarioAdmin; eu: boolean; avisar: (t: string, erro?: boolean) => void; onFechar: () => void; onAcao: (t: Acao["tipo"]) => void }) {
  const [save, setSave] = useState<{ s: Save; nomes: Map<number, string> } | null>(null);
  const [abrindo, setAbrindo] = useState(false);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onFechar]);

  async function abrirSave() {
    setAbrindo(true);
    try {
      const s = await desempacotar(await baixarSave(u.user_id));
      const clubes = await carregarClubes("br", s.pacote).catch(() => []);
      setSave({ s, nomes: new Map(clubes.map((c) => [c.id, c.nome])) });
    } catch (e) {
      avisar(`Não deu para abrir o save: ${(e as Error).message}`, true);
    } finally {
      setAbrindo(false);
    }
  }

  async function baixar() {
    try {
      const bin = await baixarSave(u.user_id);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bin as BlobPart], { type: "application/octet-stream" }));
      a.download = `save-${(u.email ?? u.user_id).replace(/[^a-z0-9]+/gi, "-")}.bin`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      avisar((e as Error).message, true);
    }
  }

  const nomeClube = (id: number) => save?.nomes.get(id) ?? `clube ${id}`;
  const cargo = save && cargoAtual(save.s);

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-[rgba(27,16,56,0.7)] p-3 sm:items-center" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={u.email ?? "Jogador"}
        onClick={(e) => e.stopPropagation()}
        className="anim-pop max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[0_6px_0_var(--ink)]"
      >
        <div className="flex items-start gap-3">
          {u.avatar && <img src={u.avatar} alt="" referrerPolicy="no-referrer" className="h-12 w-12 shrink-0 rounded-full border-2 border-[var(--ink)]" />}
          <div className="min-w-0 flex-1">
            <p className="break-all text-lg font-extrabold">{u.email}</p>
            <p className="text-sm font-bold opacity-70">{u.nome || "—"}</p>
          </div>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="rounded-lg p-1 hover:bg-black/10">
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        {u.suspenso && (
          <p className="mt-3 rounded-xl bg-[#ffd0d0] px-3 py-2 text-sm font-bold">
            Suspenso {u.suspenso_ate ? `até ${dataHora(u.suspenso_ate)}` : "sem prazo"}
            {u.motivo ? ` · ${u.motivo}` : ""}
          </p>
        )}

        <div className="mt-3">
          <Linha k="Conta criada" v={dataHora(u.criado_em)} />
          <Linha k="Último login" v={`${dataHora(u.ultimo_login)} (${haQuanto(u.ultimo_login)})`} />
          <Linha k="Entra com" v={u.provedores || "—"} />
          <Linha k="Carreira" v={u.clube ? `${u.clube} · ${u.liga} · temporada ${u.temporada}` : "sem save na nuvem"} />
          {u.clube && (
            <>
              <Linha k="Reputação · títulos" v={`${u.reputacao} · ${u.titulos}`} />
              <Linha k="Último save na nuvem" v={`${dataHora(u.salvo_em)} (${haQuanto(u.salvo_em)})`} />
              <Linha k="Save" v={`formato ${u.formato} · versão ${u.versao} · ${tamanho(u.bytes)}`} />
              <Linha k="Aparelho" v={u.aparelho ?? "—"} />
            </>
          )}
          <Linha k="ID" v={<span className="font-mono text-xs">{u.user_id}</span>} />
        </div>

        {save && (
          <div className="mt-4 rounded-2xl bg-[var(--cream)] p-3">
            <p className="t-heading text-base">Dentro do save</p>
            <Linha k="Técnico" v={`${save.s.tecnico.nome}, ${save.s.tecnico.idade} anos (${save.s.tecnico.nacionalidade})`} />
            <Linha k="Reputação do técnico" v={save.s.tecnico.reputacao} />
            <Linha k="Atributos" v={ATRIBUTOS_TECNICO.map((a, i) => `${a} ${save.s.tecnico.atributos[i]}`).join(" · ")} />
            <Linha k="Data no jogo" v={deDia(save.s.dia).toLocaleDateString("pt-BR", { timeZone: "UTC" })} />
            <Linha k="Clube atual" v={cargo ? nomeClube(cargo.clube) : "desempregado"} />
            <Linha k="Confiança da diretoria" v={`${save.s.confianca}%`} />
            {save.s.caixa !== undefined && <Linha k="Saldo no início do caixa" v={`R$ ${num(save.s.caixa)}`} />}
            <Linha k="Decisões no elenco" v={num(save.s.decisoes.length)} />
            <Linha k="Partida em andamento" v={save.s.partida ? `sim (${save.s.partida.tick}')` : "não"} />
            {save.s.historico.length > 0 && (
              <>
                <p className="mt-3 text-xs font-extrabold uppercase opacity-60">Temporadas</p>
                <ul className="mt-1 grid gap-1 text-sm font-bold">
                  {save.s.historico.map((h, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span className="truncate">
                        {h.ano} · {nomeClube(h.clube)}
                      </span>
                      <span className="shrink-0 opacity-70">
                        {h.pos}º{h.marcos & MARCO.titulo ? " · campeão" : ""}
                        {h.marcos & MARCO.acesso ? " · acesso" : ""}
                        {h.marcos & MARCO.queda ? " · caiu" : ""}
                        {h.marcos & MARCO.demitido ? " · demitido" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {u.clube && !save && (
            <button type="button" className="btn btn-sm btn-paper" disabled={abrindo} onClick={abrirSave}>
              {abrindo ? "Abrindo…" : "Ver o save"}
            </button>
          )}
          {u.clube && (
            <button type="button" className="btn btn-sm btn-paper" onClick={baixar}>
              Baixar .bin
            </button>
          )}
          {u.clube && (
            <button type="button" className="btn btn-sm btn-paper" onClick={() => onAcao("apagar")}>
              Apagar save na nuvem
            </button>
          )}
          {!eu &&
            (u.suspenso ? (
              <button type="button" className="btn btn-sm btn-green" onClick={() => onAcao("reativar")}>
                Reativar conta
              </button>
            ) : (
              <button type="button" className="btn btn-sm !bg-[var(--red)] !text-white" onClick={() => onAcao("suspender")}>
                Suspender conta
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}

function AvisoGeralForm({ avisar }: { avisar: (t: string, erro?: boolean) => void }) {
  const [a, setA] = useState<Aviso | null>(null);
  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState<Aviso["tipo"]>("info");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    lerAviso().then((x) => {
      setA(x);
      setTexto(x?.texto ?? "");
      setTipo(x?.tipo ?? "info");
    });
  }, []);

  async function salvar(ativo: boolean) {
    setOcupado(true);
    try {
      await gravarAviso(texto, tipo, ativo);
      const x = await lerAviso();
      setA(x);
      avisar(x?.ativo ? "Aviso publicado para todos os jogadores." : "Aviso tirado do ar.");
    } catch (e) {
      avisar((e as Error).message, true);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Papel className="grid gap-3">
      <div>
        <h3 className="t-heading text-lg">Aviso para todos</h3>
        <p className="text-sm font-semibold opacity-70">Aparece numa faixa no topo da sede de todos os jogadores (manutenção, novidades, eventos).</p>
      </div>
      <p className="text-sm font-extrabold">
        Agora: {a?.ativo ? <span className="text-[var(--grass-2)]">no ar</span> : <span className="opacity-60">fora do ar</span>}
        {a?.atualizado_em && <span className="font-bold opacity-60"> · alterado em {dataHora(a.atualizado_em)}</span>}
      </p>
      <textarea
        value={texto}
        maxLength={280}
        rows={3}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Ex.: Atualização nova! Agora tem Copa do Brasil."
        className="rounded-xl border-[3px] border-[var(--ink)] bg-white px-3 py-2 text-sm font-bold outline-none focus:bg-[var(--cream)]"
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="radio" checked={tipo === "info"} onChange={() => setTipo("info")} /> Novidade (amarelo)
        </label>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="radio" checked={tipo === "alerta"} onChange={() => setTipo("alerta")} /> Alerta (vermelho)
        </label>
        <span className="ml-auto text-xs font-bold opacity-60">{texto.length}/280</span>
      </div>
      {texto.trim() && <AvisoFaixa texto={texto} tipo={tipo} />}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm btn-green" disabled={ocupado || !texto.trim()} onClick={() => salvar(true)}>
          Publicar
        </button>
        <button type="button" className="btn btn-sm btn-paper" disabled={ocupado || !a?.ativo} onClick={() => salvar(false)}>
          Tirar do ar
        </button>
      </div>
    </Papel>
  );
}

// ─── painel ───────────────────────────────────────────────────────────────────
type Estado = { tipo: "carregando" } | { tipo: "fora" } | { tipo: "negado"; email: string } | { tipo: "ok"; uid: string; email: string };

export function Painel() {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [aba, setAba] = useState<"geral" | "jogadores" | "aviso">("geral");
  const [resumo, setResumo] = useState<ResumoAdmin | null>(null);
  const [erroResumo, setErroResumo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ t: string; erro: boolean } | null>(null);
  const avisar = useCallback((t: string, erro = false) => setAviso({ t, erro }), []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase().auth.getSession();
      const s = data.session;
      if (!s) return setEstado({ tipo: "fora" });
      const email = s.user.email ?? "";
      // o banco tem a palavra final (e-mail confirmado pelo Google)
      const ok = ehEmailAdmin(email) && (await souAdmin().catch(() => false));
      setEstado(ok ? { tipo: "ok", uid: s.user.id, email } : { tipo: "negado", email });
      if (ok)
        lerResumo()
          .then(setResumo)
          .catch((e: Error) => setErroResumo(e.message));
    })();
  }, []);

  const carregarResumo = useCallback(() => {
    setErroResumo(null);
    lerResumo()
      .then(setResumo)
      .catch((e: Error) => setErroResumo(e.message));
  }, []);

  if (estado.tipo === "carregando") return <p className="py-20 text-center font-extrabold text-white">Conferindo acesso…</p>;
  if (estado.tipo !== "ok")
    return (
      <Papel className="mx-auto mt-10 w-full max-w-md text-center">
        <Icon name="lock" className="mx-auto h-10 w-10" />
        <p className="t-heading mt-2 text-xl">Área restrita</p>
        <p className="mt-1 text-sm font-semibold opacity-75">
          {estado.tipo === "fora" ? "Entre com a conta de administrador." : `A conta ${estado.email} não é a de administrador.`}
        </p>
        <Link href={estado.tipo === "fora" ? "/entrar" : "/carreira"} className="btn btn-sm btn-green mt-4 inline-flex">
          {estado.tipo === "fora" ? "Entrar" : "Voltar para a sede"}
        </Link>
      </Papel>
    );

  const ABAS = [
    { id: "geral", nome: "Visão geral" },
    { id: "jogadores", nome: "Jogadores" },
    { id: "aviso", nome: "Aviso" },
  ] as const;

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--night-2)] p-1" role="tablist">
          {ABAS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={aba === a.id}
              onClick={() => setAba(a.id)}
              className={`rounded-xl px-3 py-1.5 text-sm font-extrabold ${aba === a.id ? "bg-[var(--sun)] text-[var(--ink)]" : "text-white/80 hover:text-white"}`}
            >
              {a.nome}
            </button>
          ))}
        </div>
        {aba === "geral" && (
          <button type="button" className="btn btn-sm btn-paper ml-auto" onClick={carregarResumo}>
            Atualizar
          </button>
        )}
      </div>

      {aba === "geral" &&
        (erroResumo ? (
          <Papel>
            <p className="font-extrabold">Não deu para ler os números.</p>
            <p className="mt-1 text-sm font-semibold opacity-75">{erroResumo}</p>
            <p className="mt-2 text-sm font-semibold opacity-75">Se for o primeiro acesso, confira se a migração supabase/migrations/20261204000000_tp_admin.sql foi aplicada (docs/ADMIN.md).</p>
          </Papel>
        ) : resumo ? (
          <VisaoGeral r={resumo} />
        ) : (
          <p className="py-10 text-center font-extrabold text-white">Carregando números…</p>
        ))}
      {aba === "jogadores" && <Jogadores meuId={estado.uid} avisar={avisar} />}
      {aba === "aviso" && <AvisoGeralForm avisar={avisar} />}

      <AvisoFlutuante texto={aviso?.t ?? null} tipo={aviso?.erro ? "erro" : "ok"} onFechar={() => setAviso(null)} />
    </div>
  );
}
