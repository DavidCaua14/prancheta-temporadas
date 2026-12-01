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
