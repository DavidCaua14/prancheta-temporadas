"use client";
/* eslint-disable @next/next/no-img-element -- artes e escudos já otimizados em WebP */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { MascotTipInline, MascotTipSide } from "@/components/game/MascotTip";
import { Icon } from "@/components/ui/Icon";
import { ONLINE_URL, crestSrc } from "@/lib/clubs";
import { supabase } from "@/lib/supabase/cliente";
import { destinoAposLogin, traduzirErro, useSessao } from "@/lib/supabase/conta";
import { GoogleLogo } from "./GoogleLogo";

type Mode = "entrar" | "criar";

const LOGIN_CLUBS = ["itabaiana", "paysandu", "santa-cruz", "figueirense", "portuguesa", "guarani", "joinville", "gama", "treze", "volta-redonda"];

const SENHA_MIN = 8;

/**
 * Login do Temporadas: e-mail e senha (Supabase Auth). Google entra depois
 * (ver docs/LOGIN.md). Logado, vai para /tecnico/novo na primeira vez ou
 * para /carreira se já tem técnico.
 */
export function LoginScreen({ mascot }: { mascot: ReactNode }) {
  const [mode, setMode] = useState<Mode>("criar");
  const [tried, setTried] = useState(false);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const router = useRouter();
  const sessao = useSessao();

  // já logado (ou acabou de entrar): segue para o técnico ou a carreira
  useEffect(() => {
    if (sessao.estado !== "dentro") return;
    let vivo = true;
    destinoAposLogin()
      .then((d) => vivo && router.replace(d))
      .catch((e) => {
        if (!vivo) return;
        setErro(traduzirErro(e));
        setEnviando(false);
      });
    return () => {
      vivo = false;
    };
  }, [sessao, router]);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    setErro(null);
    setAviso(null);
    if (senha.length < SENHA_MIN) {
      setErro(`A senha precisa de pelo menos ${SENHA_MIN} caracteres.`);
      return;
    }
    setEnviando(true);
    try {
      const sb = supabase();
      if (mode === "criar") {
        const { data, error } = await sb.auth.signUp({ email: email.trim(), password: senha });
        if (error) throw error;
        // sem sessão = o projeto pede confirmação por e-mail
        if (!data.session) {
          setAviso("Conta criada! Abra o e-mail de confirmação que enviamos e depois entre por aqui.");
          setMode("entrar");
          setEnviando(false);
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha });
        if (error) throw error;
      }
      // com sessão, o efeito acima faz o redirecionamento
    } catch (e) {
      setErro(traduzirErro(e));
      setEnviando(false);
    }
  }
  // o escudo da parede muda a cada visita (sempre um clube de acesso: é onde a carreira começa)
  const [club, setClub] = useState("itabaiana");
  useEffect(() => {
    const list = LOGIN_CLUBS;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sorteio só no navegador (o HTML pré-gerado usa o primeiro)
    setClub(list[Math.floor(Math.random() * list.length)]);
  }, []);

  const tip = tried
    ? "Calma, professor! O login com Google ainda está sendo ligado. Por enquanto, use e-mail e senha."
    : mode === "criar"
      ? "Bem-vindo, professor! Crie sua conta e monte o técnico que vai começar a carreira."
      : "De volta ao vestiário! Entre e continue a carreira de onde parou.";

  return (
    <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-8 pt-2 lg:grid-cols-[minmax(0,1fr)_300px] lg:pt-6">
      <div className="mx-auto w-full min-w-0 max-w-xl">
        <MascotTipInline mascot={mascot}>{tip}</MascotTipInline>

        <section className="overflow-hidden rounded-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] text-[var(--ink)] shadow-[0_6px_0_var(--ink)]">
          {/* faixa ilustrada: sala do técnico, com um escudo real no lugar do escudo em branco da parede */}
          <div className="relative aspect-[3/1] border-b-[3px] border-[var(--ink)]">
            <img src="/art/banner-login-temporadas.webp" alt="" className="absolute inset-0 h-full w-full" />
            <img
              src={crestSrc(club, 128)}
              alt=""
              className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_2px_0_rgba(27,16,56,0.5)] transition-opacity duration-300"
              style={{ left: "86.8%", top: "36.4%", width: "13.2%" }}
            />
          </div>

          <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8">
            {/* entrar / criar conta */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--cream)] p-1" role="tablist" aria-label="Acesso">
              {(
                [
                  ["criar", "Criar conta"],
                  ["entrar", "Já tenho conta"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={mode === id}
                  onClick={() => {
                    setMode(id);
                    setTried(false);
                    setErro(null);
                    setAviso(null);
                  }}
                  className={`h-10 rounded-lg text-sm font-extrabold transition-colors ${mode === id ? "bg-[var(--sun)] shadow-[0_2px_0_var(--ink)]" : "opacity-60 hover:opacity-100"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <span className="tag mt-5">{mode === "criar" ? "Novo técnico" : "Vestiário"}</span>
            <h1 className="t-display mt-3 text-3xl text-[var(--ink)] [text-shadow:0.05em_0.05em_0_var(--sun)] sm:text-4xl">
              {mode === "criar" ? "Assine seu contrato" : "Bem-vindo de volta"}
            </h1>
            <p className="mt-2 leading-relaxed opacity-75">
              {mode === "criar"
                ? "Crie sua conta para montar seu técnico e começar a primeira temporada. A carreira fica salva na nuvem."
                : "Entre com seu e-mail e continue a sua carreira em qualquer aparelho."}
            </p>

            <form onSubmit={enviar} className="mt-6 grid gap-3" noValidate>
              <label className="grid gap-1">
                <span className="text-sm font-extrabold">E-mail</span>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@email.com"
                  className="h-12 w-full min-w-0 rounded-xl border-[3px] border-[var(--ink)] bg-white px-4 font-bold outline-none placeholder:font-semibold placeholder:opacity-40 focus:shadow-[0_0_0_3px_var(--sun)]"
                />
              </label>
              <label className="grid gap-1">
                <span className="text-sm font-extrabold">Senha</span>
                <span className="relative block">
                  <input
                    type={verSenha ? "text" : "password"}
                    autoComplete={mode === "criar" ? "new-password" : "current-password"}
                    required
                    minLength={SENHA_MIN}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder={mode === "criar" ? `Mínimo ${SENHA_MIN} caracteres` : "Sua senha"}
                    className="h-12 w-full min-w-0 rounded-xl border-[3px] border-[var(--ink)] bg-white pl-4 pr-20 font-bold outline-none placeholder:font-semibold placeholder:opacity-40 focus:shadow-[0_0_0_3px_var(--sun)]"
                  />
                  <button
                    type="button"
                    onClick={() => setVerSenha((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-extrabold opacity-70 hover:bg-[var(--cream)] hover:opacity-100"
                  >
                    {verSenha ? "Esconder" : "Mostrar"}
                  </button>
                </span>
              </label>

              {erro && (
                <p role="alert" className="rounded-xl border-[3px] border-[var(--ink)] bg-[var(--red)] px-4 py-2 text-sm font-bold text-white">
                  {erro}
                </p>
              )}
              {aviso && (
                <p role="status" className="rounded-xl border-[3px] border-[var(--ink)] bg-[var(--grass)] px-4 py-2 text-sm font-bold text-[var(--ink)]">
                  {aviso}
                </p>
              )}

              <button type="submit" disabled={enviando || sessao.estado === "carregando"} className="btn btn-green btn-lg mt-1 w-full disabled:opacity-60">
                {enviando ? "Entrando em campo..." : mode === "criar" ? "Assinar contrato" : "Entrar"}
              </button>
            </form>

            <div className="my-4 flex items-center gap-3 text-xs font-extrabold uppercase opacity-50">
              <span className="h-[2px] flex-1 bg-[var(--ink)]" />
              ou
              <span className="h-[2px] flex-1 bg-[var(--ink)]" />
            </div>

            <button type="button" onClick={() => setTried(true)} className="btn btn-paper w-full !bg-white">
              <GoogleLogo className="h-6 w-6 shrink-0" />
              <span className="min-w-0">{mode === "criar" ? "Criar conta com Google" : "Entrar com Google"}</span>
              <span className="tag !mt-0 shrink-0 !text-[10px]">Em breve</span>
            </button>

            {tried && (
              <p role="status" className="mt-3 rounded-xl border-[3px] border-[var(--ink)] bg-[var(--cream)] px-4 py-3 text-sm font-semibold">
                O login com Google chega em breve. Por enquanto, use e-mail e senha.
              </p>
            )}

            {/* mesma conta nos dois jogos */}
            <a
              href={ONLINE_URL("login-conta")}
              className="mt-5 flex items-center gap-3 rounded-2xl border-[3px] border-[var(--ink)] bg-[var(--hot)] p-3 text-white shadow-[0_4px_0_var(--ink)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_var(--ink)]"
            >
              <img src="/art/icon-pvp.webp" alt="" className="h-11 w-11 shrink-0 object-contain" />
              <span className="min-w-0 flex-1">
                <span className="t-heading block text-sm">Também tem o Prancheta Online</span>
                <span className="block text-xs font-bold text-white/85">Conheça também o Prancheta Online, com partidas contra outros técnicos.</span>
              </span>
              <Icon name="chevron-right" className="h-5 w-5 shrink-0" />
            </a>

            <ul className="mt-5 grid gap-2 text-sm font-semibold sm:grid-cols-3">
              {["Grátis para jogar", "Clubes reais", "Carreira salva"].map((t) => (
                <li key={t} className="flex items-center gap-2 rounded-xl bg-[var(--cream)] px-3 py-2">
                  <Icon name="check" className="h-4 w-4 shrink-0 text-[var(--grass-2)]" />
                  {t}
                </li>
              ))}
            </ul>

            <p className="mt-6 text-xs leading-relaxed opacity-60">
              Ao entrar, você aceita os <span className="underline">Termos de uso</span> e a <span className="underline">Política de privacidade</span>. Usamos apenas seu
              e-mail para identificar sua conta.
            </p>
          </div>
        </section>

        <p className="mt-5 text-center">
          <Link href="/" className="text-sm font-bold text-white/80 underline-offset-4 hover:text-white hover:underline">
            <Icon name="back" className="mr-1 inline h-4 w-4 align-[-3px]" />
            Voltar para o início
          </Link>
        </p>
      </div>

      <MascotTipSide mascot={mascot}>{tip}</MascotTipSide>
    </div>
  );
}
