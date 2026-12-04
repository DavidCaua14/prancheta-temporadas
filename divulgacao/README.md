# Divulgação — Prancheta Temporadas

Kit para X (Twitter) e TikTok. O público principal é quem jogava Brasfoot: o gancho é a nostalgia ("passar a
madrugada levando time pequeno pra cima"), mostrando que agora dá para jogar no celular, de graça e sem instalar.

Link: **prancheta-temporadas.vercel.app**

## O que tem

### Vídeos (`videos/`, 1080×1920, 30 fps, MP4)

Propagandas curtas: gancho no 1º segundo, uma ideia por cartela, telas do jogo inteiras (sem zoom forte) e com 2 a 2,6 s
cada para dar tempo de ver, e uma pergunta no fim que provoca a pessoa a testar.

| Arquivo | Duração | Ideia |
|---|---|---|
| `a1-voce-consegue.mp4` | 20 s | "Você pega um time da Série D… a diretoria quer resultado" → gol, +20%, ACESSO → "Até onde VOCÊ leva o seu?" |
| `a2-dois-finais.mp4` | 18,5 s | "No fim do ano só existem 2 finais: ACESSO 🏆 ou DEMISSÃO 📦" → tática, jogo, mercado, pênalti → "Qual vai ser o seu final?" |
| `a3-saudade.mp4` | 17,5 s | "Saudade do Brasfoot?" → "E se desse pra jogar no celular?" → clubes reais, estaduais, jogo ao vivo, propostas → "De graça. Sem instalar." |

**Trilha sonora original**, composta em MIDI por `fonte/musica.py` e tocada com o banco de timbres General MIDI
FluidR3 (licença MIT), o mesmo tipo de som dos jogos de PC dos anos 90. Pop-rock em Dó maior (~130 BPM): bateria com
pandeiro, baixo, piano elétrico nos contratempos e melodia de sintetizador dobrada com trompete. O andamento se ajusta
para o cartão final cair no início de um compasso, com virada, prato e acorde de metais. Metais de comemoração no gol
e no acesso, trombone triste de desenho na demissão (a banda para). Por cima, poucos efeitos de `fonte/trilha.py`:
"vush" nos cortes, torcida no gol e no acesso, caixa registradora no +20%. Nada foi baixado nem sampleado.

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

**a1-voce-consegue**
> Série D, sem grana, sem craque e a diretoria cobrando. Até onde você leva? 👀 Grátis, no navegador. Link na bio.
> #brasfoot #managerdefutebol #futebolbrasileiro #seried #jogodecelular #desafio

**a2-dois-finais**
> No fim do ano é acesso ou é rua. Qual seria o seu? 🏆📦
> #brasfoot #futebol #seried #managerdefutebol #jogodefutebol #futebolbrasileiro

**a3-saudade**
> Quem passou a madrugada no Brasfoot vai entender 🥲 agora dá pra jogar no celular. Grátis.
> #brasfoot #nostalgia #futebolbrasileiro #managerdefutebol #anos2000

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
- (a2-dois-finais) "No fim do ano só existem 2 finais. Acesso ou demissão. Qual seria o seu?"
- (x1-anuncio) "Da Série D à Libertadores. Manager de futebol brasileiro, grátis, no navegador. prancheta-temporadas.vercel.app"
- (c3-campeonatos) "Série A, B, C, D, 27 estaduais, Copa do Brasil, Libertadores e Sul-Americana. Qual estadual você jogaria primeiro?"

## Sugestão de calendário (2 semanas)

| Dia | X | TikTok |
|---|---|---|
| 1 | Fio de lançamento + fixar `x1-anuncio` | `a3-saudade` |
| 2 | — | `a1-voce-consegue` |
| 3 | `a1-voce-consegue` | foto `v3-lista` |
| 5 | `c3-campeonatos` ("qual estadual?") | `a2-dois-finais` |
| 7 | `a2-dois-finais` | foto `v1-pov` |
| 9 | print de um jogador contando a própria campanha (repostar) | repostar `a3` com outro som |
| 12 | enquete "qual clube da Série D você pegaria?" | foto `v2-tudo` |

Dicas:
- **TikTok:** postar entre 18h e 22h; fixar um comentário com o link; responder comentários com vídeo ("vou pegar o
  clube que você falou").
- **X:** buscar e responder posts de quem fala de Brasfoot ou de manager de futebol (sem spam: uma resposta curta com
  o vídeo `a3` costuma funcionar melhor que o link puro).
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
node anuncios.js
```

- `capturar.js`: fotos das telas (390×844, 3x) em `telas/`.
- `gravar.js`: grava as cenas em alta (quadros do navegador, 897×1380) em `brutos/`.
- `posts/*.html` + `estilo.css`: as artes; `posts.js` vira PNG.
- `anuncios.js` define as cenas de cada propaganda (cartelas, trechos do jogo, selos, som de cada corte);
  `anuncio.html` desenha cada quadro (animação determinística, 30 fps); `musica.py` compõe a trilha (Python 3 com
  numpy e mido, mais `fluidsynth` e o banco `/usr/share/sounds/sf2/FluidR3_GM.sf2`: `apt-get install fluidsynth
  fluid-soundfont-gm`, `pip install mido`) e usa os efeitos de `trilha.py`.
- `videos.js` + `quadro.html` + `fim.html`: versão antiga dos vídeos (tour longo), mantida caso queira um vídeo explicativo.
- `saves/`: carreiras de exemplo (Operário-MS, técnico "Zé Prancheta") usadas nas capturas.
- `brutos/` e `tmp/` não vão para o git (pesados e refeitos pelos scripts). Se a interface do jogo mudar, os trechos
  de cada cena em `videos.js` (`ini`/`fim`, em segundos) podem precisar de ajuste.
