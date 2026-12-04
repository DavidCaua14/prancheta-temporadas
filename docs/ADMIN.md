# Painel do admin (`/admin`)

O único admin é **fixo**: `contatodavidcaua@gmail.com`, entrando com o Google. Não há tabela de admins nem botão para
promover outra conta. O e-mail está escrito em dois lugares e os dois precisam bater:

- `supabase/migrations/20261204000000_tp_admin.sql` (`tp_eh_admin`): **quem decide**. Exige que a conta logada tenha
  esse e-mail **e** uma identidade Google com o mesmo e-mail. Quem criar conta por e-mail e senha no mesmo endereço
  não vira admin.
- `lib/admin.ts` (`ADMIN_EMAIL`): só mostra o link e a tela. Mexer aqui sem mexer no banco não dá acesso a nada.

## Ativar (uma vez)

1. Supabase → projeto `aztfhpcjbilwqiiatfdt` → **SQL Editor** → New query.
2. Colar todo o conteúdo de `supabase/migrations/20261204000000_tp_admin.sql` e rodar (**Run**).
3. Entrar no jogo com o Google nessa conta e abrir `/admin` (ou aba **Carreira** → "Painel do admin", no rodapé).

Antes disso o painel abre, mas mostra "Não deu para ler os números" (as funções ainda não existem no banco).

## O que tem

| Aba | O que faz |
|---|---|
| Visão geral | Contas, contas com carreira, quem jogou (último save na nuvem) e quem entrou em 24 h / 7 / 30 dias, reputação média e máxima, títulos, temporada mais longe, tamanho dos saves, contas suspensas. Gráficos de 30 dias (contas novas e último save por dia) e rankings: série, clube e temporada em que os jogadores estão. |
| Jogadores | Busca por e-mail, nome ou clube; ordena por conta nova, último jogo, último login ou reputação. No detalhe: dados da conta e do save; **Ver o save** (abre o arquivo: técnico, atributos, data no jogo, clube, diretoria, caixa, temporadas); **Baixar .bin**; **Apagar save na nuvem**; **Suspender / Reativar**. |
| Aviso | Uma faixa no topo da sede de todos os jogadores (novidade em amarelo ou alerta em vermelho, até 280 letras). Publicar e tirar do ar. |

### Suspensão

- Tabela `tp_suspensos` (motivo e prazo: 1, 7, 30 dias ou sem prazo).
- O banco recusa o envio do save na nuvem de quem está suspenso (políticas restritivas em `tp_saves` e no bucket).
- A sede mostra "Conta suspensa", com o motivo e o prazo, e só deixa sair da conta.
- O admin não consegue suspender a própria conta.

### Apagar save na nuvem

Apaga o arquivo do bucket e a linha em `tp_saves`. A cópia no aparelho do jogador continua e volta para a nuvem
quando ele jogar de novo. Para impedir isso, suspenda a conta.

## Segurança

- Todas as funções `tp_admin_*` são `security definer` e começam com `tp_exigir_admin()`: qualquer outra conta
  recebe "acesso negado", mesmo chamando a API direto.
- Visitante sem login não executa nenhuma delas. Do aviso, só lê o texto.
- No storage, o admin só ganha **ler** e **apagar** no bucket `tp-saves` (não grava save de ninguém).
- Excluir a conta de vez (auth) continua sendo pelo painel do Supabase: Authentication → Users.
