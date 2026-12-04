# Arquitetura — Prancheta Temporadas

**A regra é a especificação: [`docs/PRANCHETA_TEMPORADAS.md`](PRANCHETA_TEMPORADAS.md)** (cópia da que mora no
repositório do online). Este arquivo registra só as decisões do dono que mudam ou completam a spec, e onde está
cada parte no código.

## Decisões do dono (dezembro de 2026)

| Tema | Spec | Decisão |
|---|---|---|
| Onde fica | Dentro do projeto do online | Repositório e site próprios (`prancheta-temporadas.vercel.app`) |
| Supabase | Mesmo projeto do online (mesma conta) | **Projeto separado** (`aztfhpcjbilwqiiatfdt`). Login com Google, conta própria do Temporadas |
| Banco | `tp_saves` + bucket `tp-saves` | Igual à spec (seção 6.1), migração `supabase/migrations/20261201000000_tp_saves.sql` |
| Países | Sugestão Brasil + Espanha | **Só Brasil** no começo. Espanha depois |
| Criação do técnico | Nome, nacionalidade, idade, estilo, passado (reputação inicial 5–20) | Nome, nacionalidade, idade, estilo e **boneco cartoon** (7 números no save). **Sem passado: todo técnico começa com reputação 0** e só sobe jogando o Temporadas. Atributos iniciais modestos (4–9) |
| Escudos | `public/tp/logos/<pais>/` | `public/crests/<slug>-128.webp` e `-64.webp` (já existiam; `scripts/build-crests.mjs`) |
| Temporada do pacote | 2027 no exemplo | 2026: participantes reais da Série D 2026 (Wikipédia) |

## Onde está cada coisa

| Parte | Arquivo |
|---|---|
| Banco | `supabase/migrations/20261201000000_tp_saves.sql` (a de 30/11 criou tabelas que esta apaga) |
| Login | `components/auth/LoginScreen.tsx`, `app/auth/callback`, `lib/supabase/` — passo a passo em `docs/LOGIN.md` |
| Técnico | `app/tecnico/novo`, `components/tecnico/`, `lib/tp/tecnico.ts` |
| Primeiro clube | `app/carreira/nova`, `components/tp/EscolherClube.tsx`, `lib/tp/clube.ts` |
| Carreira | `app/carreira`, `components/tp/Carreira.tsx`, `lib/tp/carreira.ts` |
| Save | `lib/tp/save/formato.ts` (o que guarda), `codec.ts` (binário + gzip), `local.ts` (IndexedDB), `nuvem.ts` (Storage + `tp_commit`) |
| Sementes | `lib/tp/rng.ts` (`hash32`, `rng`) |
| Dados | `data-src/br/` (planilhas que o dono revisa) → `scripts/tp/build-pack.mjs` → `public/tp/data/real@1/` |
| Escudo na tela | `components/tp/EscudoClube.tsx` (real ou gerado pelas cores e sigla) |
| Admin | `/admin`: `components/admin/Painel.tsx`, `lib/admin.ts`, migração `supabase/migrations/20261204000000_tp_admin.sql` — ver `docs/ADMIN.md` (admin fixo: contatodavidcaua@gmail.com) |

## Save hoje (formato 2)

Arquivo binário: `"TP"` + formato + blocos `[etiqueta][tamanho][conteúdo]` (cabeçalho, técnico, cargos), depois
gzip. Bloco desconhecido é pulado, então formatos novos abrem saves antigos (o formato 2 lê o 1 e descarta o "passado"). Uma carreira recém-criada tem ~0,1 KB.

Fluxo: salva no IndexedDB (chave `usuario:slot`) → envia para `tp-saves/{uid}/0.bin` → `tp_commit` com a versão
esperada. Antes do envio confere a versão da nuvem, para não sobrescrever o arquivo de outro aparelho. Em conflito,
a tela da carreira pergunta qual versão manter.

## Temporada

`lib/tp/temporada/motor.ts` monta as quatro séries a partir do `competicoes.json` do pacote (pontos corridos,
playoff da B, segunda fase e final da C, 16 grupos reais + mata-mata + playoff de acesso da D) e simula com
semente. **O save guarda só os placares** (1 byte por jogo, na ordem dos jogos; ~1 KB com uma temporada inteira):
calendário, tabelas e chaveamentos são recalculados. "Continuar" simula todas as séries até o próximo jogo do seu
clube (`avancar` em `lib/tp/carreira.ts`).

- Força do time: média dos 11 melhores num 4-3-3 (`forcaDoTime`). Placar: Poisson pela diferença de força, com
  vantagem de casa. É o nível "rápido" da spec; o motor do online entra na Fase 2 (partida ao vivo).
- Datas: cada série espalha as rodadas igualmente entre `start` e `end` (aproximação das datas reais).
- Desempate: pontos, vitórias, saldo, gols pró.
- Ainda não: Copa do Brasil, Web Worker, transferências entre clubes do computador, empréstimos.

### Mercado (`lib/tp/mercado.ts`, tela `/mercado`)

- **Dinheiro:** verba de transferências da temporada = 3× a folha do elenco no início dela; teto da folha = essa
  folha + 15%. Escala sozinha com o clube (ABC: verba ~R$ 1,7 mi; Flamengo: ~R$ 26 mi). Dispensar abre folha.
- **Preços:** salário = R$ 4 mil × 1,13^(nota − 40); valor = salário × 30, ajustado pela idade/potencial e mais
  caro acima de nota 65.
