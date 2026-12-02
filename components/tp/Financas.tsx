"use client";

import { NOME_LANCAMENTO, dinheiro, type Livro, type TipoLancamento } from "@/lib/tp/financas";
import { reais } from "@/lib/tp/mercado";
import { deDia, type Dia } from "@/lib/tp/save/formato";

const data = (d: Dia) => deDia(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }).replace(/\./g, "");

function Lista({ titulo, itens, cor }: { titulo: string; itens: [TipoLancamento, number][]; cor: string }) {
  const total = itens.reduce((t, [, v]) => t + Math.abs(v), 0);
  const maior = Math.max(1, ...itens.map(([, v]) => Math.abs(v)));
  return (
    <div className="rounded-xl bg-white p-3">
      <p className="flex items-baseline justify-between gap-2">
        <span className="t-heading">{titulo}</span>
        <span className="t-num text-sm">{reais(total)}</span>
      </p>
      {itens.length ? (
        <ul className="mt-2 grid gap-1.5">
          {itens.map(([tipo, v]) => (
            <li key={tipo} className="text-sm">
              <span className="flex justify-between gap-2 font-bold">
                <span className="truncate">{NOME_LANCAMENTO[tipo]}</span>
                <span className="t-num shrink-0">{reais(Math.abs(v))}</span>
              </span>
              <span className="mt-0.5 block h-2 overflow-hidden rounded-full bg-[var(--cream)]">
                <span className={`block h-full ${cor}`} style={{ width: `${(Math.abs(v) / maior) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm font-bold opacity-60">Nada ainda.</p>
      )}
    </div>
  );
}

/** Aba Finanças: saldo, previsão, limites do mercado, receitas e despesas da temporada e o extrato. */
export function Financas({ livro, previsao, verbaLivre, folhaLivre, teto, temporada, onEstrutura }: { livro: Livro; previsao: number; verbaLivre: number; folhaLivre: number; teto: number; temporada: number; onEstrutura?: () => void }) {
  const ordenar = (m: Livro["receitas"]) => (Object.entries(m) as [TipoLancamento, number][]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const vermelho = livro.saldo < 0;
  const cards: [string, string, string, string?][] = [
    ["Saldo em caixa", dinheiro(livro.saldo), vermelho ? "text-[var(--red)]" : "", `começou em ${dinheiro(livro.saldoInicial)}`],
    ["Previsão 31/dez", dinheiro(previsao), previsao < 0 ? "text-[var(--red)]" : "", "sem bilheteria e prêmios"],
    ["Verba para contratar", reais(verbaLivre), "", "limitada pelo caixa"],
    ["Folha do elenco/mês", reais(livro.folha), "", `teto ${reais(teto)}`],
  ];
  // extrato: mensalidades e pagamentos do fim do mês viram uma linha cada
  const MENSAIS = new Set<TipoLancamento>(["tv", "patrocinio", "socios", "salarios", "tecnico", "estrutura", "base"]);
  const linhas: { dia: Dia; texto: string; valor: number }[] = [];
  for (const l of livro.lancamentos) {
    if (!MENSAIS.has(l.tipo)) {
      linhas.push(l);
      continue;
    }
    const texto = l.valor >= 0 ? "TV, patrocínio e sócios do mês" : "Salários, CT e base do mês";
    const igual = linhas.find((x) => x.dia === l.dia && x.texto === texto);
    if (igual) igual.valor += l.valor;
    else linhas.push({ dia: l.dia, texto, valor: l.valor });
  }
  const extrato = linhas.reverse().slice(0, 20);

  return (
    <section className="overflow-hidden rounded-[20px] border-[3px] border-[var(--ink)] bg-[var(--paper)] p-4 text-[var(--ink)] shadow-[0_5px_0_var(--ink)] sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="t-heading text-xl">Finanças {temporada}</h2>
        {onEstrutura && (
          <button type="button" onClick={onEstrutura} className="btn btn-paper btn-sm shrink-0">
            CT e estádio
          </button>
        )}
      </div>
      {vermelho && (
        <p className="mt-2 rounded-xl border-2 border-[var(--ink)] bg-[#ffe0e0] px-3 py-2 text-sm font-bold">
          Caixa no vermelho: a diretoria travou as contratações com custo e a folha não pode crescer. Vender jogadores ou cortar salários ajuda.
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cards.map(([k, v, cor, sub]) => (
          <div key={k} className="min-w-0 rounded-xl bg-white px-3 py-2">
            <dt className="text-[0.6rem] font-extrabold uppercase tracking-[0.1em] opacity-60">{k}</dt>
            <dd className={`t-heading truncate text-base sm:text-lg ${cor}`}>{v}</dd>
            {sub && <dd className="truncate text-[0.7rem] font-bold opacity-55">{sub}</dd>}
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs font-bold opacity-60">
        Folha livre para contratar: {reais(Math.max(0, folhaLivre))}/mês. Mensalidades e salários caem no último dia do mês; bilheteria, prêmios, compras e vendas, no dia.
      </p>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Lista titulo="Receitas" itens={ordenar(livro.receitas)} cor="bg-[var(--grass)]" />
        <Lista titulo="Despesas" itens={ordenar(livro.despesas)} cor="bg-[var(--red)]" />
      </div>

      <div className="mt-3 rounded-xl bg-white p-3">
        <p className="t-heading">Extrato</p>
        {extrato.length ? (
          <ul className="mt-2 divide-y-2 divide-[var(--cream)]">
            {extrato.map((l, k) => (
              <li key={k} className="flex items-center gap-2 py-1.5 text-sm">
                <span className="w-14 shrink-0 text-xs font-bold opacity-60">{data(l.dia)}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{l.texto}</span>
                <span className={`t-num shrink-0 ${l.valor < 0 ? "text-[var(--red)]" : "text-[var(--grass-2)]"}`}>
                  {l.valor < 0 ? "−" : "+"}
                  {reais(Math.abs(l.valor)).replace("R$ ", "")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm font-bold opacity-60">O dinheiro começa a se mexer no fim do primeiro mês e nos jogos em casa.</p>
        )}
      </div>
    </section>
  );
}
