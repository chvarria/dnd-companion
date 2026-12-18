-- Notas de aventura como filas y retratos en Storage. Las preferencias usan user_settings (clave "prefs").

create table if not exists public.journal (
  owner        uuid not null default auth.uid() references auth.users on delete cascade,
  character_id text not null,
  id           text not null,
  type         text not null,              -- npc | place | quest | free
  title        text not null default '',
  tag          text not null default '',
  text         text not null default '',
  session      int,
  done         boolean not null default false,
  deleted      boolean not null default false,  -- borrado lógico para que se propague
  updated_at   timestamptz not null default now(),
  primary key (owner, character_id, id)
);
create index if not exists journal_por_personaje on public.journal (owner, character_id, updated_at);
alter table public.journal enable row level security;
drop policy if exists "cada quien sus notas" on public.journal;
create policy "cada quien sus notas" on public.journal
  for all using (auth.uid() = owner) with check (auth.uid() = owner);
grant select, insert, update, delete on public.journal to authenticated;

-- Retratos: bucket privado; cada usuario solo usa su carpeta (<uid>/...).
insert into storage.buckets (id, name, public) values ('portraits', 'portraits', false)
  on conflict (id) do nothing;
drop policy if exists "retratos: ver los propios" on storage.objects;
create policy "retratos: ver los propios" on storage.objects for select to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "retratos: subir los propios" on storage.objects;
create policy "retratos: subir los propios" on storage.objects for insert to authenticated
  with check (bucket_id = 'portraits' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "retratos: cambiar los propios" on storage.objects;
create policy "retratos: cambiar los propios" on storage.objects for update to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "retratos: borrar los propios" on storage.objects;
create policy "retratos: borrar los propios" on storage.objects for delete to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = auth.uid()::text);