- **Clube:** pede o valor de mercado (titular ×1,25, um dos 3 melhores ×1,5, ±8% por clube). Oferta ≥ pedido:
  aceita; ≥ 80%: contraproposta no meio; ≥ 55%: contraproposta no pedido; abaixo: recusa. Na 3ª tentativa encerra.
- **Jogador:** recusa se o clube dele tiver reputação 25+ acima da do seu; pede salário de mercado +5% (+15% ou
  +35% se vier de clube maior); livre pede 90%. O empresário avisa a recusa antes da negociação.
- **Janelas:** 10/jan–31/mar e julho. Livre pode ser contratado sempre. Elenco até 32.
- **Save:** contratação é uma decisão (`acao` 2) com valor e salário. "Possíveis reforços" filtra quem viria e cabe.
- Testes: `tests/mercado.test.ts`.

### Escalação e tática (`lib/tp/tatica.ts`, tela `/escalacao`)

- Reaproveita do online: as 14 formações (com as posições no campo), o encaixe por posição (verde = na posição,
  amarelo = adaptado ≥ 80%, vermelho = improvisado) e os textos das opções de tática.
- Você escolhe formação, titulares (toque na vaga, depois no reserva ou em outro titular), postura (5), marcação
  (3) e ritmo (3). "Escalar os melhores" refaz pela escalação automática. Linha, amplitude e passe entram com a
  partida ao vivo (dependem de atributos que o motor rápido não usa).
- **Força na simulação:** todos os times usam a mesma conta: escalação automática na melhor formação para o elenco,
  com desconto de quem joga fora de posição (`melhorFormacao`); o seu usa a sua escalação.
- **Tática na simulação:** multiplica os gols que o time faz e os que deixa fazer (Retranca 0,75/0,72 … Tudo pra
  frente 1,25/1,30; pressão +4% ataque −5% exposição; ritmo acelerado ±8% nos dois).
- **Posição aproximada:** jogador que só tem o setor na Wikipédia (defensor/meia/atacante; coluna `pos_exata` = 0,
  ~1.300 jogadores) joga em qualquer vaga do setor sem desconto. Sem isso, elencos reais perdiam força para os
  genéricos.
- Save formato 7: bloco de escalação (formação, 11 ids, postura, marcação, ritmo). Quem saiu do elenco é trocado
  pelo melhor disponível para a vaga.
- Testes: `tests/tatica.test.ts`.

### Partida ao vivo (`lib/tp/sim/`, tela `/partida`)

- **Motor do Prancheta Online** copiado sem mudar a lógica (`engine.ts`, `narration.ts`, `lineup.ts`, `pace.ts`):
  narração lance a lance, estatísticas, cartões, lesões, substituições da IA e mudanças do técnico. Únicas
  adaptações: as cartas vêm de `carta.ts` (6 atributos pela receita do online: perfil da posição em volta da nota) e
  o encaixe respeita a posição aproximada (`formacoes.ts`, `fitCarta`).
- "Jogar ao vivo": simula tudo até a véspera, abre a partida com a sua escalação e tática contra o time do
  computador (melhor formação, postura equilibrada, IA ligada). Pausa, 1x/2x/4x, intervalo, tática (postura,
  linha, jogo, ritmo), até 5 substituições, "Ir para o fim". O placar final vai para a tabela (`fixos` no motor da
  temporada) e os outros jogos do dia são simulados. "Simular" faz o mesmo sem mostrar.
- Semente da partida = carreira + ano + jogo: mesmas mudanças → mesmo jogo.
- **Partida em andamento** (save formato 8, bloco `partida`): competição, jogo, minuto, se passou do intervalo e as
  mudanças do técnico. Guardada no apito inicial, a cada mudança, na pausa, a cada 15 minutos de jogo e ao sair da
  aba (no aparelho; nuvem no ritmo de 3 min). Voltar à partida continua no mesmo lance; não dá mais para recomeçar.
  Enquanto ela existe, escalação, mercado e decisões de elenco ficam travados (`PartidaEmAndamento`), e "Simular"
  termina o jogo respeitando as mudanças feitas. "Avançar 1 semana" para na véspera do seu jogo.
- **Calibragem:** a simulação rápida (outros jogos) foi ajustada para dar resultados parecidos com o motor
  (`tests/calibragem.test.ts`: vitórias do mandante a até 12 p.p.).
- Ícones dos lances (`EventIcon`): `components/ui/Icon.tsx` agora é o do online.
- Testes: `tests/partida.test.ts`, `tests/calibragem.test.ts`.

### Nuvem: no máximo 1 envio a cada 3 minutos (spec, R4)

O save vai para o aparelho na hora. A cópia na nuvem é invisível: vai no fim de cada partida, na virada de temporada,
ao sair/esconder a aba, quando a internet volta e a cada 3 minutos com o jogo aberto (só se mudou). A tela não mostra
status de save; só um conflito entre aparelhos aparece.

### Venda (`lib/tp/vendas.ts`)

- Com a janela aberta, uma rodada de propostas por semana. Compradores: clubes com reputação ≥ a do seu − 5,
  para quem o jogador seria titular (nota ≥ nível do time − 3) e que podem pagar (3× a folha deles).
- Chance por jogador por semana: 3% (+3% se ainda vai crescer); **à venda: 35%**, com valor um pouco menor.
  Valor: 90–115% do valor de mercado (à venda: 80–100%). No máximo 3 novas por semana; 1 por jogador (a maior).
- Proposta vale 2 semanas. **Aceitar** (vende), **Recusar**, ou **Pedir +20%**: o comprador paga se couber no
  máximo dele (5–30% acima da oferta), senão desiste.
