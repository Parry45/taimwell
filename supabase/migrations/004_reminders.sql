-- Taimwell v0.6: reminders (web push).
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run again.

-- Where to send each person's reminders (one row per phone or browser).
create table if not exists public.push_subscriptions (
  endpoint    text primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "Own push subscriptions" on public.push_subscriptions;
create policy "Own push subscriptions" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Which reminders someone wants, and their time zone so 7:30am means their 7:30am.
alter table public.profiles add column if not exists reminders jsonb;
alter table public.profiles add column if not exists tz text;

-- What has already been sent, so nothing is sent twice. Only the server touches this.
create table if not exists public.reminder_log (
  user_id  uuid not null references auth.users (id) on delete cascade,
  key      text not null,
  sent_at  timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.reminder_log enable row level security;

-- Server-only settings: the push key pair (made by the function on first use) and the cron key.
create table if not exists public.reminder_config (
  key    text primary key,
  value  text not null
);
alter table public.reminder_config enable row level security;
insert into public.reminder_config (key, value)
  values ('cron_key', encode(extensions.gen_random_bytes(24), 'hex'))
  on conflict (key) do nothing;

-- Every 5 minutes, ask the "reminders" function to send whatever is due.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('taimwell-reminders') where exists (select 1 from cron.job where jobname = 'taimwell-reminders');
select cron.schedule(
  'taimwell-reminders',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://sazomxsuuovsddohdspy.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-key', (select value from public.reminder_config where key = 'cron_key')),
    body := '{}'::jsonb
  );
  $$
);

-- This project grants no table access by default: let the server's own role use what it needs.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.push_subscriptions, public.reminder_log, public.reminder_config to service_role;
grant select on public.records, public.profiles to service_role;
