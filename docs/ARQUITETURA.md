# Arquitetura — Prancheta Temporadas

Modo carreira de técnico, no navegador, inspirado nos managers clássicos (Brasfoot, Football Manager).
Diferenciais: **fácil para qualquer pessoa** e **clubes, jogadores e campeonatos reais**.

## Princípios

1. **O jogo roda no navegador.** Simulação, mercado, propostas, demissão, calendário: tudo no frontend.
   Para quem joga, parece offline: nada espera o servidor entre uma tela e outra.
2. **O banco guarda só o progresso.** Um save comprimido, em KB, por carreira. Nada de catálogo no banco.
3. **Caber no plano gratuito do Supabase** com milhares de jogadores (ver "Orçamento").
4. **Visual cartoon anos 90** (Bungee + Baloo 2, contorno grosso, sombra sólida). Toda tela nova segue
   `app/globals.css` e os componentes de `components/ui`.

## Camadas

```
┌──────────────────────── Navegador ────────────────────────┐
│  Telas (Next.js / React)                                  │
│  Motor do jogo (TypeScript puro, sem React)               │
│     simulação · calendário · mercado · IA dos clubes      │
│  Catálogo (JSON estático, cache no aparelho)              │
│  Save local (IndexedDB)  ── sincroniza ──┐                │
└──────────────────────────────────────────┼────────────────┘
                                           ▼
                     Supabase: Auth + tabelas `tecnicos` e `saves`
```

- **Hospedagem do app e do catálogo:** a mesma do site (Vercel). Arquivo estático, cache de CDN.
  O catálogo **não** passa pelo Supabase, então não gasta a cota de tráfego dele.
- **Motor:** pasta `lib/motor/`, sem dependência de React, testável sozinho. Recebe estado + catálogo,
  devolve estado novo.
- **PWA:** service worker guarda o app e o catálogo. Depois do primeiro login, dá para jogar sem
  internet; o save sobe quando a conexão volta.

## Catálogo (dados reais, estáticos)

Fica em `public/data/catalogo/<versao>/`, gerado a partir de `data-src/` por um script
(como já é feito com os escudos em `scripts/build-crests.mjs`).

```
public/data/catalogo/2026.1/
  indice.json            # países, ligas, competições, arquivos e hash de cada um
  ligas/br-a.json        # clubes + jogadores de uma divisão
  ligas/br-b.json
  ligas/eng-1.json
  ...
  competicoes.json       # regras de todos os campeonatos (formato abaixo)
```

- **Carrega por partes.** No começo, só `indice.json` + a liga do clube do técnico + as ligas das
  competições em que ele está. O resto baixa sob demanda e fica no cache.
- **Versão.** Cada save lembra a `versao_catalogo` em que começou. Catálogo novo (janela de
  transferências real, nova temporada) = pasta nova. Saves antigos continuam na versão deles
  ou são migrados por um script do próprio app.
- **Jogadores em colunas** para o arquivo ficar pequeno (gzip comprime melhor):

```json
{
  "liga": "br-a",
  "clubes": [{ "id": "flamengo", "nome": "Flamengo", "curto": "FLA", "cores": ["#c00", "#000"],
               "estadio": "Maracanã", "reputacao": 92, "caixa": 180000000 }],
  "jogadores": {
    "id":       [1001, 1002],
    "nome":     ["Nome Um", "Nome Dois"],
    "clube":    ["flamengo", "flamengo"],
    "pos":      ["GOL", "ZAG"],
    "nasc":     [1995, 2003],
    "forca":    [78, 71],
    "potencial":[80, 84],
    "salario":  [250000, 90000],
    "contrato": [2027, 2029]
  }
}
```

- **Fácil de jogar:** cada jogador tem poucos números visíveis (força, potencial, posição, idade,
  moral). Detalhes extras ficam escondidos ou derivados.

### Campeonatos como regras

Um motor genérico lê a regra. Assim Libertadores, Champions, FA Cup, Copa do Brasil e estaduais
usam o mesmo código.

```json
{
  "id": "libertadores",
  "nome": "Libertadores",
  "tipo": "continental",
  "participantes": [{ "vaga": "br-a", "posicoes": [1, 6] }, { "vaga": "copa-do-brasil", "campeao": true }],
  "fases": [
    { "tipo": "mata-mata", "nome": "Pré", "ida_volta": true },
    { "tipo": "grupos", "grupos": 8, "tamanho": 4, "turnos": 2, "classificam": 2 },
    { "tipo": "mata-mata", "nome": "Oitavas", "ida_volta": true },
    { "tipo": "mata-mata", "nome": "Final", "jogo_unico": true, "campo_neutro": true }
  ],
  "janela": { "inicio": "02-01", "fim": "11-30" },
  "premio": [1000000, 3000000, 23000000]
}
```

Tipos de fase: `pontos-corridos`, `grupos`, `mata-mata` (ida e volta ou jogo único, pênaltis).
Liga define acesso e rebaixamento com `sobem` / `descem`.

## Motor determinístico

- Sorteio com **semente** (PRNG simples, ex.: mulberry32). Semente da partida =
  semente do save + id da partida. Mesma entrada = mesmo resultado.