- Venda devolve o dinheiro à verba e tira o salário da folha. Save formato 6: decisões `listar`/`tirarDaVenda`,
  `vender` (valor e comprador) e `recusarProposta` (comprador). As propostas são recalculadas.
- Com a janela aberta, a carreira mostra "Avançar 1 semana" (time da Série D só joga em abril).
- Testes: `tests/vendas.test.ts`.

### Categorias de base (`lib/tp/temporada/elencos.ts`)

- Todo início de temporada (a 1ª inclusive) cada clube recebe 3 jovens de 16–18 anos (o seu, 4), com nomes
  inventados (`lib/tp/data/nomes.ts`), sempre os mesmos na mesma carreira. Clube maior forma melhor: nota
  28 + 0,3×reputação, potencial nota + 8–26 + 0,1×reputação.
- **Seu clube:** os jovens ficam na base até você **promover** (elenco principal, até 32) ou **dispensar**. Quem não
  for promovido até os 21 sai. Você também pode dispensar qualquer jogador do elenco ("Gerenciar").
- **Outros clubes:** promovem todos e dispensam os de menor valor para não passar de 32 (ou do tamanho real
  inicial, se maior). No 1º ano ninguém é dispensado.
- Dispensado vira **livre** (clube 0) e continua no mundo (para o mercado) até se aposentar (ver "Base e jovens").
- O save guarda só as **suas decisões** (`decisoes`: id, ano, ação). O resto é recalculado ano a ano junto com a
  evolução. Nível médio dos elencos em 10 anos: 53,5 → 55,4 (sem a base caía para 48).
- Testes: `tests/base.test.ts`.

### Evolução dos jogadores (`lib/tp/temporada/evolucao.ts`)

- A cada temporada, pela idade: até 23 crescem rumo ao potencial (22–42% do que falta por ano); 24–28 crescem
  pouco; 29–31 estáveis; 32+ caem (0,8 + 0,35 por ano acima de 31, com sorteio). 8% dos jovens até 21 ganham
  potencial extra (revelação tardia). Notas entre 25 e 95; potencial nunca abaixo da nota.
- Aposentadoria a partir dos 34 (ver "Base e jovens").
- O técnico dá um empurrão aos jovens (até 23) do clube onde trabalhou em cada ano, pelo atributo "Jovens".
- Sem minutos e treino ainda, é função pura de pacote + semente da carreira + histórico: **nada vai para o save**.
  Quando houver minutos/treino, as diferenças passam a ser guardadas (spec, 7.2).
- Sem base nem mercado, os elencos só envelhecem: o nível médio fica estável por ~5 anos (55) e cai depois
  (48 em 10 anos). As categorias de base e o mercado resolvem isso.
- Testes: `tests/evolucao.test.ts`.

### Virada de temporada (`lib/tp/temporada/virada.ts`)

- **Objetivo da diretoria** pelo tamanho do clube na série atual (os 20% maiores: título/acesso; até 60%: meio
  da tabela/2ª fase/sair dos grupos; o resto: não cair/boa campanha). Na Série D usa a reputação (como na escolha
  do primeiro clube).
- **Diretoria:** confiança começa em 60 (e em 60 a cada clube novo). Objetivo cumprido +15 (título +10), falhou −25.
  Abaixo de 30, demissão; entre 30 e o resto, aviso. O texto do aviso só diz "mais uma temporada ruim e você está fora" se outra (−25) derrubar abaixo de 30; senão, a diretoria segue confiando.
- **Reputação do técnico** (0–100, começa em 0): objetivo cumprido +4 +2×peso da série (A 4, B 3, C 2, D 1),
  título +5×peso, acesso +7, falhou −4, queda −6, demissão −4.
- **Propostas:** quem cumpre recebe até 3 de clubes maiores que o atual com reputação até a do técnico +22;
  demitido recebe até 3 de clubes até a reputação +12 (e precisa aceitar uma). Contrato de 1 temporada.
- **Acessos e quedas** aplicados entre as séries. **Decisão do dono:** 2026 segue a regra real (C rebaixa 2, D
  sobe 6), então de 2027 em diante a Série C tem 24 clubes e a D 92; para os tamanhos não mudarem mais, a partir de
  2027 cada série rebaixa o mesmo número que sobe da série de baixo (C rebaixa 6). Série D de 2027 em diante:
  16 grupos montados por região (`gruposRegionais`).
- **Save formato 4:** clubes de cada série (`divisoes`, ~250 B), histórico da carreira (~10 B por temporada) e
  confiança. Os placares zeram a cada temporada. 10 temporadas: ~0,3 KB.
- Testes: `tests/virada.test.ts` (10 temporadas seguidas com tamanhos estáveis, progressão e demissões).
- Testes: `npm test` (calendário de cada formato, determinismo, gols por jogo, clubes grandes acima dos pequenos,
  ida e volta e tamanho do save).

## Dados do Brasil

1. `NODE_USE_ENV_PROXY=1 node scripts/tp/wiki-serie.mjs D 2026` — participantes da Série D (Wikipédia) →
   `data-src/br/clubes-d.csv`. Rodar de novo não apaga o que o dono editou.
2. `NODE_USE_ENV_PROXY=1 node scripts/tp/wiki-cores.mjs d` — cores do uniforme (caixa do clube na Wikipédia).
3. **O dono revisa a planilha** (nome, sigla, reputação, cores, escudo). Ver `data-src/br/LEIA-ME.md`.
4. `node scripts/tp/build-pack.mjs` — valida e gera o pacote.

