/**
 * Caixa de entrada e notícias (spec, seção 10.11). Tudo derivado do estado do jogo (save + temporada montada):
 * nada disso vai para o save. Só "até quando li" fica no aparelho.
 */
import { ehNacional } from "@/lib/tp/data/pacote";
import { desfalque } from "@/lib/tp/fisico";
import { SETORES, efeitoTexto, fisicoEm, ganho } from "@/lib/tp/estrutura";
import { hash32 } from "@/lib/tp/rng";
import { cargoAtual, deDia, paraDia, type Dia, type Save } from "@/lib/tp/save/formato";
import type { EstadoCompeticao, Jogo } from "@/lib/tp/temporada/motor";
import type { Liga } from "@/lib/tp/temporada/mundo";
import { objetivo } from "@/lib/tp/temporada/virada";
import { propostasRecebidas } from "@/lib/tp/vendas";
import { clubeExterior, ehExterior } from "@/lib/tp/exterior";
import { ACAO } from "@/lib/tp/temporada/elencos";
import { LICENCAS, analisar, carreiraDe, desempenho, pontosDeControle } from "@/lib/tp/emprego";
import { dinheiro, livroCaixa } from "@/lib/tp/financas";
import { reais } from "@/lib/tp/mercado";
import { DIAS_RELATORIO, estrelas, observados } from "@/lib/tp/contratos";
import { NOME_POSICAO, idadeEm } from "@/lib/tp/data/rate";
import { da, feminina, na, naFase } from "@/lib/competicoes";

export type TipoMensagem = "diretoria" | "proposta" | "medico" | "competicao" | "mercado" | "online";
export type Mensagem = { id: string; dia: Dia; tipo: TipoMensagem; titulo: string; texto: string; link?: string; clubes?: number[] };
export type Noticia = { id: string; dia: Dia; titulo: string; texto?: string; clubes?: number[]; online?: boolean; link?: string };


const nomeComp = (e: EstadoCompeticao) => (e.comp.categoria === "nacional" || (!e.comp.categoria && e.comp.tier) ? `Série ${e.comp.name.replace("Série ", "")}` : e.comp.name);

/** Data do jogo que decide um confronto (o último dele). */
function dataDoConfronto(e: EstadoCompeticao, chave: string): Dia {
  return Math.max(...e.jogos.filter((g) => g.chave === chave).map((g) => g.data));
}
const ultimoJogo = (e: EstadoCompeticao): Jogo | undefined => e.jogos.reduce<Jogo | undefined>((m, g) => (!m || g.data > m.data ? g : m), undefined);

// Mensagens semanais do Prancheta Online (espaço de divulgação "inbox", no máximo 1 por semana de jogo)
const ONLINE = [
  { titulo: "Copa do dia no Prancheta Online", texto: "Hoje tem copa com técnicos de verdade no online. Seu time contra gente mexendo na tática ao vivo." },
  { titulo: "Leilão aberto", texto: "Cartas raras saem no leilão do online a cada 2 horas. Monte o elenco do seu jeito." },
  { titulo: "Ranking dos técnicos", texto: "Leve seu nome para o ranking dos técnicos do Prancheta Online." },
  { titulo: "Desafie um amigo", texto: "No online você joga contra quem quiser. Chame alguém para um clássico." },
];

