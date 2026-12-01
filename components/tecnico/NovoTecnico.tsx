"use client";
/* eslint-disable @next/next/no-img-element -- arte já otimizada em WebP */

import type { Session } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { MascotTipInline, MascotTipSide } from "@/components/game/MascotTip";
import { Icon } from "@/components/ui/Icon";
import { supabase } from "@/lib/supabase/cliente";
import { sair } from "@/lib/supabase/conta";
import {
  AVATAR_PADRAO,
  BARBAS,
  CABELOS,
  CORES_CABELO,
  CORES_ROUPA,
  NOME_MAX,
  OCULOS,
  PAISES,
  PELES,
  buscarTecnico,
  criarTecnico,
  limparAvatar,
  normalizarNome,
  pais,
  sortearAvatar,
  validarNome,
  type Avatar,
} from "@/lib/tecnico";
import { AvatarSvg } from "./AvatarSvg";

const PASSOS = ["Nome", "Visual", "Contrato"] as const;
const RASCUNHO = "tp:rascunho-tecnico";
const ABAS = ["Rosto", "Cabelo", "Agasalho"] as const;
type Aba = (typeof ABAS)[number];

type Rascunho = { nome: string; nacionalidade: string; avatar: Avatar };

function lerRascunho(): Rascunho | null {
  try {
    const raw = localStorage.getItem(RASCUNHO);
    return raw ? (JSON.parse(raw) as Rascunho) : null;
  } catch {
    return null;
  }
}