Sem elencos ainda: força, folha salarial e objetivo do clube saem da reputação e do estádio (`lib/tp/clube.ts`).

## Próximos passos (fases da spec, seção 13)

- Fase 0, pendente: Web Worker, `PromoSlot` com os espaços de divulgação (hoje há cartões fixos), autosave em rodízio.
- Feito desde a spec: Séries A a D, estaduais e copas; físico; mercado; carreira do técnico; finanças; base; tática estendida; estrutura; tutorial.
- Ideias em aberto: jogo rápido do seu time sem abrir a partida, seleção brasileira, vários saves e dificuldade.

## Condição, lesões, suspensões, moral e treino (Fase 3)

Só o seu clube (os outros jogam inteiros). Fica em `save.fisico` (bloco 12 do arquivo, formato 10), regras em `lib/tp/fisico.ts`:

- **Condição** 0–100: cada minuto em campo tira 0,33 (jogo inteiro ≈ −30); recupera por dia conforme o treino
  (leve +8, normal +6, forte +4). Entra no motor como a energia com que o jogador começa a partida.
- **Lesão:** vem do motor ao vivo; o jogador fica 4–31 dias fora (determinístico pela semente do jogo).
- **Cartões:** 3 amarelos na mesma competição ou um vermelho = suspenso no próximo jogo dela (o amarelo que vira
  vermelho no 2º não acumula). A suspensão é cumprida no jogo seguinte da competição.
- **Moral do time:** vitória +8, empate +1, derrota −8 (20–100). Moral e treino mudam a força do time (`forma`, ±4%).
- Lesionado/suspenso fica fora do elenco da partida; a escalação salva é completada automaticamente.
- Virada de temporada: todos inteiros, cartões zerados, moral 60 (o treino escolhido continua).

## Caixa de entrada e notícias (Fase 6)

`lib/tp/caixa.ts`, tudo derivado do save e da temporada montada (nada novo no save). "Lida até" fica no aparelho
(`localStorage`, `tp:caixa-lida:<uid>`).

- **Mensagens:** objetivo da diretoria, aviso de confiança baixa, janelas abrindo/fechando, propostas pelos seus
  jogadores, departamento médico e suspensos, classificação/eliminação/título nas competições e a mensagem semanal
  do Prancheta Online (espaço `inbox`, uma por semana, a partir da 2ª).
- **Notícias:** goleadas (6+ gols, ou 5 em cima de clube médio/grande), zebras no mata-mata (25+ de reputação de
  diferença), líder das séries a cada 5 rodadas e campeões; nota do online a cada 10 notícias (espaço `news`).
- Telas: envelope com contador no topo, atalho na sede, painel "Notícias" e aba Caixa (Mensagens | Notícias).

## Mercado completo (Fase 4)

- **Contratos:** todo jogador tem `contratoAte` (último ano). Do pacote: 1–4 anos depois de 2026 (fixo por jogador).
  Contratação escolhe 1–4 anos; renovação (`ACAO.renovar`, Elenco → Gerenciar, só no último ano) dá mais anos e um
  novo salário (o jogador pede; dá para tentar 10% a menos uma vez). No seu clube, quem não renova sai livre na virada;
  nos outros, ~80% renovam (até 31 anos) e o resto vai para o mercado.
- **IA de transferências** (`janelaDaIA` em `elencos.ts`): em janeiro (a partir de 2027) e julho, clubes das séries
  tapam a posição mais fraca com um jogador melhor de clube menor ou livre. Determinístico pela semente; o seu clube
  fica de fora. As maiores viram notícia.
- **Olheiros:** "Mandar o olheiro" na negociação (até 3 ao mesmo tempo); em 7 dias o relatório chega na caixa e o
  potencial passa a aparecer. Sem relatório, o potencial de quem não é do seu clube fica "?".
- **Promessa de titular:** opcional ao contratar (salário 15% menor). Se ele for titular em menos da metade dos 6
  jogos seguintes, a promessa quebra: moral do time −10 e mensagem na caixa.
- Save formato 11: contratação com `anos`/`promessa`, `renovar` (salário, anos), `observar` (dia); no físico,
  partidas do time, titularidades e promessas.

## Carreira do técnico (Fase 5)

Tudo em `lib/tp/emprego.ts` (puro, derivado do save + semente); telas em `components/tp/Emprego.tsx`.

- **Licenças:** Básica → A (90 dias, reputação 20) → Pro (150 dias, reputação 40). Clube com reputação ≥ 40 exige A;
  ≥ 60 (Série A), Pro. Durante o curso o time rende 2% menos na partida ao vivo. Aba Carreira → Emprego.
- **Contrato do técnico:** último ano e salário mensal (pelo tamanho do clube e pela reputação). Primeiro contrato:
  2 temporadas. Na virada, contrato vencendo: a diretoria que não demitiu oferece renovar; contrato em vigor: segue.
  Trocar de clube com contrato em vigor custa reputação (multa): 1 na virada, 2 no meio da temporada.
- **Confiança ao vivo:** pontos por jogo na competição principal desde que chegou × o que o objetivo pede
  (1,05 / 1,40 / 1,75), somado à confiança do save. Aparece em Carreira e gera aviso na caixa (< 35).