export function mensagens(save: Save, liga: Liga, es: EstadoCompeticao[], onlineUrl: (slot: string) => string): Mensagem[] {
  const meu = cargoAtual(save)?.clube;
  if (!meu) return [];
  const clube = liga.clubes.get(meu)!;
  const hoje = save.dia;
  const ano = save.temporada;
  const out: Mensagem[] = [];
  const inicio = paraDia(ano, 1, 10);

  // diretoria: objetivo da temporada
  const comp = liga.divisaoDe.get(meu) ?? "";
  const obj = objetivo(clube, comp, liga);
  out.push({ id: `obj:${ano}`, dia: inicio, tipo: "diretoria", titulo: `Objetivo para ${ano}`, texto: `A diretoria do ${clube.nome} espera: ${obj.texto.toLowerCase()}. A confiança no seu trabalho começa a contar a partir de agora.`, clubes: [meu] });
  // diretoria de olho: aviso nos pontos de controle em que a confiança está baixa
  const cargo = cargoAtual(save)!;
  for (const p of pontosDeControle(ano)) {
    if (p > hoje || p < cargo.inicio + 30) continue;
    const d = desempenho(save, liga, es, p);
    if (d && d.jogos >= 5 && d.confianca < 35)
      out.push({ id: `conf:${ano}:${p}`, dia: p, tipo: "diretoria", titulo: "A diretoria está preocupada", texto: `Os resultados não estão agradando (confiança ${d.confianca}/100). Se não melhorar, seu cargo corre risco.`, clubes: [meu] });
  }

  // base: a turma que chegou na peneira e quem pendurou as chuteiras
  if (cargo.inicio <= inicio) {
    const turma = (liga.base.get(meu) ?? []).filter((j) => j.id >= 2_000_000 + (ano - 2000) * 100_000 && j.id < 2_000_000 + (ano - 1999) * 100_000);
    const melhor = [...turma].sort((a, b) => b.potencial - a.potencial)[0];
    if (melhor)
      out.push({ id: `peneira:${ano}`, dia: inicio, tipo: "diretoria", titulo: `Peneira ${ano}: ${turma.length} jovens na base`, texto: `Destaque: ${melhor.nome} (${NOME_POSICAO[melhor.posicao]?.toLowerCase() ?? melhor.posicao}, ${idadeEm(melhor.nascimento, ano)} anos, potencial ${"★".repeat(estrelas(melhor.potencial))}). Promova quem merecer em Elenco.`, clubes: [meu] });
    const foram = liga.aposentadorias.filter((a) => a.clube === meu);
    if (foram.length)
      out.push({ id: `aposenta:${ano}`, dia: inicio, tipo: "diretoria", titulo: foram.length === 1 ? `${foram[0].nome} pendurou as chuteiras` : `${foram.length} jogadores penduraram as chuteiras`, texto: `${foram.map((a) => a.nome).join(", ")} ${foram.length === 1 ? "encerrou" : "encerraram"} a carreira. O elenco tem ${foram.length === 1 ? "uma vaga" : "vagas"} a mais.`, clubes: [meu] });
  }

  // finanças: o caixa entrou no vermelho / saiu dele
  const livro = livroCaixa(save, liga, es);
  // janela de julho com o caixa negativo: a diretoria avisa que vai vender no fim do mês
  const julho = paraDia(ano, 7, 1);
  if (livro && julho <= hoje && livro.inicio <= julho) {
    const saldoJulho = livro.saldoInicial + livro.lancamentos.filter((l) => l.dia < julho).reduce((t, l) => t + l.valor, 0);
    if (saldoJulho < 0)
      out.push({ id: `exige:${ano}`, dia: julho, tipo: "diretoria", titulo: "A diretoria exige vendas", texto: `O caixa está em ${dinheiro(saldoJulho)}. Venda jogadores até 31 de julho para cobrir o buraco, ou a diretoria vende quem vale mais por conta própria.`, link: "/mercado", clubes: [meu] });
  }
  if (livro) {
    let saldo = livro.saldoInicial;
    let vermelho = saldo < 0;
    if (vermelho) out.push({ id: `cx-ini:${livro.inicio}`, dia: livro.inicio, tipo: "diretoria", titulo: "O clube começa com dívida", texto: `O caixa está em ${dinheiro(saldo)}. Sem dinheiro, contratação com custo fica travada e a folha não pode crescer.`, clubes: [meu] });
    for (const l of livro.lancamentos) {
      saldo += l.valor;
      if (!vermelho && saldo < 0) {
        vermelho = true;
        out.push({ id: `cx-neg:${l.dia}`, dia: l.dia, tipo: "diretoria", titulo: "Caixa no vermelho", texto: `O saldo do clube ficou em ${dinheiro(saldo)}. A diretoria travou as contratações com custo até o dinheiro voltar.`, clubes: [meu] });
      } else if (vermelho && saldo >= 0) {
        vermelho = false;
        out.push({ id: `cx-pos:${l.dia}`, dia: l.dia, tipo: "diretoria", titulo: "As contas voltaram para o azul", texto: `O saldo do clube está em ${dinheiro(saldo)}. O mercado está liberado de novo.`, clubes: [meu] });
      }
    }
  }

  // emprego: sondagens, propostas, demissão, licença
  const cs = carreiraDe(save, liga.clubes);
  const an = analisar(save, liga, es);
  const sal = (v: number) => `${reais(v)}/mês`;
  for (const o of an.ofertas) {
    out.push({ id: `sond:${o.clube.id}:${o.dia}`, dia: o.dia, tipo: "proposta", titulo: `O ${o.clube.nome} tem interesse no seu trabalho`, texto: "O clube trocou de técnico e sondou seu nome. Uma proposta formal pode chegar nos próximos dias.", clubes: [o.clube.id] });
    if (o.proposta > hoje) continue;
    const quando = deDia(o.expira).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
    const texto =
      o.estado === "aberta"
        ? `${sal(o.salario)}, contrato de ${o.anos} temporada${o.anos > 1 ? "s" : ""}. Responda na sede até ${quando}.`
        : o.estado === "recusada"
          ? "Você recusou."
          : o.estado === "retirada"
            ? "O clube desistiu depois da negociação."
            : o.estado === "expirada"
              ? "O prazo acabou sem resposta."
              : `${sal(o.salario)}, contrato de ${o.anos} temporada${o.anos > 1 ? "s" : ""}.`;
    out.push({ id: `oferta:${o.clube.id}:${o.dia}`, dia: o.proposta, tipo: "proposta", titulo: `Proposta de emprego: ${o.clube.nome}`, texto, clubes: [o.clube.id] });
  }
  for (const o of cs.ofertas.filter((x) => x.r === 1 || x.r === 4)) {
    const c = liga.clubes.get(o.clube);
    if (c) out.push({ id: `assinou:${o.clube}:${o.dia}`, dia: o.clube === cargo.clube ? cargo.inicio : o.dia, tipo: "diretoria", titulo: `Bem-vindo ao ${c.nome}!`, texto: `Contrato assinado: ${sal(o.salario)} até o fim de ${ano + o.anos}. O elenco já é seu.`, clubes: [o.clube] });
  }
  if (an.demissao)
    out.push({ id: `demissao:${an.demissao.dia}`, dia: an.demissao.dia, tipo: "diretoria", titulo: `A diretoria do ${clube.nome} te demitiu`, texto: "A confiança acabou. Três clubes já ligaram: escolha seu próximo emprego na sede.", clubes: [meu] });
  if (cs.curso && cs.curso.fim <= hoje && cs.curso.fim > paraDia(ano, 1, 1))
    out.push({ id: `licenca:${cs.curso.nivel}`, dia: cs.curso.fim, tipo: "diretoria", titulo: `${LICENCAS[cs.curso.nivel].nome} concluída`, texto: `${LICENCAS[cs.curso.nivel].texto} Os clubes já enxergam seu novo certificado.` });

  // obras do seu clube nesta temporada
  for (const o of save.obras ?? []) {
    if (o.clube !== meu || o.inicio > hoje || o.fim < paraDia(ano, 1, 1)) continue;
    const st = SETORES[o.setor];
    if (o.fim <= hoje) out.push({ id: `obra:${o.setor}:${o.nivel}:${o.fim}`, dia: o.fim, tipo: "diretoria", titulo: `Obra pronta: ${st.nome.toLowerCase()} nível ${o.nivel}`, texto: `${st.texto} Agora: ${efeitoTexto(o.setor, o.nivel, ganho(save, meu, o.setor, o.fim)).toLowerCase()}.`, link: "aba:estrutura", clubes: [meu] });
    else if (o.inicio >= paraDia(ano, 1, 1)) out.push({ id: `obra-ini:${o.setor}:${o.nivel}:${o.inicio}`, dia: o.inicio, tipo: "diretoria", titulo: `Obras começaram: ${st.nome.toLowerCase()}`, texto: `Nível ${o.nivel} fica pronto em ${o.fim - hoje} dia${o.fim - hoje > 1 ? "s" : ""}.`, link: "aba:estrutura", clubes: [meu] });
  }

  // janelas de transferência
  for (const [d, t, x] of [
    [paraDia(ano, 1, 10), "Janela de transferências aberta", "Dá para contratar e vender até 31 de março. Jogadores sem clube podem ser contratados a qualquer hora."],
    [paraDia(ano, 4, 1), "Janela fechada", "A janela fechou. A próxima abre em 1º de julho."],
    [paraDia(ano, 7, 1), "Janela do meio do ano aberta", "A janela fica aberta durante todo o mês de julho."],
    [paraDia(ano, 8, 1), "Janela fechada", "A janela fechou. A próxima abre em janeiro."],
  ] as [Dia, string, string][])
    if (d <= hoje) out.push({ id: `jan:${ano}:${d}`, dia: d, tipo: "mercado", titulo: t, texto: x, link: "/mercado" });

  // propostas pelos seus jogadores
  for (const p of propostasRecebidas(save, liga))
    out.push({
      id: `prop:${p.chave}`,
      dia: Math.max(inicio, p.expira - 7),
      tipo: "proposta",
      titulo: p.exterior ? `Proposta do exterior por ${p.jogador.nome}` : `Proposta por ${p.jogador.nome}`,
      texto: p.exterior
        ? `O ${p.exterior.nome} (${p.exterior.pais}) oferece ${reais(p.valor)}. Ele quer ir: se você recusar, o vestiário fica chateado.`
        : `O ${p.comprador.nome} oferece ${reais(p.valor)}. Responda no mercado antes que expire.`,
      link: "/mercado#propostas",
      ...(p.exterior ? {} : { clubes: [p.comprador.id] }),
    });

  // mercado do ano: empréstimos, vendas para fora e vendas forçadas pela diretoria
  const porIdTodos = new Map(liga.todos.map((j) => [j.id, j]));
  const desde = save.carreira?.desde ?? 0;
  save.decisoes.forEach((d, i) => {
    if (d.ano !== ano || i < desde || (d.dia ?? 0) > hoje) return;
    const nome = porIdTodos.get(d.id)?.nome ?? "O jogador";
    const outro = d.clube ? (liga.clubes.get(d.clube)?.nome ?? clubeExterior(d.clube)?.nome) : undefined;
    const dia = d.dia ?? inicio;
    if (d.acao === ACAO.vendaForcada)
      out.push({ id: `forcada:${d.id}:${ano}`, dia, tipo: "diretoria", titulo: `A diretoria vendeu ${nome}`, texto: `O caixa fechou julho no vermelho. Para pagar as contas, ${nome} foi vendido ao ${outro} por ${reais(d.valor ?? 0)}.`, clubes: [meu] });
    else if (d.acao === ACAO.vender && ehExterior(d.clube)) {
      const c = clubeExterior(d.clube!);
      out.push({ id: `fora:${d.id}:${ano}`, dia, tipo: "mercado", titulo: `${nome} vai jogar fora do Brasil`, texto: `Vendido ao ${c?.nome} (${c?.pais}) por ${reais(d.valor ?? 0)}. Boa sorte na nova casa!` });
    } else if (d.acao === ACAO.pegarEmprestado)
      out.push({ id: `empr:${d.id}:${ano}`, dia, tipo: "mercado", titulo: `${nome} chegou emprestado`, texto: `Veio do ${outro} até dezembro. Você paga ${reais(d.salario ?? 0)}/mês de salário. Na virada ele volta.`, clubes: d.clube ? [d.clube] : undefined });
    else if (d.acao === ACAO.ceder)
      out.push({ id: `cede:${d.id}:${ano}`, dia, tipo: "mercado", titulo: `${nome} emprestado ao ${outro}`, texto: `Vai jogar lá até dezembro, com o salário pago por eles. Volta na virada, mais rodado.`, clubes: d.clube ? [d.clube] : undefined });
  });

  // departamento médico e suspensões (estado de agora)
  const f = fisicoEm(save, liga.clubes, hoje);
  const elenco = liga.elencos.get(meu) ?? [];
  const lesionados = elenco.filter((j) => desfalque(f, j.id, hoje)?.motivo === "lesao");
  if (lesionados.length)
    out.push({
      id: `med:${f.dia}:${lesionados.map((j) => j.id).join(",")}`,
      dia: Math.min(hoje, f.dia),
      tipo: "medico",
      titulo: lesionados.length === 1 ? `${lesionados[0].nome} no departamento médico` : `${lesionados.length} jogadores no departamento médico`,
      texto: lesionados.map((j) => `${j.nome}: volta em ${(f.jogadores[j.id]?.lesaoAte ?? hoje) - hoje} dia(s)`).join(" · "),
      link: "/escalacao",
    });
  const suspensos = elenco.filter((j) => Object.keys(f.jogadores[j.id]?.susp ?? {}).length);
  if (suspensos.length)
    out.push({
      id: `susp:${f.dia}:${suspensos.map((j) => j.id).join(",")}`,
      dia: Math.min(hoje, f.dia),
      tipo: "medico",
      titulo: suspensos.length === 1 ? `${suspensos[0].nome} está suspenso` : `${suspensos.length} jogadores suspensos`,
      texto: suspensos
        .map((j) => {
          const comps = Object.keys(f.jogadores[j.id]!.susp!).map((c) => liga.comps.get(c)?.name ?? c);
          return `${j.nome} (${comps.join(", ")})`;
        })
        .join(" · "),
      link: "/escalacao",
    });

  // relatórios do olheiro
  for (const [id, d] of observados(save)) {
    const pronto = d + DIAS_RELATORIO;
    const j = liga.todos.find((x) => x.id === id);
    if (pronto > hoje || !j) continue;
    const e = estrelas(j.potencial);
    const veredito = e >= 4 && j.potencial - j.geral >= 8 ? "Pode virar craque. Vale o investimento." : e >= 3 ? "Bom jogador, pode crescer mais um pouco." : "Já está perto do limite dele.";
    out.push({
      id: `olheiro:${id}:${d}`,
      dia: pronto,
      tipo: "mercado",
      titulo: `Relatório do olheiro: ${j.nome}`,
      texto: `${NOME_POSICAO[j.posicao]}, ${idadeEm(j.nascimento, ano) || "?"} anos, nota ${j.geral}, potencial ${"★".repeat(e)}${"☆".repeat(5 - e)}. ${veredito}`,
      link: "/mercado",
      clubes: j.clube ? [j.clube] : undefined,
    });
  }

  // contratos terminando (aviso em 1º de julho)
  const avisoContrato = paraDia(ano, 7, 1);
  const renovados = new Set(save.decisoes.filter((d) => d.ano === ano && d.acao === 7).map((d) => d.id));
  const acabando = (liga.todos.filter((j) => j.clube === meu && !j.base && (j.contratoAte ?? 9999) <= ano && !renovados.has(j.id)) as { nome: string }[]).map((j) => j.nome);
  if (hoje >= avisoContrato && acabando.length)
    out.push({ id: `contratos:${ano}`, dia: avisoContrato, tipo: "diretoria", titulo: `${acabando.length} contrato${acabando.length > 1 ? "s terminam" : " termina"} no fim da temporada`, texto: `${acabando.join(", ")}. Renove em Elenco → Gerenciar, ou eles saem de graça.`, clubes: [meu] });

  // promessas quebradas
  for (const [id, e] of Object.entries(f.jogadores)) {
    if (!e.prom?.[2]) continue;
    const j = elenco.find((x) => x.id === +id);
    if (j) out.push({ id: `prom:${id}:${e.prom[2]}`, dia: e.prom[2], tipo: "diretoria", titulo: `${j.nome} reclama: prometeram que seria titular`, texto: "O vestiário não gostou da promessa quebrada. A moral do time caiu.", clubes: [meu] });
  }

  // competições: confrontos decididos, títulos
  for (const e of es) {
    for (const cf of e.confrontos) {
      if (!cf.vencedor || (cf.a !== meu && cf.b !== meu)) continue;
      const d = dataDoConfronto(e, cf.chave);
      if (d > hoje) continue;
      const rival = liga.clubes.get(cf.a === meu ? cf.b : cf.a);
      const passou = cf.vencedor === meu;
      const final = /^final/i.test(cf.fase);
      if (final && passou) continue; // a mensagem do título cobre
      if (final) {
        out.push({ id: `cf:${e.comp.id}:${cf.chave}`, dia: d, tipo: "competicao", titulo: `Vice-campeão ${da(e.comp.id)} ${nomeComp(e)}`, texto: `O ${rival?.nome} venceu a final e ficou com o título. O ${clube.nome} fica com o vice.`, clubes: [meu, rival?.id ?? 0] });
        continue;
      }
      out.push({
        id: `cf:${e.comp.id}:${cf.chave}`,
        dia: d,
        tipo: "competicao",
        titulo: passou ? `Classificado ${na(e.comp.id)} ${nomeComp(e)}` : `Eliminado ${da(e.comp.id)} ${nomeComp(e)}`,
        texto: passou ? `O ${clube.nome} passou pelo ${rival?.nome} ${naFase(cf.fase)}.` : `O ${rival?.nome} eliminou o ${clube.nome} ${naFase(cf.fase)}.`,
        clubes: [meu, rival?.id ?? 0],
      });
    }
    const u = ultimoJogo(e);
    if (e.fim && e.campeao === meu && u && u.data <= hoje)
      out.push({ id: `tit:${e.comp.id}:${ano}`, dia: u.data, tipo: "competicao", titulo: `🏆 Campeão ${da(e.comp.id)} ${nomeComp(e)}!`, texto: `Título do ${clube.nome} na temporada ${ano}. A diretoria e a torcida estão em festa.`, clubes: [meu] });
  }

  // mensagem semanal do Prancheta Online
  // (só a da semana atual fica na caixa, a partir da 2ª semana)
  const semana = Math.floor((hoje - inicio) / 7);
  if (semana >= 1) {
    const m = ONLINE[hash32(`${save.semente}:online:${ano}:${semana}`) % ONLINE.length];
    out.push({ id: `online:${ano}:${semana}`, dia: inicio + semana * 7, tipo: "online", titulo: m.titulo, texto: m.texto, link: onlineUrl("inbox") });
  }

  return out.filter((m) => m.dia <= hoje).sort((a, b) => b.dia - a.dia || a.id.localeCompare(b.id));
}

