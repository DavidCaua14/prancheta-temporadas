-- Prancheta Temporadas: painel administrativo (/admin).
-- O único admin é fixo: contatodavidcaua@gmail.com, logado com o Google. Não há tabela de admins nem jeito de
-- promover outra conta pelo site. A checagem é feita aqui no banco (o site só esconde ou mostra o painel).
--
--   • tp_eh_admin(): a conta logada é o admin?
--   • tp_suspensos: contas suspensas (não salvam na nuvem e o jogo mostra o aviso de suspensão);
--   • tp_aviso: um aviso para todos os jogadores (faixa na sede);
--   • funções tp_admin_*: números do jogo, lista de jogadores e ações. Todas recusam quem não é o admin;
--   • storage: o admin pode ler (baixar) e apagar qualquer save do bucket tp-saves.

-- ─── quem é o admin ────────────────────────────────────────────────────────
create or replace function public.tp_eh_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  -- e-mail confirmado pelo Google (identidade "google"), não só o e-mail da conta: ninguém vira admin
  -- criando conta com e-mail e senha no mesmo endereço.
  select coalesce((
    select true
    from auth.users u
    join auth.identities i on i.user_id = u.id and i.provider = 'google'
    where u.id = auth.uid()
      and lower(u.email) = 'contatodavidcaua@gmail.com'
      and lower(i.identity_data ->> 'email') = 'contatodavidcaua@gmail.com'
    limit 1
  ), false)
$$;
revoke all on function public.tp_eh_admin() from public, anon;
grant execute on function public.tp_eh_admin() to authenticated;

create or replace function public.tp_exigir_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.tp_eh_admin() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
end $$;
revoke all on function public.tp_exigir_admin() from public, anon, authenticated;

-- ─── suspensões ────────────────────────────────────────────────────────────
create table if not exists public.tp_suspensos (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  motivo    text not null default '' check (char_length(motivo) <= 200),
  ate       timestamptz,                          -- null = sem data para acabar
  criado_em timestamptz not null default now()
);
alter table public.tp_suspensos enable row level security;
-- o jogador vê a própria suspensão (para o jogo avisar); o admin vê todas. Escrita só pelas funções do admin.
create policy "tp_suspensos: a minha ou admin" on public.tp_suspensos for select to authenticated
  using (user_id = (select auth.uid()) or (select public.tp_eh_admin()));
revoke all on public.tp_suspensos from anon;
grant select on public.tp_suspensos to authenticated;

create or replace function public.tp_suspenso()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tp_suspensos s
    where s.user_id = auth.uid() and (s.ate is null or s.ate > now())
  )
$$;
revoke all on function public.tp_suspenso() from public, anon;
grant execute on function public.tp_suspenso() to authenticated;

-- conta suspensa não grava save na nuvem (tabela e arquivo)
create policy "tp_saves: suspenso não grava" on public.tp_saves as restrictive for insert to authenticated
  with check (not (select public.tp_suspenso()));
create policy "tp_saves: suspenso não troca" on public.tp_saves as restrictive for update to authenticated
  using (not (select public.tp_suspenso()));
create policy "tp-saves: suspenso não envia" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'tp-saves' or not (select public.tp_suspenso()));
create policy "tp-saves: suspenso não troca" on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'tp-saves' or not (select public.tp_suspenso()));

-- ─── aviso para todos ──────────────────────────────────────────────────────
create table if not exists public.tp_aviso (
  id            smallint primary key default 1 check (id = 1),  -- uma linha só
  texto         text not null default '' check (char_length(texto) <= 280),
  tipo          text not null default 'info' check (tipo in ('info', 'alerta')),
  ativo         boolean not null default false,
  atualizado_em timestamptz not null default now()
);
insert into public.tp_aviso (id) values (1) on conflict (id) do nothing;
alter table public.tp_aviso enable row level security;
create policy "tp_aviso: todos leem" on public.tp_aviso for select to anon, authenticated using (true);
grant select on public.tp_aviso to anon, authenticated;

-- ─── storage: o admin baixa e apaga saves ──────────────────────────────────
create policy "tp-saves: admin lê" on storage.objects for select to authenticated
  using (bucket_id = 'tp-saves' and (select public.tp_eh_admin()));
