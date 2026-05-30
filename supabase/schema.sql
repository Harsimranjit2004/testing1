-- ============================================================================
-- HK Changes — RESET + FRESH SCHEMA
-- Run in: Supabase Dashboard → SQL Editor → New query
-- WARNING: This drops the existing tables and their data.
-- ============================================================================

-- ---------- 1) DROP OLD OBJECTS --------------------------------------------
drop policy if exists "Admins can upload screenshots" on storage.objects;
drop policy if exists "Anyone can view screenshots" on storage.objects;
drop policy if exists "auth upload media" on storage.objects;
drop policy if exists "public read media" on storage.objects;

delete from storage.objects where bucket_id in ('screenshots','voice-notes');
delete from storage.buckets where id in ('screenshots','voice-notes');

drop table if exists public.internal_notes cascade;
drop table if exists public.request_notes cascade;
drop table if exists public.screenshots cascade;
drop table if exists public.change_requests cascade;
drop table if exists public.user_roles cascade;

drop function if exists public.has_role(uuid, public.app_role);
drop type if exists public.request_status;
drop type if exists public.app_role;

-- ---------- 2) ROLES --------------------------------------------------------
create type public.app_role as enum ('admin', 'developer', 'observer');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "user reads own role" on public.user_roles for select to authenticated
  using (user_id = auth.uid());

-- ---------- 3) CHANGE REQUESTS ---------------------------------------------
create type public.request_status as enum ('submitted','in_progress','completed','approved','denied');

create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid references auth.users(id) on delete set null,
  system text not null check (system in ('HKMIS','BWMIS')),
  priority text not null check (priority in ('normal','urgent')),
  heading text not null,
  description text not null,
  url text not null,
  screenshots text[] not null default '{}',
  voice_note text,
  status public.request_status not null default 'submitted',
  deny_reason text,
  approved_at timestamptz,
  denied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.change_requests enable row level security;
grant select, insert, update, delete on public.change_requests to authenticated;
grant all on public.change_requests to service_role;

create policy "auth read all requests" on public.change_requests for select to authenticated using (true);
create policy "admin insert request"  on public.change_requests for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));
create policy "admin update request"  on public.change_requests for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "dev update request"    on public.change_requests for update to authenticated
  using (public.has_role(auth.uid(), 'developer')) with check (public.has_role(auth.uid(), 'developer'));

-- ---------- 4) DEVELOPER NOTES (hidden from admin) -------------------------
create table public.request_notes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.change_requests(id) on delete cascade not null,
  author_id uuid references auth.users(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.request_notes enable row level security;
grant select, insert, delete on public.request_notes to authenticated;
grant all on public.request_notes to service_role;

create policy "dev/obs read notes" on public.request_notes for select to authenticated
  using (public.has_role(auth.uid(), 'developer') or public.has_role(auth.uid(), 'observer'));
create policy "dev insert notes" on public.request_notes for insert to authenticated
  with check (public.has_role(auth.uid(), 'developer') and author_id = auth.uid());

-- ---------- 5) STORAGE BUCKETS ---------------------------------------------
insert into storage.buckets (id, name, public) values ('screenshots', 'screenshots', true);
insert into storage.buckets (id, name, public) values ('voice-notes', 'voice-notes', true);

create policy "auth upload media" on storage.objects for insert to authenticated
  with check (bucket_id in ('screenshots','voice-notes'));
create policy "public read media" on storage.objects for select to public
  using (bucket_id in ('screenshots','voice-notes'));

-- ============================================================================
-- Next: re-assign roles for your existing auth users:
--   insert into public.user_roles (user_id, role)
--   values ('<user-uuid>', 'admin');  -- or 'developer' / 'observer'
-- Find UUIDs in: Authentication → Users
-- ============================================================================
