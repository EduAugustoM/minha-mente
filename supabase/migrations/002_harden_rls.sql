-- Endurecimento de segurança (search_path fixo) e performance RLS (TO anon/authenticated + select auth.jwt())

create or replace function public.cards_search_vector(
  p_title text,
  p_summary text,
  p_content text,
  p_author text,
  p_author_handle text,
  p_tags text[],
  p_stack text[]
) returns tsvector
language sql
immutable
set search_path = ''
as $$
  select
    pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.portuguese', pg_catalog.coalesce(p_title, '')), 'A') ||
    pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.portuguese', pg_catalog.coalesce(p_author, '') || ' ' || pg_catalog.coalesce(p_author_handle, '')), 'B') ||
    pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.portuguese', pg_catalog.coalesce(pg_catalog.array_to_string(p_tags, ' '), '') || ' ' || pg_catalog.coalesce(pg_catalog.array_to_string(p_stack, ' '), '')), 'B') ||
    pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.portuguese', pg_catalog.coalesce(p_summary, '') || ' ' || pg_catalog.coalesce(p_content, '')), 'C');
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

-- Remover policies antigas de public.cards
drop policy if exists "Leitura pública de cards não privados" on public.cards;
drop policy if exists "Admin autenticado pode inserir" on public.cards;
drop policy if exists "Admin autenticado pode atualizar" on public.cards;
drop policy if exists "Admin autenticado pode excluir" on public.cards;

-- Novas policies usando TO anon / TO authenticated e (select auth.jwt())
create policy "Leitura pública anon de cards não privados"
  on public.cards
  for select
  to anon
  using (is_private = false);

create policy "Leitura de cards para admin autenticado"
  on public.cards
  for select
  to authenticated
  using (
    is_private = false
    or pg_catalog.lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'e.duardoaugusto@hotmail.com'
  );

create policy "Admin autenticado pode inserir"
  on public.cards
  for insert
  to authenticated
  with check (
    pg_catalog.lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'e.duardoaugusto@hotmail.com'
  );

create policy "Admin autenticado pode atualizar"
  on public.cards
  for update
  to authenticated
  using (
    pg_catalog.lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'e.duardoaugusto@hotmail.com'
  )
  with check (
    pg_catalog.lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'e.duardoaugusto@hotmail.com'
  );

create policy "Admin autenticado pode excluir"
  on public.cards
  for delete
  to authenticated
  using (
    pg_catalog.lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'e.duardoaugusto@hotmail.com'
  );

-- Atualizar policies do bucket media em storage.objects
drop policy if exists "Leitura pública do bucket media" on storage.objects;
drop policy if exists "Upload autenticado no bucket media" on storage.objects;
drop policy if exists "Atualização autenticada no bucket media" on storage.objects;
drop policy if exists "Exclusão autenticada no bucket media" on storage.objects;

create policy "Leitura pública do bucket media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'media');

create policy "Upload autenticado no bucket media"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'media'
    and pg_catalog.lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'e.duardoaugusto@hotmail.com'
  );

create policy "Atualização autenticada no bucket media"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'media'
    and pg_catalog.lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'e.duardoaugusto@hotmail.com'
  );

create policy "Exclusão autenticada no bucket media"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'media'
    and pg_catalog.lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'e.duardoaugusto@hotmail.com'
  );