- **Pontos de controle:** de 1º/mar a 15/nov, a cada 21 dias (45 dias de carência para quem acabou de chegar).
  Em cada um: confiança < 15 com 8+ jogos = **demissão** (3 propostas de clubes do mesmo porte ou menores; a sede trava
  até assinar, contrato de 1 temporada, reputação −5). Senão, técnico 0,25 ponto/jogo acima do alvo tem 20% de chance
  de **sondagem** de um clube maior (licença permitindo; no máximo 2 por temporada). A proposta formal chega 4 dias
  depois e vale 14 dias: aceitar, recusar ou negociar (teto pela semente + atributo Negociação; prazo diferente pesa;
  2 contrapropostas e o clube desiste).
- **Troca no meio da temporada** (`trocarDeClube`): fecha o cargo, guarda uma passagem parcial no histórico
  (marco 32 = saiu; 16|32 = demitido no meio), zera físico e escalação, confiança 60 (50 se demitido). Contratações
  feitas no clube antigo ganham `clube` na decisão (ficam lá); a verba do novo clube só conta decisões a partir de
  `carreira.desde`.
- Save formato 12: bloco `carreira` (licença, curso, contrato, respostas às propostas, `desde`) e `clube` nas
  contratações. Save antigo sem o bloco: licença = a exigida pelo clube atual, contrato vence no fim da temporada.

## Finanças do clube

Tudo em `lib/tp/financas.ts` (livro-caixa puro, derivado do jogo); tela em `components/tp/Financas.tsx` (aba Finanças:
botão da moeda no topo ou "Caixa do clube" na sede).

- **Save:** só o saldo no começo do livro (`caixa`, bloco 14, com sinal) e o dia de cada decisão (formato 13).
  O livro começa em 1º/jan ou no dia em que o técnico assumiu. Save antigo: saldo pela semente; decisão sem dia conta
  do começo do livro.
- **Receitas:** bilheteria em cada jogo em casa (estádio × ocupação pela reputação, pelas vitórias recentes e por ser
  mata-mata × ingresso da competição); TV pela série; patrocínio e sócios pelo tamanho do clube (`potencial(rep)`,
  a folha que um clube daquela reputação costuma bancar); premiações (cada fase vencida no mata-mata, títulos,
  colocação na série, acesso); vendas.
- **Despesas:** salários do elenco (folha do dia: começo da temporada + contratações, vendas, dispensas, renovações e
  promoções até ali), salário do técnico, CT e funcionários, compras.
- Mensalidades e salários caem no último dia de cada mês. Calibragem: um clube típico de cada série fecha o ano perto
  do zero; quem vai bem lucra; clube pequeno com folha alta fica no vermelho.
- **Saldo inicial:** 0,5 a 3,5 meses de `potencial`; 12% dos clubes começam devendo (até −1 mês).
- **Verba da temporada:** metade do saldo inicial + 6% das receitas fixas do ano. A verba livre nunca passa do saldo.
  **No vermelho:** verba zero e a folha não passa da do começo da temporada (dá para repor quem saiu). Caixa avisa ao
  entrar no vermelho e ao sair dele.
- **Virada:** quem fica leva o saldo de 31/dez; clube novo (virada ou troca no meio da temporada) começa com o caixa dele.

## Base e jovens

`lib/tp/base.ts` + `jogadoresNoAno` (elencos.ts). Save formato 14: bloco `base` (15) e `ent` no físico.

- **Jogos:** o físico conta titularidades (`tit`) e entradas do banco (`ent`) do seu elenco. Na virada,
  `fecharAnoDaBase` guarda por temporada: investimento, treino, partidas do time e jogos de cada jogador.
  O treino que pesa é a **média do ano** (`media`, em décimos 0–20): `recuperar` soma `tdias`/`tsoma` (dias × treino)
  no físico, então trocar para forte só na véspera da virada quase não muda nada (FORMATO 19; save antigo usa `treino`).
- **Evolução pelos jogos** (`empurraoPorJogos`, só no seu clube): até 23 anos, (fatia dos jogos − 0,3) × 2,5 e treino
  ±0,6; 24–29, metade disso; veterano: treino forte desgasta (−0,3), jogar mantém (+0,2). Para cima, nunca passa
  do potencial. Sem registro (carreira antiga): evolução de antes.
- **Investimento na base** (Elenco → Categorias de base): Baixo (3 jovens, −1/−4, sem custo), Médio (4, padrão,
  2% do `potencial` por mês), Alto (5, +2 de nota e +8 de potencial, 5%/mês). Vale para a turma do ano seguinte;
  o custo entra no livro-caixa ("Categorias de base").
- **Aposentadoria:** a partir dos 34 (12% → 95% aos 40; certa aos 41; mais cedo com nota baixa, mais tarde se
  craque), nunca na base. Sai do mundo; a liga guarda as do ano (`aposentadorias`). Caixa: quem do seu clube parou
  e a peneira do ano (destaque da turma); notícias: aposentadorias de nomes conhecidos.

## Tática estendida

`lib/tp/tatica.ts` + `lib/tp/relatorio.ts` + motor (`lib/tp/sim/engine.ts`, `partida.ts`). Save formato 15: bloco `escalacao` ganha passe, linha, jogo (amplitude), capitão e batedores (0 = automático); bloco novo `taticas` (16) com as táticas A/B/C e qual está ativa. Saves antigos seguem valendo (tudo ausente = normal/automático).