const NOTAS_ONLINE = ["Copa da Várzea online tem 32 técnicos hoje", "Leilão do online solta cartas raras a cada 2 horas", "Ranking dos técnicos do online muda toda semana", "Clássicos entre amigos movimentam o Prancheta Online"];

export function noticias(save: Save, liga: Liga, es: EstadoCompeticao[], onlineUrl: (slot: string) => string): Noticia[] {
  const hoje = save.dia;
  const nome = (id: number) => liga.clubes.get(id)?.nome ?? "?";
  const rep = (id: number) => liga.clubes.get(id)?.reputacao ?? 0;
  const out: Noticia[] = [];
  // aposentadorias de nomes conhecidos
  for (const a of liga.aposentadorias.filter((x) => x.geral >= 66 || (liga.clubes.get(x.clube)?.reputacao ?? 0) >= 60).sort((x, y) => y.geral - x.geral).slice(0, 6))
    out.push({ id: `apos:${a.id}`, dia: paraDia(save.temporada, 1, 10), titulo: `${a.nome} se aposenta${a.clube > 0 ? ` no ${nome(a.clube)}` : ""}`, texto: "Fim de uma carreira", clubes: a.clube > 0 ? [a.clube] : [] });
  for (const e of es) {
    const cn = nomeComp(e);
    // goleadas (5+ gols de diferença)
    for (const g of e.jogos) {
      const p = e.placares[g.i];
      if (!p || g.data > hoje || Math.abs(p[0] - p[1]) < 5) continue;
      const [v, d, gv, gd] = p[0] > p[1] ? [g.casa, g.fora, p[0], p[1]] : [g.fora, g.casa, p[1], p[0]];
      // só goleada que é notícia: 6+ gols de diferença, ou 5 em cima de clube médio/grande
      if (gv - gd < 6 && rep(d) < 45) continue;
      out.push({ id: `gol:${e.comp.id}:${g.i}`, dia: g.data, titulo: `${nome(v)} goleia o ${nome(d)} por ${gv} a ${gd}`, texto: `${cn} · ${g.fase}`, clubes: [v, d] });
    }
    // zebras no mata-mata
    for (const cf of e.confrontos) {
      if (!cf.vencedor) continue;
      const perdeu = cf.vencedor === cf.a ? cf.b : cf.a;
      if (rep(perdeu) - rep(cf.vencedor) < 25) continue;
      const d = dataDoConfronto(e, cf.chave);
      if (d <= hoje) out.push({ id: `zebra:${e.comp.id}:${cf.chave}`, dia: d, titulo: `Zebra! ${nome(cf.vencedor)} elimina o ${nome(perdeu)}`, texto: `${cn} · ${cf.fase}`, clubes: [cf.vencedor, perdeu] });
    }
    // líder das séries a cada 5 rodadas
    if (ehNacional(e.comp) && e.comp.format === "round-robin") {
      const rodadas = [...new Set(e.jogos.map((g) => g.rodada))].sort((a, b) => a - b);
      for (const r of rodadas.filter((x) => (x + 1) % 5 === 0)) {
        const js = e.jogos.filter((g) => g.rodada <= r);
        const d = Math.max(...js.filter((g) => g.rodada === r).map((g) => g.data));
        if (d > hoje || !js.every((g) => e.placares[g.i])) continue;
        const pts = new Map<number, number>();
        for (const g of js) {
          const p = e.placares[g.i]!;
          pts.set(g.casa, (pts.get(g.casa) ?? 0) + (p[0] > p[1] ? 3 : p[0] === p[1] ? 1 : 0));
          pts.set(g.fora, (pts.get(g.fora) ?? 0) + (p[1] > p[0] ? 3 : p[0] === p[1] ? 1 : 0));
        }
        const [lider, p] = [...pts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
        out.push({ id: `lider:${e.comp.id}:${r}`, dia: d, titulo: `${nome(lider)} lidera ${feminina(e.comp.id) ? "a" : "o"} ${cn} depois de ${r + 1} rodadas`, texto: `${p} pontos`, clubes: [lider] });
      }
    }
    // campeões
    const u = ultimoJogo(e);
    if (e.fim && e.campeao && u && u.data <= hoje) out.push({ id: `campeao:${e.comp.id}`, dia: u.data, titulo: `${nome(e.campeao)} é campeão ${da(e.comp.id)} ${cn}`, texto: `Temporada ${save.temporada}`, clubes: [e.campeao] });
  }
  // maiores transferências entre os outros clubes (até 10 por janela)
  for (const janela of [0, 1] as const) {
    const d = paraDia(save.temporada, janela === 0 ? 1 : 7, janela === 0 ? 20 : 15);
    if (d > hoje) continue;
    const top = liga.transferencias.filter((t) => t.janela === janela && t.de !== 0).sort((a, b) => b.valor - a.valor).slice(0, 10);
    for (const t of top) {
      const j = liga.todos.find((x) => x.id === t.id);
      if (j) out.push({ id: `transf:${t.id}:${t.ano}:${janela}`, dia: d, titulo: `${nome(t.para)} contrata ${j.nome}, do ${nome(t.de)}`, texto: `${NOME_POSICAO[j.posicao]} · ${reais(t.valor)}`, clubes: [t.para, t.de] });
    }
  }
  const lista = out.sort((a, b) => b.dia - a.dia || a.id.localeCompare(b.id)).slice(0, 60);
  // nota do online a cada ~10 notícias (espaço "news")
  const comNotas: Noticia[] = [];
  lista.forEach((n, i) => {
    comNotas.push(n);
    if (i % 10 === 9) comNotas.push({ id: `online:${n.id}`, dia: n.dia, titulo: NOTAS_ONLINE[(i / 10) % NOTAS_ONLINE.length | 0], online: true, link: onlineUrl("news") });
  });
  return comNotas;
}

export const dataCurta = (d: Dia) => deDia(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }).replace(".", "");
