-- Prancheta Temporadas — banco mínimo.
-- O jogo roda no navegador. O banco guarda só: quem é o técnico e o save (comprimido).
-- Catálogo (clubes, jogadores, campeonatos) NÃO fica aqui: vem de arquivos estáticos.

-- ─── Técnico (um por conta) ────────────────────────────────────────────────
create table public.tecnicos (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  nome          text not null check (char_length(btrim(nome)) between 2 and 24),
  nacionalidade text not null default 'BR' check (nacionalidade ~ '^[A-Z]{2}$'),
  -- aparência do boneco cartoon (cabelo, pele, roupa...). Pequeno de propósito.
  avatar        jsonb not null default '{}'::jsonb check (pg_column_size(avatar) <= 512),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ─── Saves (até 3 por conta) ───────────────────────────────────────────────
-- dados = JSON do progresso comprimido com gzip no navegador (CompressionStream).
-- resumo = poucos campos para a tela "Continuar" sem baixar o save inteiro.
-- revisao = trava otimista: duas abas não sobrescrevem uma à outra.
create table public.saves (
  user_id         uuid not null references auth.users (id) on delete cascade,
  slot            smallint not null check (slot between 1 and 3),
  versao_formato  smallint not null check (versao_formato > 0),
  versao_catalogo text not null check (char_length(versao_catalogo) <= 16),
  resumo          jsonb not null default '{}'::jsonb check (pg_column_size(resumo) <= 1024),
  dados           bytea not null check (octet_length(dados) <= 98304), -- 96 KB
  revisao         integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (user_id, slot)
);

-- ─── RLS: cada um só enxerga o que é seu ───────────────────────────────────
alter table public.tecnicos enable row level security;
alter table public.saves    enable row level security;

create policy "tecnico: ler o meu"     on public.tecnicos for select to authenticated using ((select auth.uid()) = user_id);
create policy "tecnico: criar o meu"   on public.tecnicos for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "tecnico: editar o meu"  on public.tecnicos for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "save: ler os meus"      on public.saves for select to authenticated using ((select auth.uid()) = user_id);
create policy "save: criar os meus"    on public.saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "save: editar os meus"   on public.saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "save: apagar os meus"   on public.saves for delete to authenticated using ((select auth.uid()) = user_id);
-- O app grava pela função salvar_save (abaixo), que confere a revisão.

revoke all on public.tecnicos from anon;
revoke all on public.saves    from anon;
grant select, insert, update on public.tecnicos to authenticated;
grant select, insert, update, delete on public.saves to authenticated;

-- updated_at automático no técnico
create function public.tocar_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger tecnicos_updated_at before update on public.tecnicos
  for each row execute function public.tocar_updated_at();

-- ─── salvar_save: grava se a revisão bater ─────────────────────────────────
-- p_revisao = revisão que o navegador tem (0 = slot novo).
-- Retorna a revisão nova. Se outra aba salvou antes, erro 'conflito_revisao'.
-- p_dados vem em base64 (gzip), para não dobrar o tamanho como o hex do bytea.
create function public.salvar_save(
  p_slot smallint,
  p_revisao integer,
  p_versao_formato smallint,
  p_versao_catalogo text,
  p_resumo jsonb,
  p_dados text
) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_nova integer;
begin
  if v_uid is null then
    raise exception 'nao_autenticado' using errcode = '28000';
  end if;

  if p_revisao = 0 then
    insert into public.saves (user_id, slot, versao_formato, versao_catalogo, resumo, dados)
    values (v_uid, p_slot, p_versao_formato, p_versao_catalogo, p_resumo, decode(p_dados, 'base64'))
    on conflict (user_id, slot) do nothing
    returning revisao into v_nova;
  else
    update public.saves
       set versao_formato  = p_versao_formato,
           versao_catalogo = p_versao_catalogo,
           resumo          = p_resumo,
           dados           = decode(p_dados, 'base64'),
           revisao         = revisao + 1,
           updated_at      = now()
     where user_id = v_uid and slot = p_slot and revisao = p_revisao
    returning revisao into v_nova;
  end if;

  if v_nova is null then
    raise exception 'conflito_revisao' using errcode = 'P0001';
  end if;
  return v_nova;
end $$;

-- ─── carregar_save: devolve o save com dados em base64 ─────────────────────
create function public.carregar_save(p_slot smallint)
returns table (versao_formato smallint, versao_catalogo text, resumo jsonb, dados text, revisao integer, updated_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select s.versao_formato, s.versao_catalogo, s.resumo, replace(encode(s.dados, 'base64'), E'\n', ''), s.revisao, s.updated_at
    from public.saves s
   where s.user_id = auth.uid() and s.slot = p_slot;
$$;

revoke execute on function public.salvar_save(smallint, integer, smallint, text, jsonb, text) from public, anon;
revoke execute on function public.carregar_save(smallint) from public, anon;
revoke execute on function public.tocar_updated_at() from public, anon, authenticated;
grant execute on function public.salvar_save(smallint, integer, smallint, text, jsonb, text) to authenticated;
grant execute on function public.carregar_save(smallint) to authenticated;
