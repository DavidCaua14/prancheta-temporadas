# Planilhas do Brasil

`clubes-<série>.csv`, separado por `;`. Edite à vontade: rodar os scripts de novo **não** apaga suas mudanças.

| Coluna | O que é |
|---|---|
| `id` | Identificador (minúsculas, hífens). Não mude depois de publicado: `ids.json` liga ele ao número usado nos saves |
| `nome`, `sigla` | Nome curto e sigla de 3 letras (placar e escudo gerado) |
| `uf`, `cidade`, `estadio`, `capacidade` | Da Wikipédia |
| `divisao` | Competição em `competicoes.json` (ex.: `br-d`) |
| `reputacao` | 0–100. Define força, folha e objetivo até existirem elencos. Série D fica entre 18 e 31 hoje |
| `cor1`, `cor2` | Cores do uniforme (`#rrggbb`). Vazio = cinza |
| `escudo` | Nome do arquivo em `public/crests` (sem `-128.webp`). Vazio = escudo gerado com as cores e a sigla |
| `classificacao` | Como entrou na competição (só referência) |
| `wiki` | Artigo da Wikipédia usado para as cores (fonte) |

Depois de editar: `node scripts/tp/build-pack.mjs`. Se algo estiver errado, ele lista e não gera.

## Jogadores

`jogadores-<série>.csv`, separado por `;`. Uma linha por jogador.

| Coluna | O que é | Obrigatório |
|---|---|---|
| `clube` | O `id` do clube na planilha de clubes (ex.: `abc`) | sim |
| `nome` | Nome como aparece na camisa/súmula (ex.: `Wallyson`) | sim |
| `posicao` | `GOL`, `ZAG`, `LD`, `LE`, `VOL`, `MC`, `MEI`, `PD`, `PE` ou `ATA` | sim |
| `nascimento` | `AAAA-MM-DD` (ou só o ano `AAAA`). Vazio = 26 anos até alguém preencher | não |
| `nacionalidade` | Código de 2 letras (`BR`, `AR`, `UY`...). Vazio = `BR` | não |
| `pe` | `D` (direito), `E` (esquerdo) ou `A` (ambidestro). Vazio = `D` | não |
| `ovr`, `pot` | Nota geral e potencial (1–99) se quiser fixar. Vazio = o jogo estima pela divisão, idade e posição | não |
| `numero` | Número da camisa | não |
| `fonte` | De onde veio (site, súmula, Wikipédia...) | recomendado |
| `pos_exata` | `1` = posição exata; `0` = só o setor (defensor/meia/atacante): joga em qualquer vaga do setor sem perder rendimento. Vazio = `1` | não |

Dica: 22 a 30 jogadores por clube. Para trocar um jogador de clube, mude só a coluna `clube`.

As linhas com `fonte` começando em `wikipedia-en` vêm de `scripts/tp/wiki-elencos.mjs` e são trocadas quando o
script roda de novo. **Se você escrever o elenco de um clube à mão (outra fonte), o script não mexe mais nesse clube.**

**Jogadores genéricos:** clube sem elenco real (70 da Série D, Anápolis e Floresta-CE) recebe 24 jogadores com nomes
inventados, e elenco real curto é completado até 22. Eles ficam em `jogadores-genericos.csv` (fonte `gerado`), feito
por `node scripts/tp/gerar-genericos.mjs`. **Não edite esse arquivo:** coloque o elenco real em `jogadores-<série>.csv`
e rode o gerador de novo; os genéricos daquele clube somem sozinhos.

Jogador real sem nascimento fica com 26 anos até alguém preencher.

Elenco marcado na Wikipédia como de temporada antiga (ex.: "2024 season team") é ignorado e o clube fica com
genéricos (hoje: Águia de Marabá).

## Estaduais e copas (pacote real@2)

Planilhas novas, no mesmo formato das de séries:

- `clubes-estaduais.csv`: clubes brasileiros que **não** estão nas Séries A–D (só estadual e/ou Copa do Brasil).
  `divisao` vazia. Coluna `nivel` = `br-e` (força estimada abaixo da Série D).
- `clubes-sul-americanos.csv`: estrangeiros da Libertadores e da Sul-Americana. Em `uf` vai o código do país
  (`ARG`, `URU`, `COL`, `PAR`, `CHI`, `EQU`, `PER`, `BOL`, `VEN`); `nivel` = `sa`; a reputação define a força.
- `jogadores-estaduais.csv` e `jogadores-sul-americanos.csv`: elencos da Wikipédia em inglês
  (`node scripts/tp/wiki-elencos.mjs --so=estaduais,sul-americanos`). Quem não tem elenco recebe genéricos
  (estrangeiros com nomes em espanhol).

Em `competicoes.json`, cada competição tem `categoria`: `nacional` (séries), `estadual`, `copa` (Copa do Brasil)
ou `continental`. Estaduais e copas usam `format: "fases"`:

| Campo | O que é |
|---|---|
| `participantes` | Estaduais: ids-texto dos clubes |
| `entradas` | Copas: fase (índice) → clubes que entram nela |
| `dias` | Dias da semana dos jogos (`dom`, `qua`...). Séries no domingo, estaduais sábado e quarta, Copa do Brasil quinta, Libertadores terça, Sul-Americana quarta |
| `fases` | Lista de fases: `tipo` `pontos` (com `grupos`, `modo` `todos`/`cruzado`/`potes`, `turnos`) ou `mata` (`jogos` 1 ou 2, `pares`, `sorteio`, `vantagem`), cada uma com a janela `datas` |

Quem joga cada fase sai de **fichas**: `N` (quem entra nesta fase), `G1-8` (1º ao 8º da classificação geral da
última fase de pontos), `A1` (1º do grupo A), `2*` (todos os 2ºs, do melhor ao pior; `2*:1` = só o melhor),
`V*`/`V3` (vencedores do mata-mata anterior), `P*` (perdedores), `#clube` (um clube direto) e
`X:lib:Terceira fase:P*` (resultado de outra competição — os eliminados da Libertadores entram na Sul-Americana).

Fontes: artigo da edição 2026 de cada estadual na Wikipédia (16 em português, AL e ES em inglês),
"2026 Copa do Brasil", "2026 Copa Libertadores" e "2026 Copa Sudamericana" (Wikipédia em inglês).
**Listas aproximadas** (sem artigo de 2026 na Wikipédia): AC, AP, DF, MT, TO (clubes do estado na Copa do Brasil e na
Série D 2026 + campeão de 2026), MS, RN e PI (edição de 2025) e RO (tabela da edição atual no artigo geral).
Disputas paralelas (Taça Rio, 3º lugar, torneio da morte/rebaixamento estadual) não entram: só a disputa do título.

Da 2ª temporada em diante: estaduais com os mesmos clubes; na Copa do Brasil a Série A atual entra na 5ª fase e
quem caiu herda a vaga de quem subiu; nas copas sul-americanas os estrangeiros continuam os de 2026 e os brasileiros
vêm da temporada anterior (campeões da Libertadores, Copa do Brasil e Sul-Americana, depois a tabela da Série A).