- **Instruções de equipe**: postura, marcação, passe, linha defensiva, jogo (meio/pontas) e ritmo. Atalhos prontos em `INSTRUCOES` (pressão alta, contra-ataque, jogo pelos lados, posse de bola, padrão); `instrucaoAtual` diz qual bate.
- **Partida ao vivo** usa todas as instruções (`lineupDe`); no jogo dá para trocar postura, marcação, passe, linha, jogo e ritmo, e puxar as instruções da tática A/B/C (formação e jogadores seguem os de agora).
- **Jogos simulados** do seu clube: `efeitoTatico` multiplica ataque/exposição por passe, linha e jogo também (tudo normal = 1, sem mudar placares antigos).
- **Capitão e batedores** (pênalti, falta, escanteio): escolhido vale se está no XI; senão automático (`lideres` na tela, `pickLeaders`/`pickSetPieces` no motor, mesmas cartas). `escalacaoValida` descarta escolha de quem saiu do elenco.
- **Motor**: batedor de falta definido → falta do rival na entrada da área (5%) vira cobrança direta; batedor de escanteio com bom passe aumenta a chance de cabeçada (×0,75–1,3); capitão em campo = 10% menos amarelo. Bola parada soma ~0,05–0,1 gol por jogo (teste em `tatica2.test.ts`). Sem batedor definido o motor segue como o do online.
- **Relatório do adversário** (`relatorioAdversario`): formação provável (a mesma `melhorFormacao` que a IA usa no jogo), setores lado a lado com a sua escalação, últimos 5 jogos, posição na tabela, 3 mais perigosos (melhor atributo de ataque da carta) e até 3 dicas do auxiliar. Aparece no fim da tela de escalação (`/escalacao#adversario`, atalho no card do próximo jogo da sede).
- Trocar de clube zera escalação e táticas salvas.

## CT e melhorias

`lib/tp/estrutura.ts` + aba "Estrutura" da sede (`components/tp/Estrutura.tsx`; card "Estrutura do clube" na coluna da direita e botão "CT e estádio" nas Finanças). Save formato 16: bloco `obras` (17), lista de `{ clube, setor, nivel, inicio, fim, custo }` de todos os clubes que o técnico dirigiu.

- **Setores**: centro de treinamento, departamento médico e estádio, níveis 1 a 5. Nível de partida (`nivelInicial`): CT e médico pela reputação (±1 pela semente), estádio pela capacidade. Nível no dia = inicial + obras prontas até ali.
- **Obra** (`comecarObra`, `iniciarObra` em carreira.ts): uma por setor de cada vez, paga à vista no dia (lançamento "Obras" no livro-caixa), pronta depois de 75 (CT), 45 (médico) ou 150 dias (estádio). Custo = potencial do clube × fator do setor × nível de destino; não dá para começar sem o dinheiro em caixa. Cada nível construído soma manutenção mensal (dentro de "CT e funcionários").
- **Efeitos**: CT muda a recuperação física diária (`recuperar(f, dia, extra)`; nível 3 = a de sempre, ±0,5/dia por nível) — use `fisicoEm(save, clubes, dia)` para o seu clube; médico multiplica os dias de lesão (`aposPartida({ medico })`, nível 3 = 1); estádio construído = +15% de lugares e +1,5 ponto de ocupação por nível na bilheteria; CT construído = +0,3 na evolução anual dos jovens (até 23) do seu clube.
- O que se recalcula do passado (evolução em `jogadoresNoAno`, bilheteria do livro-caixa) só usa **níveis construídos**: saves sem obras dão os mesmos números de antes. Recuperação e lesão usam o nível absoluto, mas só mexem dali para a frente.
- Caixa de entrada: "Obras começaram" e "Obra pronta" (link abre a aba Estrutura). Obras ficam no clube: trocando de emprego, o novo clube tem a estrutura dele.

## Tutorial e glossário

`lib/tp/tutorial.ts` (passos) + `components/tp/Tutorial.tsx` (sobreposição) + `components/tp/Glossario.tsx` (botão "?").

- 14 passos em 3 páginas: sede (próximo jogo, diretoria, atalhos, caixa, ir à escalação), escalação (campinho, escalar os melhores, instruções, relatório do adversário, salvar e voltar), sede (jogar) e partida (antes do apito, despedida). Cada passo aponta para um elemento com `data-tut="..."`; sem o elemento (ex.: ainda carregando), tenta por ~3 s e cai no balão no meio da tela.
- Sobreposição: escurece a tela com um "buraco" no alvo (box-shadow), balão com a mascote embaixo do alvo, em cima, ou preso no pé da tela quando o alvo é alto. Botões: Próximo (ou o de ir para a próxima página) e Pular tutorial. A sede só mostra o tutorial na aba Início, sem modal aberto; a partida, só antes do apito.
- Progresso no aparelho: `localStorage["tp-tutorial:<uid>"]` = índice do passo ou "fim" (lido com `useSyncExternalStore`). Sem registro, começa sozinho só em carreira nova (`carreiraNova`: sem histórico, sem partida jogada, primeiro emprego). "Rever o tutorial" (aba Carreira) volta ao passo 0.
- Glossário: geral, potencial, condição, moral, encaixe, confiança, reputação, lesão/suspensão e folha. Botão "?" no Elenco, na força do time da escalação e no card Ajuda da aba Carreira.

## Estatísticas e artilharia

`lib/tp/estatisticas.ts`. Os jogos ao vivo do seu time são guardados; o resto é derivado.

- **Save (formato 17):** `estat` guarda a temporada atual:
  - `vivos`: os jogos de cada campeonato que foram jogados ao vivo;
  - `gols`: gols e assistências por jogador nesses jogos, dos dois times;
  - `meus`: jogos, gols, assistências e soma das notas de cada jogador do seu clube.

  `estatAnos` guarda as temporadas fechadas: quem jogou por você e a maior goleada do ano. A virada fecha o ano com `fecharAnoEstat`. No codec são os blocos 18 e 19.
