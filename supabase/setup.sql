-- Sets up the database. Run it once in the Supabase SQL editor.
-- It is safe to run again: it keeps every record that is already there.
--
-- A "home" is one person, or one family. Everything belongs to one home,
-- and nobody can see or change anything that belongs to another.

create schema if not exists private;
grant usage on schema private to authenticated, service_role;

-- ---------- who may use the app ----------
create table if not exists public.homes (
  id uuid primary key default gen_random_uuid(),
  -- The first home can invite other people and families to homes of their own.
  owner boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists one_owner_home on public.homes (owner) where owner;

create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  home uuid not null references public.homes (id) on delete cascade
);
create index if not exists members_home on public.members (home);
-- A helper or a child signs in to one pocket and to nothing else. `pocket` is the id of that pocket.
-- It is empty for everyone who shares the whole home.
alter table public.members add column if not exists pocket text check (pocket ~ '^[a-z0-9]{1,40}$');
create unique index if not exists one_sign_in_per_pocket on public.members (home, pocket) where pocket is not null;

-- Invitations work once and stop after a week. Only a fingerprint of the code is kept.
create table if not exists public.invites (
  code_hash text primary key,
  kind text not null check (kind in ('new', 'join', 'password')),
  home uuid references public.homes (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);
alter table public.invites add column if not exists pocket text;
alter table public.invites drop constraint if exists invites_kind_check;
alter table public.invites add constraint invites_kind_check check (kind in ('new', 'join', 'password', 'pocket') and (kind <> 'pocket' or (pocket is not null and home is not null)));

-- Runs with the owner's rights, so the rules below can look up the caller's home
-- without anyone being able to read or change the list itself.
-- Someone who signs in to a pocket gets no home here, so every rule below turns them away: records, receipts,
-- chat, saved copies and live updates. All they see comes from the family function, which picks out their own part.
create or replace function private.my_home() returns uuid
language sql stable security definer set search_path = ''
as $$ select home from public.members where user_id = auth.uid() and pocket is null $$;
revoke all on function private.my_home() from public, anon;
grant execute on function private.my_home() to authenticated, service_role;

alter table public.homes enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
drop policy if exists "see your own home" on public.homes;
create policy "see your own home" on public.homes
  for select to authenticated using (id = (select private.my_home()));
drop policy if exists "see your own membership" on public.members;
create policy "see your own membership" on public.members
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------- the records ----------
-- Each record is one JSON document with a path, such as tx/abc or settings/main.
create sequence if not exists public.docs_rev;
create table if not exists public.docs (
  home uuid not null default private.my_home() references public.homes (id) on delete cascade,
  path text not null check (path ~ '^[a-z]+(/[A-Za-z0-9_:.-]+){1,3}$' and length(path) < 300),
  coll text not null default '',
  data json not null check (json_typeof(data) = 'object' and octet_length(data::text) < 900000),
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (home, path)
);
create index if not exists docs_coll on public.docs (home, coll, path);

create or replace function private.stamp_doc() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin
  new.coll := regexp_replace(new.path, '/[^/]+$', '');
  new.rev := nextval('public.docs_rev');
  new.updated_at := now();
  return new;
end $$;
revoke all on function private.stamp_doc() from public, anon, authenticated;
drop trigger if exists stamp_doc on public.docs;
create trigger stamp_doc before insert or update on public.docs
  for each row execute function private.stamp_doc();

alter table public.docs enable row level security;
drop policy if exists "only your own home" on public.docs;
create policy "only your own home" on public.docs for all to authenticated
  using (home = (select private.my_home())) with check (home = (select private.my_home()));

-- Changes some fields of a record and leaves the rest alone.
create or replace function public.doc_merge(p text, patch jsonb) returns bigint
language sql security invoker set search_path = ''
as $$ update public.docs set data = (data::jsonb || patch)::json
      where home = (select private.my_home()) and path = p returning rev $$;

-- What one pocket holds, and its latest entries. Only the family function can ask.
create or replace function public.pocket_book(h uuid, p text) returns json
language sql stable security invoker set search_path = ''
as $$
  with mine as (
    select substr(path, 4) as id, data, (data->'split'->>('k:' || p))::bigint as amt, updated_at from public.docs
    where home = h and coll = 'tx' and data->'split'->>('k:' || p) is not null)
  select json_build_object('has', coalesce((select sum(amt) from mine), 0), 'n', (select count(*) from mine),
    'list', coalesce((select json_agg(json_build_object('id', id, 'amt', amt, 'data', data)) from
      (select * from mine order by data->>'date' desc, data->>'at' desc limit 300) l), '[]'::json))
$$;

-- ---------- automatic notifications (only the family function can touch these) ----------
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null references public.members (user_id) on delete cascade,
  keys jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user on public.push_subs (user_id);
create table if not exists public.push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null
);
alter table public.push_subs enable row level security;
alter table public.push_keys enable row level security;

-- ---------- what each kind of caller is allowed to reach ----------
revoke all on public.docs, public.homes, public.members, public.invites, public.push_subs, public.push_keys from anon, authenticated;
revoke all on sequence public.docs_rev from anon, authenticated;
revoke all on function public.doc_merge(text, jsonb) from public, anon;
grant select, insert, update, delete on public.docs to authenticated;
grant select on public.homes, public.members to authenticated;
grant execute on function public.doc_merge(text, jsonb) to authenticated;
revoke all on function public.pocket_book(uuid, text) from public, anon, authenticated;
grant execute on function public.pocket_book(uuid, text) to service_role;
grant select, insert, update, delete on public.docs to service_role;
grant select, insert, update, delete on public.homes, public.members, public.invites, public.push_subs, public.push_keys to service_role;

-- ---------- receipts: a private store with one folder for each home ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "see your own receipts" on storage.objects;
drop policy if exists "add your own receipts" on storage.objects;
drop policy if exists "remove your own receipts" on storage.objects;
create policy "see your own receipts" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_home())::text);
create policy "add your own receipts" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_home())::text);
create policy "remove your own receipts" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_home())::text);

-- ---------- live updates between phones ----------
do $$ begin
  if not exists (select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;

-- ---------- the first invitation ----------
-- Shows the end of the link that the owner opens to make the first sign-in.
-- Once the owner's home exists, this shows nothing and the app makes the invitations.
drop table if exists first_code;
create temp table first_code as
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as code
  where not exists (select 1 from public.homes);
delete from public.invites where kind = 'new' and home is null and exists (select 1 from first_code);
insert into public.invites (code_hash, kind) select encode(sha256(code::bytea), 'hex'), 'new' from first_code;
select '#join=' || code as "add this to the end of your app address" from first_code;
