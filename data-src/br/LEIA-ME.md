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
