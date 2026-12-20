-- Sentence Scramble Pro – tables in the shared Supabase project (super-ramla-lod).
-- Only objects with the ssp_ prefix. Nothing else in the project is touched.
-- Idempotent: safe to run again.

create extension if not exists pg_net;

-- Daily Challenge global leaderboard
create table if not exists public.ssp_daily_scores (
  id         bigint generated always as identity primary key,
  day        date        not null,
  lang       text        not null check (lang in ('en','he')),
  player_id  uuid        not null,
  name       text        not null check (char_length(name) between 1 and 20),
  avatar     smallint    not null default 0 check (avatar between 0 and 31),
  score      integer     not null check (score between 0 and 20000),
  time_ms    integer     not null check (time_ms between 1000 and 3600000),
  mistakes   smallint    not null default 0 check (mistakes between 0 and 500),
  created_at timestamptz not null default now(),
  unique (day, lang, player_id)
);
create index if not exists ssp_daily_scores_rank on public.ssp_daily_scores (day, lang, score desc, time_ms asc);

alter table public.ssp_daily_scores enable row level security;
drop policy if exists ssp_daily_read on public.ssp_daily_scores;
create policy ssp_daily_read on public.ssp_daily_scores for select to anon, authenticated using (true);
drop policy if exists ssp_daily_insert on public.ssp_daily_scores;
create policy ssp_daily_insert on public.ssp_daily_scores for insert to anon, authenticated
  with check (day between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1);

grant select, insert on table public.ssp_daily_scores to anon, authenticated;
grant all on table public.ssp_daily_scores to service_role;

-- Crash reports: the apps insert a row, a trigger forwards it to ntfy.sh (ntfy refuses posts made directly by browsers).
create table if not exists public.ssp_crash_reports (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  platform   text not null check (char_length(platform) <= 20),
  version    text not null check (char_length(version) <= 20),
  message    text not null check (char_length(message) <= 1000),
  detail     text not null default '' check (char_length(detail) <= 3000)
);
alter table public.ssp_crash_reports enable row level security;
drop policy if exists ssp_crash_insert on public.ssp_crash_reports;
create policy ssp_crash_insert on public.ssp_crash_reports for insert to anon, authenticated with check (true);

grant insert on table public.ssp_crash_reports to anon, authenticated;
grant all on table public.ssp_crash_reports to service_role;

create or replace function public.ssp_crash_forward() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare recent int;
begin
  delete from public.ssp_crash_reports where created_at < now() - interval '30 days';
  select count(*) into recent from public.ssp_crash_reports where created_at > now() - interval '10 minutes';
  if recent > 20 then return new; end if;  -- flood guard
  perform net.http_post(
    url := 'https://ntfy.sh/',
    body := jsonb_build_object(
      'topic', 'sspro-crash-39d60c53c3357086',
      'title', 'Sentence Scramble Pro crash (' || new.platform || ' ' || new.version || ')',
      'message', left(new.message || E'\n' || new.detail, 3500),
      'tags', jsonb_build_array('warning')),
    headers := '{"Content-Type":"application/json"}'::jsonb);
  return new;
end $$;
revoke all on function public.ssp_crash_forward() from public, anon, authenticated;

drop trigger if exists ssp_crash_forward on public.ssp_crash_reports;
create trigger ssp_crash_forward after insert on public.ssp_crash_reports
  for each row execute function public.ssp_crash_forward();
