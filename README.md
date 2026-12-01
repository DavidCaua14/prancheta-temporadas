# Prancheta Temporadas

Modo carreira de técnico do Prancheta, com clubes reais e escudos oficiais. Mesma identidade visual do
Prancheta Online (cartoon anos 90: Bungee + Baloo 2, contorno grosso, sombra sólida).

Especificação completa: `docs/PRANCHETA_TEMPORADAS.md`. Decisões que mudam a spec: `docs/ARQUITETURA.md`.

## Rodar

```bash
cp .env.example .env.local   # preencha URL e chave publicável do Supabase
npm install
npm run dev
```

## Estrutura

- `docs/PRANCHETA_TEMPORADAS.md` — a especificação; `docs/ARQUITETURA.md` — decisões do dono e mapa do código
- `supabase/migrations/` — banco: só `tp_saves` + bucket `tp-saves` (spec, seção 6)

- `app/page.tsx` — tela inicial (mesma estrutura da do online: cabeçalho, destaque, faixa de números, seções, dúvidas, chamada final, rodapé)
- `app/entrar/` — login e cadastro com Google (Supabase Auth, igual ao online). Configuração: `docs/LOGIN.md`
- `app/auth/callback/` — volta do Google: troca o código pela sessão e segue para o técnico ou a carreira
- `app/tecnico/novo/` — criação do técnico (quem é, perfil, visual), com rascunho no aparelho
- `app/carreira/nova/` — escolha do primeiro clube (Série D); `app/carreira/` — resumo da carreira e estado do save
- `components/tecnico/AvatarSvg.tsx` — boneco cartoon do técnico, todo em vetor
- `lib/tp/` — lógica do jogo: técnico, clube, carreira, sementes, save (binário + IndexedDB + nuvem) e pacote de dados
- `data-src/br/`, `scripts/tp/`, `public/tp/data/` — dados reais do Brasil: planilhas revisáveis, scripts e pacote gerado
- `lib/supabase/` — cliente do Supabase no navegador e destino após o login
- `app/carreira/` — início da carreira (próxima etapa)
- `components/landing/` — seções da tela inicial; `LeagueExplorer` é a vitrine de clubes por liga
- `components/Crest.tsx` — escudo oficial (com plaquinha clara) e `CrestArt`, que encaixa escudos reais nos escudos em branco das artes
- `lib/clubs.ts` — ligas, clubes exibidos, posições dos escudos nas artes e o link do online
- `public/art/` — artes de divulgação e identidade; `public/crests/` — escudos otimizados (WebP 128 e 64 px)

## Atualização obrigatória (igual ao online)

Cada deploy gera uma versão nova (`next.config.ts` → `NEXT_PUBLIC_APP_VERSION`). O jogo consulta `/api/version`
a cada minuto e quando a aba volta a ficar visível; se mudou, `components/system/UpdateWatcher.tsx` mostra o aviso
"Apito! Tem atualização" e o botão "Atualizar agora" recarrega. **A cada deploy, atualize as novidades em
`lib/version.ts`** (as 4 primeiras aparecem no aviso).

## Escudos

Originais em `data-src/crests/` (SVG/WebP). Para gerar os arquivos do site:

```bash
node scripts/build-crests.mjs
```

Os nomes e escudos pertencem aos respectivos clubes.

## Variáveis

- `NEXT_PUBLIC_ONLINE_URL` — endereço do Prancheta Online (botões "Jogar online"). Padrão: `https://prancheta-two.vercel.app`.
