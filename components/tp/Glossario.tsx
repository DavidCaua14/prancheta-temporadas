"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

const TERMOS: [string, string][] = [
  ["Geral", "A nota do jogador hoje, de 1 a 99. Quanto maior, melhor ele joga. Um jogador fora da posição dele rende menos que o geral."],
  ["Potencial", "Até onde o jogador pode chegar. Jovem com potencial alto cresce se jogar; quem fica no banco estagna."],
  ["Condição", "O fôlego, de 0 a 100%. Cai quando joga e volta com os dias de descanso. Quanto mais baixa, menos ele rende; abaixo de 75% aparece o alerta de cansado."],
  ["Moral", "O ânimo do time. Vitória sobe, derrota desce. Moral alta dá um empurrãozinho em campo."],
  ["Encaixe (verde, amarelo, vermelho)", "Na escalação: verde = posição dele; amarelo = adaptado, rende um pouco menos; vermelho = fora de posição, rende bem menos."],
  ["Confiança da diretoria", "De 0 a 100. Sobe quando o time vai melhor que o objetivo e cai quando vai pior. Se ficar muito baixa, você é demitido."],
  ["Reputação", "O seu nome no futebol. Cresce com bons trabalhos e títulos e abre as portas de clubes maiores."],
  ["Lesionado e suspenso", "Lesionado fica fora alguns dias. Suspenso (vermelho ou 3 amarelos na mesma competição) perde o próximo jogo dela."],
  ["Folha", "Quanto o clube paga de salário ao elenco por mês. A diretoria define um teto."],
];

/** Botão "?" que abre o glossário dos números do jogo. */
export function Glossario({ className = "", claro = false }: { className?: string; claro?: boolean }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label="O que significa cada número"
        title="O que significa cada número"
        className={`t-heading grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-sm ${claro ? "border-white/60 text-white hover:bg-white/10" : "border-[var(--ink)] bg-white hover:bg-[var(--cream)]"} ${className}`}
      >
        ?
      </button>
      {aberto && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(27,16,56,0.7)] sm:items-center" onClick={() => setAberto(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Glossário"
            onClick={(e) => e.stopPropagation()}
            className="anim-pop max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-[24px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-4 text-[var(--ink)] sm:rounded-[24px] sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="t-heading text-lg">O que é cada coisa</p>
              <button type="button" onClick={() => setAberto(false)} aria-label="Fechar" className="grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cream)]">
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>
            <dl className="mt-2 grid gap-2.5">
              {TERMOS.map(([t, d]) => (
                <div key={t} className="rounded-xl bg-white px-3 py-2">
                  <dt className="font-extrabold">{t}</dt>
                  <dd className="text-sm font-semibold leading-snug opacity-75">{d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </>
  );
}
