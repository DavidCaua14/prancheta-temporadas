/**
 * Tutorial da primeira semana: a mascote mostra sede, escalação e partida, passo a passo.
 * Cada passo aponta para um elemento marcado com `data-tut` na página dele. O progresso fica no aparelho
 * (localStorage, por usuário): é conveniência de tela, não estado do jogo. Só começa sozinho em carreira nova.
 */
import type { Save } from "@/lib/tp/save/formato";

export type PaginaTutorial = "sede" | "escalacao" | "partida";

export type Passo = {
  pagina: PaginaTutorial;
  /** valor do atributo data-tut do elemento destacado (sem alvo = balão no meio da tela) */
  alvo?: string;
  titulo: string;
  texto: string;
  /** botão que leva para outra página (avança o tutorial e navega) */
  ir?: { rotulo: string; href: string };
};

export const PASSOS: Passo[] = [
  { pagina: "sede", titulo: "Bem-vindo, professor!", texto: "Eu sou sua auxiliar. Em um minutinho te mostro o básico para o primeiro jogo. Dá para pular quando quiser." },
  { pagina: "sede", alvo: "proximo-jogo", titulo: "Seu próximo jogo", texto: "Aqui aparece o adversário, a data e se é em casa ou fora. Antes de jogar, vale conferir a escalação." },
  { pagina: "sede", alvo: "diretoria", titulo: "A diretoria de olho", texto: "Tem um objetivo para a temporada. A barra é a confiança: vitória sobe, derrota desce. Se ela zerar, você é demitido." },
  { pagina: "sede", alvo: "atalhos", titulo: "Tudo do clube", texto: "Daqui você abre o elenco, a escalação, os campeonatos, o mercado de jogadores e a caixa de entrada com as mensagens." },
  { pagina: "sede", alvo: "caixa-clube", titulo: "O dinheiro do clube", texto: "Paga salários, contratações e obras. Se ficar no vermelho, a diretoria trava as contratações." },
  { pagina: "sede", alvo: "btn-escalacao", titulo: "Vamos montar o time", texto: "Na escalação você escolhe quem joga e como o time joga.", ir: { rotulo: "Ir para a escalação", href: "/escalacao" } },
  { pagina: "escalacao", alvo: "campinho", titulo: "Seu time em campo", texto: "Toque numa posição e depois num reserva para trocar. O número é a nota naquela posição: verde joga bem, amarelo está adaptado, vermelho está fora de posição." },
  { pagina: "escalacao", alvo: "escalar-melhores", titulo: "Na dúvida...", texto: "...este botão escala os melhores sozinho, já tirando lesionados e suspensos." },
  { pagina: "escalacao", alvo: "instrucoes", titulo: "O jeito de jogar", texto: "Postura, marcação, passe e companhia. Se não souber o que escolher, deixe no Padrão: dá para mudar a qualquer hora, até no meio do jogo." },
  { pagina: "escalacao", alvo: "adversario", titulo: "Conheça o rival", texto: "O relatório mostra a formação provável, quem é perigoso e dicas do que fazer contra ele." },
  { pagina: "escalacao", alvo: "salvar-escalacao", titulo: "Mexeu? Salva!", texto: "Se mudou alguma coisa, toque em Salvar. Depois é voltar para a sede e entrar em campo.", ir: { rotulo: "Voltar para a sede", href: "/carreira" } },
  { pagina: "sede", alvo: "btn-jogar", titulo: "Hora do jogo!", texto: "Tudo pronto. Toque em Jogar para ir ao estádio.", ir: { rotulo: "Jogar", href: "/partida" } },
  { pagina: "partida", alvo: "partida-inicio", titulo: "Antes de começar", texto: "Com o jogo rolando aparecem os botões: pausar, velocidade (1x, 2x, 4x), tática, substituição e \"Ir para o fim\" para ver logo o resultado." },
  { pagina: "partida", titulo: "É com você!", texto: "Mercado, finanças, base e estrutura você descobre aos poucos: tem dica minha em toda tela e um \"?\" explicando os números. Boa sorte, professor!" },
];

/** Carreira que ainda não jogou nenhuma partida: o tutorial começa sozinho. */
export const carreiraNova = (s: Save) => !s.historico.length && !s.fisico?.partidas && !s.partida && s.cargos.length === 1;

const chave = (uid: string) => `tp-tutorial:${uid}`;
const EVENTO = "tp-tutorial";

/** Valor salvo: índice do passo, "fim", ou null (nunca começou). */
export function lerTutorial(uid: string): string | null {
  try {
    return localStorage.getItem(chave(uid));
  } catch {
    return null;
  }
}

export function gravarTutorial(uid: string, valor: number | "fim") {
  try {
    localStorage.setItem(chave(uid), String(valor));
  } catch {
    // sem armazenamento (aba anônima, bloqueado): o tutorial só não lembra onde parou
  }
  window.dispatchEvent(new Event(EVENTO));
}

export function ouvirTutorial(cb: () => void) {
  window.addEventListener(EVENTO, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENTO, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Passo atual (null = sem tutorial): sem registro, só começa em carreira nova. */
export function passoAtual(valor: string | null, nova: boolean): number | null {
  if (valor === null) return nova ? 0 : null;
  if (valor === "fim") return null;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 0 && n < PASSOS.length ? n : null;
}
