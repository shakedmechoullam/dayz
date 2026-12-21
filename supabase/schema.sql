-- Dayz database setup. Paste all of this into Supabase → SQL Editor → Run.
-- Safe to run again (it skips what already exists).

-- 1) One table for everything the app syncs: tasks, events, journal entries,
--    daily moods, profile and settings. Each row belongs to one user.
create table if not exists public.items (
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  kind       text        not null check (kind in ('task', 'event', 'journal', 'mood', 'profile', 'settings')),
  id         text        not null,
  data       jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);
create index if not exists items_user_updated_idx on public.items (user_id, updated_at);

-- The server sets the time of every change (devices' clocks may be wrong).
create or replace function public.items_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists items_touch on public.items;
create trigger items_touch before insert or update on public.items
  for each row execute function public.items_touch();

-- 2) Privacy: Row Level Security. Every user can only see and change their own rows.
alter table public.items enable row level security;
drop policy if exists "items: read own"   on public.items;
drop policy if exists "items: insert own" on public.items;
drop policy if exists "items: update own" on public.items;
drop policy if exists "items: delete own" on public.items;
create policy "items: read own"   on public.items for select to authenticated using ((select auth.uid()) = user_id);
create policy "items: insert own" on public.items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "items: update own" on public.items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "items: delete own" on public.items for delete to authenticated using ((select auth.uid()) = user_id);

-- 3) Private storage for book-page photos and journal voice recordings.
--    Files live under "<user id>/..." and only that user can reach them.
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 10485760)  -- 10 MB per file
on conflict (id) do nothing;

drop policy if exists "media: read own"   on storage.objects;
drop policy if exists "media: insert own" on storage.objects;
drop policy if exists "media: update own" on storage.objects;
drop policy if exists "media: delete own" on storage.objects;
create policy "media: read own"   on storage.objects for select to authenticated using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media: insert own" on storage.objects for insert to authenticated with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media: update own" on storage.objects for update to authenticated using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media: delete own" on storage.objects for delete to authenticated using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
