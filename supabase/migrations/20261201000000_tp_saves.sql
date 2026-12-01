-- Prancheta Temporadas: banco no formato da especificação (docs/PRANCHETA_TEMPORADAS.md do online, seção 6).
-- Troca as tabelas `tecnicos` e `saves` da migração anterior (vazias) por:
--   • tp_saves: 1 linha de metadados por usuário (≤ 300 B);
--   • bucket privado tp-saves: o save em si, {user_id}/0.bin (≤ 128 KB).
-- O técnico vive dentro do save.

drop function if exists public.salvar_save(smallint, integer, smallint, text, jsonb, text);
drop function if exists public.carregar_save(smallint);
drop table if exists public.saves;
drop table if exists public.tecnicos;
drop function if exists public.tocar_updated_at();

-- ─── tp_saves (exatamente a seção 6.1) ─────────────────────────────────────
create table if not exists public.tp_saves (
  user_id     uuid not null references auth.users (id) on delete cascade,
  slot        smallint not null default 0 check (slot = 0),        -- 1 slot na nuvem (R1)
  version     integer not null default 1,                          -- sobe a cada envio (conflitos)
  format      smallint not null,                                   -- versão do formato do save
  bytes       integer not null check (bytes between 1 and 131072),
  checksum    text not null check (char_length(checksum) <= 16),   -- hash curto do arquivo
  device      text check (char_length(device) <= 24),              -- id aleatório do aparelho
  summary     jsonb not null check (pg_column_size(summary) <= 160),
  -- summary: {"c":"Clube","l":"Série D","s":2031,"r":47,"t":2} = clube, liga, temporada, reputação, títulos
  updated_at  timestamptz not null default now(),
  primary key (user_id, slot)
);
alter table public.tp_saves enable row level security;
create policy "tp_saves: o meu" on public.tp_saves for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.tp_saves from anon;
grant select, insert, update, delete on public.tp_saves to authenticated;

-- Confirma um envio: só grava se a versão esperada bate (outro aparelho não sobrescreve sem aviso).
create or replace function public.tp_commit(p_slot smallint, p_expected int, p_format smallint, p_bytes int,
                                            p_checksum text, p_device text, p_summary jsonb)
returns integer language plpgsql security invoker set search_path = public as $$
declare v int;
begin
  insert into public.tp_saves as s (user_id, slot, version, format, bytes, checksum, device, summary)
  values (auth.uid(), p_slot, 1, p_format, p_bytes, p_checksum, p_device, p_summary)
  on conflict (user_id, slot) do update
    set version = s.version + 1, format = excluded.format, bytes = excluded.bytes, checksum = excluded.checksum,
        device = excluded.device, summary = excluded.summary, updated_at = now()
    where s.version = p_expected
  returning version into v;
  return v;  -- null = conflito (a nuvem tem uma versão mais nova)
end $$;
revoke all on function public.tp_commit(smallint, int, smallint, int, text, text, jsonb) from public, anon;
grant execute on function public.tp_commit(smallint, int, smallint, int, text, text, jsonb) to authenticated;

-- ─── Storage: bucket privado tp-saves ──────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tp-saves', 'tp-saves', false, 131072, array['application/octet-stream'])
on conflict (id) do update
  set public = false, file_size_limit = 131072, allowed_mime_types = array['application/octet-stream'];

create policy "tp-saves: ler o meu" on storage.objects for select to authenticated
  using (bucket_id = 'tp-saves' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "tp-saves: criar o meu" on storage.objects for insert to authenticated
  with check (bucket_id = 'tp-saves' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "tp-saves: trocar o meu" on storage.objects for update to authenticated
  using (bucket_id = 'tp-saves' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'tp-saves' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "tp-saves: apagar o meu" on storage.objects for delete to authenticated
  using (bucket_id = 'tp-saves' and (storage.foldername(name))[1] = (select auth.uid())::text);