- Vantagens: dá para testar, reproduzir bug, e o save não precisa guardar lance a lance.
- Partidas de outros clubes são simuladas rápido (só placar). A do técnico tem narração/lances.

## Save

Fonte da verdade no aparelho: **IndexedDB**. A nuvem é cópia de segurança e permite jogar em
outro aparelho.

O save guarda **só o que mudou** em relação ao catálogo:

```ts
type Save = {
  v: 1;                       // versão do formato
  catalogo: "2026.1";
  semente: number;
  data: "2026-03-14";         // dia atual no jogo
  tecnico: { reputacao: number; historico: Passagem[] };
  clube: string;              // clube atual (vazio = desempregado)
  diretoria: { confianca: number; meta: string };
  caixa: number;
  mundo: {
    transferencias: [jogadorId: number, de: string, para: string, valor: number, dia: number][];
    jogadoresNovos: JogadorCompacto[];        // base, "regens"
    ajustes: Record<number, [forca: number, potencial: number, moral: number]>;
    aposentados: number[];
  };
  temporada: {
    competicoes: Record<string, EstadoCompeticao>; // fase, tabela, chaveamento
    resultados: string;                            // placares compactos "idPartida:2-1;..."
  };
  passadas: { ano: number; campeoes: Record<string, string>; minhaPosicao: string }[];
  caixaEntrada: Mensagem[];   // só as pendentes / últimas 30
};
```

- **Fechou a temporada → resume.** Resultados viram só campeões e posição do técnico.
- **Comprime no navegador** com `CompressionStream("gzip")`, envia em base64.
- **Meta de tamanho:** até ~30 KB comprimido. Teto no banco: 96 KB (check na tabela).

### Sincronização

- Salva local a cada ação importante (barato).
- Sobe para a nuvem: fim de rodada, fim de janela de transferências, ao sair da aba
  (`visibilitychange`) e no máximo 1 vez a cada poucos minutos. Nunca a cada clique.
- **Trava por revisão:** o navegador envia a revisão que conhece. Se outra aba/aparelho salvou
  antes, o banco recusa (`conflito_revisao`) e o jogo pergunta qual versão manter.

## Banco (Supabase)

Migração: `supabase/migrations/20261130000000_inicio.sql`.

| Tabela | Conteúdo |
|---|---|
| `tecnicos` | 1 por conta: `nome`, `nacionalidade`, `avatar` (jsonb pequeno, aparência do boneco) |
| `saves` | até 3 por conta (`slot` 1–3): `versao_formato`, `versao_catalogo`, `resumo` (≤1 KB, para a tela "Continuar"), `dados` (bytea gzip, ≤96 KB), `revisao` |

Funções (RPC):

- `salvar_save(p_slot, p_revisao, p_versao_formato, p_versao_catalogo, p_resumo, p_dados_base64)`
  → nova revisão. `p_revisao = 0` cria o slot.
- `carregar_save(p_slot)` → save com `dados` em base64.
- Lista de saves: `select slot, resumo, revisao, updated_at from saves` (sem baixar `dados`).

RLS ligado: cada usuário só lê e grava o que é dele. `anon` não acessa nada.

Login: Supabase Auth, só Google (igual ao online). Passo a passo em `docs/LOGIN.md`.

## Orçamento do plano gratuito

| Limite free | Uso estimado |
|---|---|
| Banco 500 MB | ~30 KB × save → ~15 mil saves cheios (folga de índices incluída) |
| Tráfego de saída 5 GB/mês | só **baixar** save conta: ~30 KB por sessão → ~150 mil sessões/mês. Subir save é tráfego de entrada. |
| 50 mil usuários ativos/mês | Auth |
| Catálogo | fora do Supabase (CDN do site) |

Atenção: projeto free **pausa após ~7 dias sem uso**. Reativa pelo painel.

## Fluxo de telas

```
/            tela inicial
/entrar      login / cadastro
   └─ tem técnico? ── não ─→ /tecnico/novo   (nome, nacionalidade, boneco)
                    └ sim ─→ /carreira        (slots: continuar ou nova)
/carreira/nova  escolher liga e um clube modesto para começar
/jogo           painel do técnico (elenco, tática, calendário, mercado, caixa de entrada)
```

## Direitos de imagem

Nomes e escudos de clubes já aparecem no site, com o aviso "pertencem aos respectivos clubes".
**Nomes de jogadores reais** envolvem direito de imagem (sindicatos/FIFPro, ligas). Decisão em
aberto: base com nomes reais, ou base genérica + importador de "patch" (como a comunidade do
Brasfoot faz). O formato do catálogo serve para os dois casos.

## Próximos passos

1. ~~Arquitetura~~ (este arquivo) e ~~banco~~ (migração aplicada).
2. ~~Login com Google em `/entrar`~~ (`docs/LOGIN.md`).
3. ~~`/tecnico/novo`~~: nome, nacionalidade e boneco (`components/tecnico/AvatarSvg.tsx`).
4. `/carreira/nova`: escolher o primeiro clube (modesto).
5. Catálogo piloto: uma divisão de acesso + estadual, com formato real.
6. Motor: partida → rodada → temporada.