- **Partida ao vivo:** ao terminar, `somarPartida` lê os eventos de gol (o autor e quem deu o passe) e as notas do `MatchResult`. Se a mesma partida for somada de novo, o jogo não conta duas vezes.
- **Artilharia:** `artilharia(save, liga, estado)` sorteia os autores dos gols dos jogos que não foram ao vivo. O sorteio é sempre o mesmo para o mesmo save (hash de semente, temporada, competição, jogo e lado) e pesa a posição e o geral do jogador; titulares pesam mais. Os gols de jogos ao vivo entram como guardados. A soma bate com os placares. Depois de uma janela de transferências da IA, os nomes podem mudar um pouco.
- **Recordes** (`recordes`), do clube sob o seu comando:
  - artilheiro de uma temporada;
  - maior artilheiro com você;
  - mais jogos;
  - garçom;
  - melhor nota numa temporada (com pelo menos 10 jogos);
  - maior goleada.
- **Telas:**
  - **Campeonatos:** aba "Artilharia" com os 20 primeiros. Quem está empatado divide a posição.
  - **Elenco:** o número de gols aparece embaixo de cada nome. A tabela "Estatísticas da temporada" mostra J, G, A e a nota média. Clicar no nome abre a página do jogador (`components/tp/JogadorModal.tsx`), com a temporada atual, os gols por campeonato e o histórico das temporadas com você.
  - **Carreira:** card "Recordes com você".
- Teste: `tests/estatisticas.test.ts`.

## Mercado do meio do ano: empréstimos, exterior e venda forçada

- **Empréstimos** (`lib/tp/emprestimos.ts`) só com a janela aberta, valem até dezembro, e o jogador volta na virada:
  - **Pegar emprestado** (Mercado → jogador → "Ou: pegar emprestado até dezembro"):
    - O dono só libera quem não está entre os 11 melhores dele, ou jovens de até 21 anos.
    - O jogador recusa se o clube dele tiver mais de 45 de reputação acima do seu.
    - Você paga uma taxa (8% do valor) e o salário inteiro.
    - Dá para ter no máximo 4 emprestados ao mesmo tempo.
    - Emprestado não entra nas propostas de venda e não dá para renovar nem dispensar.
  - **Ceder** (Elenco → Gerenciar → "Emprestar"):
    - O jogador vai para um clube das séries onde seria titular: nível do time entre o geral dele −8 e +1, com reputação até 5 acima da sua.
    - O clube é sorteado pela semente.
    - O salário sai da sua folha.
    - Na virada ele volta mais rodado: +1,25 de evolução até 23 anos, +0,5 até 29.
    - O elenco não pode ficar com menos de 18.
    - Se o contrato dele acabar no fim do ano, ele volta e sai livre.
- **Exterior** (`lib/tp/exterior.ts`): 18 clubes de fora, em faixas de nível mínimo do jogador (Portugal, Europa, Arábia, Japão etc.).
  - Em julho, no máximo uma proposta de fora por semana. Os alvos são os 3 melhores do elenco ou jovens de até 22 anos que ainda têm pelo menos 10 de potencial para crescer.
  - A oferta paga de 1,5 a 2,2 vezes o valor. Pedir +20% faz o clube desistir, porque ele aceita no máximo +10%.
  - Recusar baixa a moral do time em 6. Vendido para fora, o jogador sai do mundo (`EXTERIOR`).
- **Venda forçada:**
  - Em 1º de julho, se o caixa estiver negativo, a diretoria avisa na caixa de entrada.
  - Se o "Avançar" passar de 31 de julho com o caixa ainda no vermelho, a diretoria vende quem vale mais: no máximo 2 jogadores, por 80% do valor, para clubes das séries, até cobrir o buraco. Isso vira a decisão `vendaForcada` e uma mensagem.
- Na derivação (`elencos.ts`):
  - Os empréstimos são aplicados com as decisões do ano e desfeitos no começo do ano seguinte.
  - Emprestados ficam fora da janela da IA e dos cortes de elenco dos outros clubes.
- Save formato 18:
  - Decisões novas: `vendaForcada` (9), `pegarEmprestado` (10) e `ceder` (11).
  - Campo novo `para`, o seu clube, guardado para o caso de você trocar de emprego no meio do ano.
- Teste: `tests/emprestimos.test.ts`.

## Tela inicial (landing) e logos dos campeonatos

- A landing (`app/page.tsx`, `components/landing/`) fala só do futebol brasileiro do jogo: 257 clubes de 27 estados, 34 campeonatos e cerca de 9 mil jogadores.
- **Hero:** título "Da Série D à Libertadores", roda com os gigantes do Brasil e logos das séries e das copas.
- **Faixa** com os logos de todos os campeonatos rolando.
- **Seção "Campeonatos"** (`Campeonatos.tsx`): Brasileirão, copas e os 27 estaduais. Cada logo aparece num "adesivo" cartoon: contorno grosso, sombra dura, leve giro e a sigla do estado.
- **Clubes por série:** lidos do pacote atual no build (a página continua estática). Mostra os primeiros 24 de cada série e um botão "Ver todos". Clube sem escudo oficial usa o escudo gerado pelas cores (`EscudoClube`).
- **Logos:** `data-src/competicoes/<id>.svg|png|jpg`, baixados da Wikipédia e do Wikimedia Commons, viram `public/competicoes/<id>.webp` (256 px) com `node scripts/build-competicoes.mjs`.
  - Lista e nomes em `lib/competicoes.ts`. `escuro` indica logo de texto branco, mostrado em cartão escuro.
  - Mato-Grossense e Rondoniense não têm logo público: usam um emblema desenhado para o jogo (SVG em `data-src`).
  - Os direitos dos logos estão na página de créditos e no rodapé.