/** Criação do técnico, no mesmo jeito do "fundar clube" do online: passos, prévia ao lado e rascunho salvo. */
export function NovoTecnico({ mascot }: { mascot: ReactNode }) {
  const router = useRouter();
  const [sessao, setSessao] = useState<Session | null>(null);
  const [pronto, setPronto] = useState(false);

  const [passo, setPasso] = useState(0);
  const [nome, setNome] = useState("");
  const [nacionalidade, setNacionalidade] = useState("BR");
  const [avatar, setAvatar] = useState<Avatar>(AVATAR_PADRAO);
  const [aba, setAba] = useState<Aba>("Rosto");
  const [erroNome, setErroNome] = useState<string | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // precisa estar logado e ainda não ter técnico
  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data } = await supabase().auth.getSession();
      const s = data.session;
      if (!vivo) return;
      if (!s) return router.replace("/entrar");
      try {
        if (await buscarTecnico()) return router.replace("/carreira");
      } catch {
        // sem conexão: deixa montar; o envio avisa se der erro
      }
      if (!vivo) return;
      const r = lerRascunho();
      if (r) {
        setNome(normalizarNome(r.nome ?? ""));
        setNacionalidade(pais(r.nacionalidade).codigo);
        setAvatar(limparAvatar(r.avatar));
      } else {
        // sugere o primeiro nome da conta Google
        const g = String(s.user.user_metadata?.full_name ?? s.user.user_metadata?.name ?? "");
        setNome(normalizarNome(g).trim());
      }
      setSessao(s);
      setPronto(true);
    })();
    return () => {
      vivo = false;
    };
  }, [router]);

  // rascunho local: recarregar a página não perde o que foi feito
  useEffect(() => {
    if (!pronto) return;
    try {
      localStorage.setItem(RASCUNHO, JSON.stringify({ nome, nacionalidade, avatar } satisfies Rascunho));
    } catch {}
  }, [pronto, nome, nacionalidade, avatar]);

  const mudar = (patch: Partial<Avatar>) => setAvatar((a) => ({ ...a, ...patch }));

  function proximoDoNome() {
    const e = validarNome(nome);
    if (e) return setErroNome(e);
    setNome(nome.trim());
    setPasso(1);
  }

  async function assinar() {
    if (!sessao) return;
    setEnviando(true);
    setErroEnvio(null);
    const res = await criarTecnico(sessao.user.id, { nome, nacionalidade, avatar });
    if ("ok" in res || res.erro === "ja_existe") {
      try {
        localStorage.removeItem(RASCUNHO);
      } catch {}
      router.replace("/carreira");
      return;
    }
    setEnviando(false);
    if (res.erro === "sessao") {
      await sair();
      router.replace("/entrar");
    } else if (res.erro === "invalido") {
      setPasso(0);
      setErroNome("Algum dado ficou inválido. Confira o nome.");
    } else {
      setErroEnvio("Sem conexão com o servidor. Confira sua internet e tente de novo.");
    }
  }

  const dicas = [
    "Primeiro, seu nome de técnico! É ele que aparece nas manchetes, nas propostas e na sala de troféus.",
    "Agora o visual. Escolha rosto, cabelo e agasalho. Sem ideia? Aperta o dado!",
    "Tudo certo? Assine o contrato e vamos escolher o clube onde sua carreira começa.",
  ];
  const dica = erroNome && passo === 0 ? `Eita! ${erroNome}` : (erroEnvio ?? dicas[passo]);
  const rotuloPasso = `Passo ${passo + 1} de ${PASSOS.length}`;
  const p = pais(nacionalidade);

  if (!pronto) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <span className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--ink)] border-t-[var(--sun)]" aria-label="Carregando" />
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_280px] lg:pt-4">
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        <MascotTipInline mascot={mascot} step={rotuloPasso}>
          {dica}
        </MascotTipInline>

        <section className="overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
          {/* faixa + passos */}
          <div className="relative h-24 border-b-[3px] border-[var(--ink)] sm:h-28">
            <img src="/art/banner-login-temporadas.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_30%]" />
            <ol className="absolute inset-x-3 bottom-3 grid grid-cols-3 gap-1.5 sm:inset-x-5 sm:gap-2">
              {PASSOS.map((s, i) => (
                <li
                  key={s}
                  aria-current={i === passo ? "step" : undefined}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border-[3px] border-[var(--ink)] px-1 py-1 text-[0.7rem] font-extrabold uppercase sm:text-xs ${
                    i === passo ? "bg-[var(--sun)]" : i < passo ? "bg-[var(--grass)]" : "bg-white/85"
                  }`}
                >
                  <span>{i < passo ? <Icon name="check" className="h-3.5 w-3.5" /> : i + 1}</span>
                  <span className="hidden min-[380px]:inline">{s}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="grid grid-cols-1 gap-5 p-4 sm:p-6 md:grid-cols-[200px_minmax(0,1fr)]">
            {/* prévia: crachá do técnico */}
            <div className="md:sticky md:top-4 md:self-start">
              <div className="mx-auto flex max-w-[200px] flex-col items-center rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--cream)] p-3 shadow-[0_4px_0_var(--ink)]">
                <span className="text-[0.6rem] font-extrabold uppercase tracking-[0.16em] opacity-55">Técnico</span>
                <AvatarSvg avatar={avatar} className="mt-1 h-36 w-36" />
                <p className="t-heading mt-2 w-full truncate text-center text-lg">{nome.trim() || "Seu nome"}</p>
                <p className="text-sm font-bold opacity-70">
                  {p.bandeira} {p.nome}
                </p>
              </div>
            </div>

            <div className="min-w-0">
              {passo === 0 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    proximoDoNome();
                  }}
                >
                  <h1 className="t-heading text-2xl">Como vão te chamar?</h1>
                  <label className="mt-4 block">
                    <span className="text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">Nome do técnico</span>
                    <input
                      value={nome}
                      onChange={(e) => {
                        setNome(normalizarNome(e.target.value));
                        setErroNome(null);
                      }}
                      maxLength={NOME_MAX}
                      autoComplete="off"
                      autoFocus
                      placeholder="Ex.: Professor Zé"
                      aria-invalid={Boolean(erroNome)}
                      className="mt-1.5 h-12 w-full rounded-xl border-[3px] border-[var(--ink)] bg-white px-4 text-lg font-bold outline-none focus:shadow-[0_0_0_3px_var(--sky)]"
                    />
                    <span className="mt-1 block text-right text-xs font-bold opacity-50">
                      {nome.trim().length}/{NOME_MAX}
                    </span>
                  </label>
                  <label className="mt-2 block">
                    <span className="text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">Nacionalidade</span>
                    <select
                      value={nacionalidade}
                      onChange={(e) => setNacionalidade(e.target.value)}
                      className="mt-1.5 h-12 w-full rounded-xl border-[3px] border-[var(--ink)] bg-white px-3 text-lg font-bold outline-none focus:shadow-[0_0_0_3px_var(--sky)] sm:w-72"
                    >
                      {PAISES.map((x) => (
                        <option key={x.codigo} value={x.codigo}>
                          {x.bandeira} {x.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                  {erroNome && (
                    <p role="alert" className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[#ffe0e0] px-4 py-2.5 text-sm font-bold">
                      {erroNome}
                    </p>
                  )}
                  <div className="mt-6 flex justify-end">
                    <button type="submit" className="btn btn-green w-full sm:w-auto">
                      Próximo
                    </button>
                  </div>
                </form>
              )}

              {passo === 1 && (
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h1 className="t-heading text-2xl">Monte o visual</h1>
                    <button type="button" onClick={() => setAvatar(sortearAvatar())} className="btn btn-paper btn-sm" aria-label="Sortear visual">
                      <Icon name="dice" className="h-4 w-4" />
                      Sortear
                    </button>
                  </div>

                  <div role="tablist" className="mt-4 grid grid-cols-3 gap-1 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--cream)] p-1">
                    {ABAS.map((a) => (
                      <button
                        key={a}
                        type="button"
                        role="tab"
                        aria-selected={aba === a}
                        onClick={() => setAba(a)}
                        className={`h-9 rounded-lg text-sm font-extrabold transition-colors ${aba === a ? "bg-[var(--sun)] shadow-[0_2px_0_var(--ink)]" : "opacity-60 hover:opacity-100"}`}
                      >
                        {a}
                      </button>
                    ))}
                  </div>

                  {aba === "Rosto" && (
                    <>
                      <Cores rotulo="Tom de pele" cores={PELES} valor={avatar.pele} onChange={(i) => mudar({ pele: i })} />
                      <Grade rotulo="Barba">
                        {BARBAS.map((b, i) => (
                          <Opcao key={b} rotulo={b} marcado={avatar.barba === i} onClick={() => mudar({ barba: i })}>
                            <AvatarSvg avatar={{ ...avatar, barba: i }} fundo={false} className="h-14 w-14" />
                          </Opcao>
                        ))}
                      </Grade>
                      <Grade rotulo="Óculos">
                        {OCULOS.map((o, i) => (
                          <Opcao key={o} rotulo={o} marcado={avatar.oculos === i} onClick={() => mudar({ oculos: i })}>
                            <AvatarSvg avatar={{ ...avatar, oculos: i }} fundo={false} className="h-14 w-14" />
                          </Opcao>
                        ))}
                      </Grade>
                    </>
                  )}

                  {aba === "Cabelo" && (
                    <>
                      <Grade rotulo="Corte">
                        {CABELOS.map((c, i) => (
                          <Opcao key={c} rotulo={c} marcado={avatar.cabelo === i} onClick={() => mudar({ cabelo: i })}>
                            <AvatarSvg avatar={{ ...avatar, cabelo: i }} fundo={false} className="h-14 w-14" />
                          </Opcao>
                        ))}
                      </Grade>
                      <Cores rotulo="Cor do cabelo e da barba" cores={CORES_CABELO} valor={avatar.corCabelo} onChange={(i) => mudar({ corCabelo: i })} />
                    </>
                  )}

                  {aba === "Agasalho" && (
                    <>
                      <Cores rotulo="Cor do agasalho" cores={CORES_ROUPA} valor={avatar.roupa} onChange={(i) => mudar({ roupa: i })} />
                      <Cores rotulo="Cor das listras" cores={CORES_ROUPA} valor={avatar.detalhe} onChange={(i) => mudar({ detalhe: i })} />
                      <p className="mt-4 text-sm opacity-65">Quando assinar com um clube, dá para vestir as cores dele.</p>
                    </>
                  )}
                </div>
              )}

              {passo === 2 && (
                <div>
                  <h1 className="t-heading text-2xl">Pronto para assinar?</h1>
                  <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                    {[
                      ["Técnico", nome.trim()],
                      ["Nacionalidade", `${p.bandeira} ${p.nome}`],
                      ["Primeiro clube", "Você escolhe a seguir"],
                      ["Reputação", "Iniciante"],
                    ].map(([k, v]) => (
                      <div key={k} className="min-w-0 rounded-xl bg-[var(--cream)] px-3 py-2">
                        <dt className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] opacity-55">{k}</dt>
                        <dd className="truncate font-extrabold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-4 text-sm leading-relaxed opacity-70">
                    Todo técnico começa por baixo: os primeiros convites vêm de clubes modestos. Ganhe jogos, suba a reputação e as propostas dos grandes chegam.
                  </p>
                  <p className="mt-2 text-sm leading-relaxed opacity-70">
                    Ao assinar, você aceita os <span className="font-bold underline">Termos de uso</span> e a <span className="font-bold underline">Política de privacidade</span>.
                    Cada conta tem um técnico.
                  </p>
                  {erroEnvio && (
                    <p role="alert" className="mt-4 rounded-xl border-[3px] border-[var(--ink)] bg-[#ffe0e0] px-4 py-2.5 text-sm font-bold">
                      {erroEnvio}
                    </p>
                  )}
                </div>
              )}

              {passo > 0 && (
                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                  <button type="button" onClick={() => setPasso(passo - 1)} disabled={enviando} className="btn btn-paper">
                    Voltar
                  </button>
                  {passo < PASSOS.length - 1 ? (
                    <button type="button" onClick={() => setPasso(passo + 1)} className="btn btn-green">
                      Próximo
                    </button>
                  ) : (
                    <button type="button" onClick={assinar} disabled={enviando} className="btn btn-green btn-lg">
                      {!enviando && <Icon name="whistle" className="h-5 w-5" />}
                      {enviando ? "Assinando..." : "Assinar contrato"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <p className="mt-5 text-center">
          <button
            type="button"
            onClick={async () => {
              await sair();
              router.replace("/entrar");
            }}
            className="text-sm font-bold text-white/70 underline-offset-4 hover:text-white hover:underline"
          >
            Entrar com outra conta
          </button>
        </p>
      </div>

      <MascotTipSide mascot={mascot} step={rotuloPasso}>
        {dica}
      </MascotTipSide>
    </div>
  );
}

function Grade({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <p className="text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">{rotulo}</p>
      <div className="mt-2 grid grid-cols-3 gap-2 min-[420px]:grid-cols-4">{children}</div>
    </div>
  );
}

function Opcao({ rotulo, marcado, onClick, children }: { rotulo: string; marcado: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={marcado}
      className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border-[3px] border-[var(--ink)] p-1.5 text-[0.7rem] font-extrabold leading-tight transition-transform active:translate-y-0.5 ${
        marcado ? "bg-[var(--sun)] shadow-[0_3px_0_var(--ink)]" : "bg-white hover:bg-[var(--cream)]"
      }`}
    >
      {children}
      <span className="w-full truncate text-center">{rotulo}</span>
    </button>
  );
}

function Cores({ rotulo, cores, valor, onChange }: { rotulo: string; cores: string[]; valor: number; onChange: (i: number) => void }) {
  return (
    <div className="mt-4">
      <p className="text-xs font-extrabold uppercase tracking-[0.12em] opacity-60">{rotulo}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {cores.map((c, i) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(i)}
            aria-label={`${rotulo} ${i + 1}`}
            aria-pressed={valor === i}
            className={`h-10 w-10 rounded-full border-[3px] border-[var(--ink)] transition-transform ${valor === i ? "scale-110 shadow-[0_0_0_3px_var(--sun)]" : "hover:scale-105"}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}
