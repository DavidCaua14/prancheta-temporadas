"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { sair, useSessao } from "@/lib/supabase/conta";

/** Criação do técnico — próxima etapa. Por enquanto só confirma o login. */
export function NovoTecnico() {
  const sessao = useSessao();
  const router = useRouter();

  useEffect(() => {
    if (sessao.estado === "fora") router.replace("/entrar");
  }, [sessao, router]);

  if (sessao.estado !== "dentro") {
    return <p className="m-auto font-extrabold text-white">Abrindo o vestiário...</p>;
  }

  return (
    <div className="panel mx-auto my-auto w-full min-w-0 max-w-xl p-5 text-center sm:p-6">
      <span className="tag">Em construção</span>
      <h1 className="t-display mt-3 text-3xl text-[var(--ink)]">Contrato assinado!</h1>
      <p className="mt-2 opacity-75">
        Você entrou como <strong className="break-all">{sessao.usuario.email}</strong>. A criação do técnico chega na próxima etapa.
      </p>
      <button
        type="button"
        onClick={async () => {
          await sair();
          router.replace("/entrar");
        }}
        className="btn btn-paper mt-6"
      >
        Sair
      </button>
    </div>
  );
}