create policy "tp-saves: admin apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'tp-saves' and (select public.tp_eh_admin()));

-- ─── números do jogo ───────────────────────────────────────────────────────
create or replace function public.tp_admin_resumo()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform public.tp_exigir_admin();
  select jsonb_build_object(
    'usuarios',     (select count(*) from auth.users),
    'com_save',     (select count(*) from public.tp_saves),
    'novos_24h',    (select count(*) from auth.users where created_at > now() - interval '1 day'),
    'novos_7d',     (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'novos_30d',    (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'login_24h',    (select count(*) from auth.users where last_sign_in_at > now() - interval '1 day'),
    'login_7d',     (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'ativos_24h',   (select count(*) from public.tp_saves where updated_at > now() - interval '1 day'),
    'ativos_7d',    (select count(*) from public.tp_saves where updated_at > now() - interval '7 days'),
    'ativos_30d',   (select count(*) from public.tp_saves where updated_at > now() - interval '30 days'),
    'bytes',        (select coalesce(sum(bytes), 0) from public.tp_saves),
    'suspensos',    (select count(*) from public.tp_suspensos where ate is null or ate > now()),
    'rep_media',    (select round(avg((summary ->> 'r')::numeric), 1) from public.tp_saves),
    'rep_max',      (select max((summary ->> 'r')::int) from public.tp_saves),
    'titulos',      (select coalesce(sum((summary ->> 't')::int), 0) from public.tp_saves),
    'temporada_max', (select max((summary ->> 's')::int) from public.tp_saves),
    'por_liga', coalesce((select jsonb_agg(jsonb_build_object('nome', l, 'n', n) order by n desc, l)
                 from (select coalesce(summary ->> 'l', '?') l, count(*) n from public.tp_saves group by 1) x), '[]'),
    'por_temporada', coalesce((select jsonb_agg(jsonb_build_object('nome', s, 'n', n) order by s)
                 from (select coalesce(summary ->> 's', '?') s, count(*) n from public.tp_saves group by 1) x), '[]'),
    'top_clubes', coalesce((select jsonb_agg(jsonb_build_object('nome', c, 'n', n) order by n desc, c)
                 from (select coalesce(summary ->> 'c', '?') c, count(*) n from public.tp_saves group by 1
                       order by 2 desc, 1 limit 12) x), '[]'),
    'formatos', coalesce((select jsonb_agg(jsonb_build_object('nome', format, 'n', n) order by format)
                 from (select format, count(*) n from public.tp_saves group by 1) x), '[]'),
    'cadastros_dia', coalesce((select jsonb_agg(jsonb_build_object('dia', d, 'n', n) order by d)
                 from (select g::date d, (select count(*) from auth.users u where u.created_at::date = g::date) n
                       from generate_series(current_date - 29, current_date, interval '1 day') g) x), '[]'),
    'jogando_dia', coalesce((select jsonb_agg(jsonb_build_object('dia', d, 'n', n) order by d)
                 from (select g::date d, (select count(*) from public.tp_saves s where s.updated_at::date = g::date) n
                       from generate_series(current_date - 29, current_date, interval '1 day') g) x), '[]'),
    'gerado_em', now()
  ) into r;
  return r;
end $$;
revoke all on function public.tp_admin_resumo() from public, anon;
grant execute on function public.tp_admin_resumo() to authenticated;

-- ─── lista de jogadores ────────────────────────────────────────────────────
create or replace function public.tp_admin_usuarios(p_busca text default '', p_ordem text default 'recentes',
                                                    p_limite int default 50, p_pagina int default 0)
returns table (
  user_id uuid, email text, nome text, avatar text, criado_em timestamptz, ultimo_login timestamptz,
  provedores text, clube text, liga text, temporada int, reputacao int, titulos int,
  versao int, formato int, bytes int, salvo_em timestamptz, aparelho text,
  suspenso boolean, motivo text, suspenso_ate timestamptz, total bigint
) language plpgsql stable security definer set search_path = '' as $$
declare b text := '%' || lower(coalesce(btrim(p_busca), '')) || '%';
begin
  perform public.tp_exigir_admin();
  return query
  with base as (
    select u.id, u.email::text em, coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '') nm,
           coalesce(u.raw_user_meta_data ->> 'avatar_url', '') av, u.created_at, u.last_sign_in_at,
           coalesce((select string_agg(distinct i.provider, ', ') from auth.identities i where i.user_id = u.id), '') pv,
           s.summary, s.version, s.format, s.bytes bt, s.updated_at, s.device,
           sp.user_id is not null and (sp.ate is null or sp.ate > now()) susp, sp.motivo mt, sp.ate
    from auth.users u
    left join public.tp_saves s on s.user_id = u.id and s.slot = 0
    left join public.tp_suspensos sp on sp.user_id = u.id
    where lower(coalesce(u.email, '')) like b
       or lower(coalesce(u.raw_user_meta_data ->> 'full_name', '')) like b
       or lower(coalesce(s.summary ->> 'c', '')) like b
       or u.id::text = lower(btrim(p_busca))
  )
  select id, em, nm, av, created_at, last_sign_in_at, pv,
         summary ->> 'c', summary ->> 'l', (summary ->> 's')::int, (summary ->> 'r')::int, (summary ->> 't')::int,
         version, format::int, bt, updated_at, device, susp, mt, ate,
         count(*) over ()
  from base
  order by
    case when p_ordem = 'reputacao' then coalesce((summary ->> 'r')::int, -1) end desc nulls last,
    case when p_ordem = 'jogando' then updated_at end desc nulls last,
    case when p_ordem = 'login' then last_sign_in_at end desc nulls last,
    created_at desc
  limit least(greatest(p_limite, 1), 200) offset greatest(p_pagina, 0) * least(greatest(p_limite, 1), 200);
end $$;
revoke all on function public.tp_admin_usuarios(text, text, int, int) from public, anon;
grant execute on function public.tp_admin_usuarios(text, text, int, int) to authenticated;

-- ─── ações ─────────────────────────────────────────────────────────────────
create or replace function public.tp_admin_suspender(p_user uuid, p_motivo text, p_dias int default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.tp_exigir_admin();
  if p_user = auth.uid() then raise exception 'o admin não pode suspender a própria conta'; end if;
  insert into public.tp_suspensos (user_id, motivo, ate)
  values (p_user, left(coalesce(btrim(p_motivo), ''), 200), case when p_dias > 0 then now() + make_interval(days => p_dias) end)
  on conflict (user_id) do update set motivo = excluded.motivo, ate = excluded.ate, criado_em = now();
end $$;
revoke all on function public.tp_admin_suspender(uuid, text, int) from public, anon;
grant execute on function public.tp_admin_suspender(uuid, text, int) to authenticated;

create or replace function public.tp_admin_reativar(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.tp_exigir_admin();
  delete from public.tp_suspensos where user_id = p_user;
end $$;
revoke all on function public.tp_admin_reativar(uuid) from public, anon;
grant execute on function public.tp_admin_reativar(uuid) to authenticated;

-- apaga a linha do save na nuvem (o painel apaga o arquivo do bucket logo antes, pela API do storage)
create or replace function public.tp_admin_apagar_save(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.tp_exigir_admin();
  delete from public.tp_saves where user_id = p_user;
end $$;
revoke all on function public.tp_admin_apagar_save(uuid) from public, anon;
grant execute on function public.tp_admin_apagar_save(uuid) to authenticated;

create or replace function public.tp_admin_aviso(p_texto text, p_tipo text, p_ativo boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.tp_exigir_admin();
  update public.tp_aviso
     set texto = left(coalesce(btrim(p_texto), ''), 280),
         tipo = case when p_tipo = 'alerta' then 'alerta' else 'info' end,
         ativo = coalesce(p_ativo, false) and coalesce(btrim(p_texto), '') <> '',
         atualizado_em = now()
   where id = 1;
end $$;
revoke all on function public.tp_admin_aviso(text, text, boolean) from public, anon;
grant execute on function public.tp_admin_aviso(text, text, boolean) to authenticated;
