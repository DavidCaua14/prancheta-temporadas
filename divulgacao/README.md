# Divulgação — Prancheta Temporadas

Kit para X (Twitter) e TikTok. O público principal é quem jogava Brasfoot: o gancho é a nostalgia ("passar a
madrugada levando time pequeno pra cima"), mostrando que agora dá para jogar no celular, de graça e sem instalar.

Link: **prancheta-temporadas.vercel.app**

## O que tem

### Vídeos (`videos/`, 1080×1920, 30 fps, MP4)

| Arquivo | Duração | Ideia |
|---|---|---|
| `v1-da-serie-d.mp4` | 45 s | Tour do jogo: cria o técnico → escolhe clube da Série D → jogo ao vivo → mercado → acesso |
| `v2-partida.mp4` | 42 s | História de uma partida: gol deles no 1º minuto, pressão, empate aos 39', pênalti aos 87' defendido |
| `v3-pediu-20.mp4` | 16 s | Meme "POV": pediu +20% pelo volante, eles toparam, e você foi às compras |

**Trilha sonora original**, sintetizada em `fonte/trilha.py` (chiptune / MIDI anos 90, cara de manager de PC e de
desenho animado). Nada foi baixado nem sampleado, então não há direitos de terceiros. Os efeitos batem com os cortes:
apito no começo, torcida no gol, rufar de tambor no pênalti, moedinha e caixa registradora no mercado, fanfarra no
cartão final.

- `v1`: tema principal em Dó maior, 140 BPM.
- `v2`: começa tenso em Lá menor e vira o tema principal no gol e na defesa do pênalti.
- `v3`: tema saltitante de desenho em Fá maior, com o apito de "subida" no +20%.

No TikTok dá para postar com a trilha original ou trocar por um som em alta na hora de postar.

### Imagens (`posts/`, PNG)

| Arquivo | Tamanho | Onde usar |
|---|---|---|
| `c1-capa` … `c7-cta` | 1080×1350 | Carrossel de 7 (X com 4 imagens por post, TikTok modo foto, Instagram) |
| `v1-pov`, `v2-tudo`, `v3-lista` | 1080×1920 | TikTok modo foto, stories, status |
| `x1-anuncio` | 1600×900 | Post fixado ou capa do X |

Carrossel: 1 capa ("Da Série D à Libertadores") · 2 começo na Série D · 3 campeonatos · 4 jogo ao vivo · 5 mercado ·
6 fim de temporada · 7 chamada com o link.

## Legendas prontas

### TikTok

**v1-da-serie-d**
> Saudade de passar a madrugada levando time pequeno pra Libertadores? 👀 Fiz um manager de futebol brasileiro que
> roda no navegador do celular. Grátis. Começa na Série D. Link na bio.
> #brasfoot #managerdefutebol #futebolbrasileiro #seried #jogodecelular #nostalgia #técnico

**v2-partida**
> Quartas da Série D, fora de casa, gol deles no 1º minuto… e um pênalti aos 87'. Quem jogava manager sabe que é
> nessa hora que o coração para 😮‍💨
> #brasfoot #futebol #seried #managerdefutebol #jogodefutebol #futebolbrasileiro

**v3-pediu-20**
> Todo técnico de Brasfoot já fez isso 😂 pede 20% a mais e reza.
> #brasfoot #mercadodabola #futebolbrasileiro #managerdefutebol #humorfutebol

**Fotos (v1-pov / v2-tudo / v3-lista)**
> Tudo que a gente fazia no PC de madrugada, agora no celular. Grátis e sem instalar. Qual clube você pegaria na Série D? 👇
> #brasfoot #futebolbrasileiro #managerdefutebol #nostalgia

### X (Twitter)

**Fio de lançamento** (imagens c1, c2, c4, c6 no primeiro post; c3, c5, c7 nas respostas):
> 1/ Quem cresceu jogando Brasfoot vai entender: fiz um manager de futebol brasileiro que roda no navegador.
> Clubes reais, 4 séries, 27 estaduais, Copa do Brasil. Começa na Série D. Grátis. 🧵
>
> 2/ Você cria seu técnico e recebe propostas de 5 clubes da Série D. Ninguém começa no Flamengo.
>
> 3/ Jogo ao vivo, lance a lance: muda a tática no intervalo, substitui, sofre no pênalti aos 87'.
>
> 4/ Mercado com pechincha: oferece menos, pede +20% pelo seu craque, manda olheiro, pega emprestado.
>
> 5/ Fim de temporada: subiu, festa. Caiu, rua. A diretoria cobra e clubes maiores te ligam.
>
> 6/ Joga aqui: prancheta-temporadas.vercel.app 👇 E me conta qual clube você pegou.

**Posts soltos**
- (v3-pediu-20) "Pediu 20% a mais pelo seu volante da Série D e o clube topou. Sensação inexplicável."
- (x1-anuncio) "Da Série D à Libertadores. Manager de futebol brasileiro, grátis, no navegador. prancheta-temporadas.vercel.app"
- (c3-campeonatos) "Série A, B, C, D, 27 estaduais, Copa do Brasil, Libertadores e Sul-Americana. Qual estadual você jogaria primeiro?"

## Sugestão de calendário (2 semanas)

| Dia | X | TikTok |
|---|---|---|
| 1 | Fio de lançamento + fixar `x1-anuncio` | `v1-da-serie-d` |
| 2 | — | `v3-pediu-20` |
| 3 | `v2-partida` | foto `v3-lista` |
| 5 | `c3-campeonatos` ("qual estadual?") | `v2-partida` |
| 7 | `v3-pediu-20` | foto `v1-pov` |
| 9 | print de um jogador contando a própria campanha (repostar) | repostar `v1` com outro som |
| 12 | enquete "qual clube da Série D você pegaria?" | foto `v2-tudo` |

Dicas:
- **TikTok:** postar entre 18h e 22h; fixar um comentário com o link; responder comentários com vídeo ("vou pegar o
  clube que você falou").
- **X:** buscar e responder posts de quem fala de Brasfoot ou de manager de futebol (sem spam: uma resposta curta com
  o vídeo `v3` costuma funcionar melhor que o link puro).
- Usar "Brasfoot" **só como referência** em texto e hashtag ("pra quem jogava Brasfoot"). Não usar logo, prints ou
  dizer que é oficial, continuação ou "o novo Brasfoot".

## Como refazer (`fonte/`)

Tudo é gerado a partir do jogo de verdade. Precisa do servidor rodando e de ffmpeg:

```bash
npm run build
```

```bash
npm start
```

Em outro terminal, dentro de `divulgacao/fonte`:

```bash
node capturar.js
```

```bash
node gravar.js
```

```bash
for c in criar partida mercado virada mundo; do (cd brutos/$c && ffmpeg -v error -y -f concat -i lista.txt -vf "fps=30,scale=900:1384:flags=lanczos" -c:v libx264 -pix_fmt yuv420p -crf 17 ../$c.mp4); done
```

```bash
node posts.js
```

```bash
node videos.js
```

- `capturar.js`: fotos das telas (390×844, 3x) em `telas/`.
- `gravar.js`: grava as cenas em alta (quadros do navegador, 897×1380) em `brutos/`.
- `posts/*.html` + `estilo.css`: as artes; `posts.js` vira PNG.
- `quadro.html` (moldura com legenda) e `fim.html` (cartão final); `videos.js` define as cenas, legendas e o tipo
  de cada cena (usado pela trilha); `trilha.py` (Python 3 + numpy) compõe o áudio sincronizado com os cortes.
- `saves/`: carreiras de exemplo (Operário-MS, técnico "Zé Prancheta") usadas nas capturas.
- `brutos/` e `tmp/` não vão para o git (pesados e refeitos pelos scripts). Se a interface do jogo mudar, os trechos
  de cada cena em `videos.js` (`ini`/`fim`, em segundos) podem precisar de ajuste.
