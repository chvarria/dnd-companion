-- Personajes, historial, versiones y ajustes. Cada usuario solo ve sus filas.
-- Se puede correr en un proyecto nuevo con el SQL Editor o con `supabase db push`.

create table if not exists public.characters (
  owner      uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null,
  definition jsonb,                         -- solo personajes creados con el generador
  state      jsonb not null default '{}'::jsonb,  -- estado sin historial
  updated_at timestamptz not null default now(),
  primary key (owner, id)
);

create table if not exists public.events (
  owner        uuid not null default auth.uid() references auth.users on delete cascade,
  character_id text not null,
  uid          text not null,
  t            timestamptz not null,
  kind         text not null,
  text         text not null,
  detail       text not null default '',
  primary key (owner, character_id, uid)
);
create index if not exists events_por_personaje on public.events (owner, character_id, t desc);

create table if not exists public.snapshots (
  id           bigint generated always as identity primary key,
  owner        uuid not null default auth.uid() references auth.users on delete cascade,
  character_id text not null,
  reason       text not null,
  state        jsonb not null,
  definition   jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists snapshots_por_personaje on public.snapshots (owner, character_id, created_at desc);

create table if not exists public.user_settings (
  owner      uuid not null default auth.uid() references auth.users on delete cascade,
  key        text not null,
  value      jsonb,
  updated_at timestamptz not null default now(),
  primary key (owner, key)
);

alter table public.characters    enable row level security;
alter table public.events        enable row level security;
alter table public.snapshots     enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "cada quien sus personajes" on public.characters;
create policy "cada quien sus personajes" on public.characters
  for all using (auth.uid() = owner) with check (auth.uid() = owner);
drop policy if exists "cada quien su historial" on public.events;
create policy "cada quien su historial" on public.events
  for all using (auth.uid() = owner) with check (auth.uid() = owner);
drop policy if exists "cada quien sus versiones" on public.snapshots;
create policy "cada quien sus versiones" on public.snapshots
  for all using (auth.uid() = owner) with check (auth.uid() = owner);
drop policy if exists "cada quien sus ajustes" on public.user_settings;
create policy "cada quien sus ajustes" on public.user_settings
  for all using (auth.uid() = owner) with check (auth.uid() = owner);

-- Solo usuarios con sesión; el rol anon no recibe permisos.
grant select, insert, update, delete
  on public.characters, public.events, public.snapshots, public.user_settings
  to authenticated;
grant usage, select on all sequences in schema public to authenticated;
