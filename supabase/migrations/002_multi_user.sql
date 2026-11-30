-- Taimwell v0.5: multiple users, invites, feedback, a small admin view, and account deletion.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run again.

-- ------------------------------------------------------------------ admin
create or replace function public.is_admin()
returns boolean language sql stable as $$
  select coalesce(auth.jwt() ->> 'email', '') in ('parrybernard007@gmail.com')
$$;

-- ------------------------------------------------------------------ profiles
create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  name                text,
  email               text,
  invite_code         text unique not null default substr(md5(random()::text), 1, 7),
  invited_by_code     text,
  calendar_connected  boolean not null default false,
  created_at          timestamptz not null default now(),
  last_seen_at        timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Own profile: read" on public.profiles;
create policy "Own profile: read" on public.profiles for select using (auth.uid() = id or public.is_admin());
drop policy if exists "Own profile: insert" on public.profiles;
create policy "Own profile: insert" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "Own profile: update" on public.profiles;
create policy "Own profile: update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Who invited me? Anyone (even signed out) can turn an invite code into a first name.
create or replace function public.invite_info(code text)
returns table (name text) language sql stable security definer set search_path = public as $$
  select split_part(coalesce(p.name, 'A friend'), ' ', 1) from public.profiles p where p.invite_code = code limit 1
$$;
grant execute on function public.invite_info(text) to anon, authenticated;

-- People who joined with my link (first names only).
create or replace function public.my_invitees()
returns table (name text, joined_at timestamptz) language sql stable security definer set search_path = public as $$
  select split_part(coalesce(p.name, 'Someone'), ' ', 1), p.created_at
  from public.profiles p
  where p.invited_by_code = (select invite_code from public.profiles where id = auth.uid())
  order by p.created_at desc
$$;
grant execute on function public.my_invitees() to authenticated;

-- ------------------------------------------------------------------ feedback
create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('love', 'bug', 'idea')),
  message     text not null,
  app_version text,
  device      text,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

alter table public.feedback enable row level security;

drop policy if exists "Feedback: send" on public.feedback;
create policy "Feedback: send" on public.feedback for insert with check (auth.uid() = user_id);
drop policy if exists "Feedback: read" on public.feedback;
create policy "Feedback: read" on public.feedback for select using (auth.uid() = user_id or public.is_admin());
drop policy if exists "Feedback: admin marks read" on public.feedback;
create policy "Feedback: admin marks read" on public.feedback for update using (public.is_admin());

-- ------------------------------------------------------------------ admin overview
-- Accounts and activity only. Never the content of anyone's promises.
create or replace function public.admin_testers()
returns table (id uuid, name text, email text, invited_by text, calendar_connected boolean, created_at timestamptz, last_seen_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.email,
         (select split_part(coalesce(i.name, 'Someone'), ' ', 1) from public.profiles i where i.invite_code = p.invited_by_code),
         p.calendar_connected, p.created_at, p.last_seen_at
  from public.profiles p
  where public.is_admin()
  order by p.last_seen_at desc
$$;
grant execute on function public.admin_testers() to authenticated;

-- ------------------------------------------------------------------ delete my account
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from public.records where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;
grant execute on function public.delete_my_account() to authenticated;