## Lançamento (Fase 7, parte do Temporadas)

- **PWA:** `app/manifest.ts` (instalável, ícones em `public/icons/`) e `public/sw.js`. Na instalação o service worker
  guarda o código (`public/tp/precache.json`, gerado por `scripts/sw-precache.mjs` depois do `next build`), as telas
  e o pacote de dados. Telas: rede primeiro, cópia sem internet; estáticos: cache primeiro. Cache por versão do build.
  `carregar`/`sincronizar` não esperam a nuvem sem internet (e desistem depois de 6 s/10 s com a rede travada).
- **Divulgação:** `components/tp/promo/PromoSlot.tsx` + `public/tp/promo.json` (peças, espaços, peso, validade).
  Frequências contadas no aparelho: `match-pre` e `match-half` 1/3 jogos, `match-end` 1/2 (peça conforme o resultado),
  `loading` 1/3, `milestone` no máximo 1 por dia; o resto sempre. Espaços: home-hero, home-side, match-pre/half/end,
  season-end, milestone, loading, market, career (inbox e news ficam na caixa de entrada; nav-online no menu).
- **Créditos:** `/creditos` (fontes dos dados e licenças), linkado no rodapé da landing e na aba Carreira.
- **Pendente no Prancheta Online** (outro repositório, aguardando o dono): coluna `clubs.ref` para medir de qual
  espaço veio cada clube novo e o resumo do Temporadas no `/admin`. Os links já levam `?ref=tp&slot=<espaço>`.

### Logos dos campeonatos dentro do jogo

`components/tp/LogoCompeticao.tsx` mostra o logo (`logoCompeticao(id)` de `lib/competicoes.ts`) num selinho cartoon:
contorno escuro, fundo branco (ou `--night-2` para os logos de letra branca, `escuro`). Campeonato sem logo conhecido
cai no troféu. Aparece em: barra de status (campeonato principal), painel "Próximo jogo", aba Campeonatos (cartões,
lista de estaduais e cabeçalho do campeonato aberto), início da partida, relatório do adversário, histórico da
carreira, "Campeões de ..." na virada, "Por campeonato" na página do jogador e escolha do primeiro clube (Série D).

## Testes de jogo real: continuidade, retorno das ações e janela

Rodada de testes jogando como usuário (robô no navegador em 390 e 1440 px + simulação de 4 temporadas semana a semana).
O que mudou:

- **Tela velha regravando o save (grave).** Com `cacheComponents`, o Next 16 esconde a página ao navegar (React
  `<Activity>`) em vez de desmontar. A sede voltava da partida com o save de antes do jogo, e um clique em "Avançar
  1 semana" gravava esse save velho por cima: o resultado sumia e o jogo voltava a ficar pendente. Duas travas:
  - `components/system/Recarregar.tsx` envolve as telas da carreira (sede, mercado, escalação, partida, escolha do
    clube): quando a tela é escondida, o conteúdo ganha chave nova e, ao voltar, monta do zero lendo o save do aparelho;
  - `salvar()` (`lib/tp/carreira.ts`) recusa gravar um save mais atrasado que o do aparelho (temporada, dia, decisões,
    placares) e recarrega a página (`SaveDesatualizado`).
- **Janela de transferências.** `Confirmacao` (`components/tp/Feedback.tsx`) avisa antes de "Jogar", "Avançar 1
  semana" ou "Ir para o fim da temporada" quando isso passa do fim da janela (31/03 ou 31/07), com atalho para o
  mercado e o número de propostas pendentes. Eliminado no meio do ano, a sede também oferece "Avançar 1 semana"
  enquanto a janela está aberta. O botão de semana some quando o próximo jogo é amanhã (não andava).
- **Retorno de toda ação.** `AvisoFlutuante` (fixo acima da barra do celular, some em 7 s) na sede, mercado e
  escalação: treino, investimento na base, promover/dispensar/pôr à venda, renovar (inclusive "pedir 10% a menos"),
  curso, obra, avançar semana (com a data e se a janela fechou), venda forçada, nova temporada, propostas de emprego
  ("você pediu um contrato melhor..."), propostas recebidas ("você pediu 20% a mais...") e escalação salva. Na
  negociação, a resposta do clube mostra "Você ofereceu R$ X".
- **Proposta do exterior que desiste** depois do "Pedir +20%" não derruba mais a moral do time (só recusar derruba).
- **Idade de quem não tem data no pacote** (4.585 de 9.310 jogadores, quase todos de Série C/D e estaduais):
  `idadeEstimada()` (`lib/tp/temporada/evolucao.ts`) dá uma idade fixa por id, jovem quando ainda tem muito a crescer.
  A mesma idade vale para evolução, aposentadoria, valor de mercado e tela (antes: "— anos" na tela e 26 anos para sempre
  no valor de mercado).
- **Textos.** "na Série D", "da Copa do Brasil", "no Paulistão" (`na`/`da`/`naFase` em `lib/competicoes.ts`);
  "nas quartas de final". Cabeçalho da sede mostra a situação real ("Eliminado na 3ª fase", "Estreia 07 de fev") em vez
  da posição no grupo.
