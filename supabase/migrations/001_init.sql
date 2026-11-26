-- Migração inicial do Minha Mente
-- Execute este script no SQL Editor do seu projeto Supabase.

create extension if not exists pgcrypto;

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  block_type text not null check (block_type in ('3d', 'link', 'prompt_x', 'video', 'image', 'note')),
  title text not null,
  url text,
  author text,
  author_handle text,
  summary text,
  content text,
  platform text check (platform in ('youtube', 'instagram', 'x', 'web', 'webgl') or platform is null),
  embed_url text,
  thumb_url text,
  video_loop_url text,
  aspect_ratio numeric(5,3) not null default 1.5,
  tags text[] not null default '{}',
  stack text[] not null default '{}',
  colors text[] not null default '{}',
  color_buckets text[] not null default '{}',
  is_favorite boolean not null default false,
  is_private boolean not null default false,
  preview_status text not null default 'ready' check (preview_status in ('ready', 'pending', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Coluna de busca full-text em português/simples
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
as $$
  select
    setweight(to_tsvector('portuguese', coalesce(p_title, '')), 'A') ||
    setweight(to_tsvector('portuguese', coalesce(p_author, '') || ' ' || coalesce(p_author_handle, '')), 'B') ||
    setweight(to_tsvector('portuguese', coalesce(array_to_string(p_tags, ' '), '') || ' ' || coalesce(array_to_string(p_stack, ' '), '')), 'B') ||
    setweight(to_tsvector('portuguese', coalesce(p_summary, '') || ' ' || coalesce(p_content, '')), 'C');
$$;

alter table public.cards
  drop column if exists search_vector;

alter table public.cards
  add column search_vector tsvector generated always as (
    public.cards_search_vector(title, summary, content, author, author_handle, tags, stack)
  ) stored;

create index if not exists idx_cards_search_vector on public.cards using gin (search_vector);
create index if not exists idx_cards_block_type on public.cards (block_type);
create index if not exists idx_cards_created_at on public.cards (created_at desc);
create index if not exists idx_cards_tags on public.cards using gin (tags);
create index if not exists idx_cards_color_buckets on public.cards using gin (color_buckets);

-- Trigger para atualizar updated_at automaticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_cards_updated_at on public.cards;
create trigger trg_cards_updated_at
  before update on public.cards
  for each row
  execute function public.set_updated_at();

-- Row Level Security (Galeria pública para leitura; apenas admin autenticado edita/cria)
alter table public.cards enable row level security;

drop policy if exists "Leitura pública de cards não privados" on public.cards;
create policy "Leitura pública de cards não privados"
  on public.cards
  for select
  using (is_private = false or auth.role() = 'authenticated');

drop policy if exists "Admin autenticado pode inserir" on public.cards;
create policy "Admin autenticado pode inserir"
  on public.cards
  for insert
  with check (auth.role() = 'authenticated');

drop policy if exists "Admin autenticado pode atualizar" on public.cards;
create policy "Admin autenticado pode atualizar"
  on public.cards
  for update
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "Admin autenticado pode excluir" on public.cards;
create policy "Admin autenticado pode excluir"
  on public.cards
  for delete
  using (auth.role() = 'authenticated');

-- Bucket público de mídia (thumb.webp e loop.mp4)
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "Leitura pública do bucket media" on storage.objects;
create policy "Leitura pública do bucket media"
  on storage.objects
  for select
  using (bucket_id = 'media');

drop policy if exists "Upload autenticado no bucket media" on storage.objects;
create policy "Upload autenticado no bucket media"
  on storage.objects
  for insert
  with check (bucket_id = 'media' and auth.role() = 'authenticated');

drop policy if exists "Atualização autenticada no bucket media" on storage.objects;
create policy "Atualização autenticada no bucket media"
  on storage.objects
  for update
  using (bucket_id = 'media' and auth.role() = 'authenticated');

drop policy if exists "Exclusão autenticada no bucket media" on storage.objects;
create policy "Exclusão autenticada no bucket media"
  on storage.objects
  for delete
  using (bucket_id = 'media' and auth.role() = 'authenticated');
