-- President & Bomber - database schema
-- Run this once in the Supabase SQL editor (or `supabase db` tooling).
-- Safe to re-run: uses IF NOT EXISTS / idempotent guards.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Public, non-secret player profile. Readable by clients (names + room only).
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  room_id int,
  is_leader boolean not null default false,
  leader_team text check (leader_team in ('red','blue')),
  is_admin boolean not null default false,
  joined_at timestamptz not null default now()
);

-- For existing databases created before is_admin was introduced.
alter table public.players add column if not exists is_admin boolean not null default false;

-- Private auth mapping (email + session token). Never exposed to clients.
create table if not exists public.player_auth (
  player_id uuid primary key references public.players(id) on delete cascade,
  email text unique not null,
  session_token text unique not null,
  created_at timestamptz not null default now()
);

-- Secret game data (team / role / spy's chosen fake color). Locked to clients.
create table if not exists public.player_secrets (
  player_id uuid primary key references public.players(id) on delete cascade,
  team text check (team in ('red','blue')),
  role text not null default 'none'
    check (role in ('none','president','bomber','spy','escort','analyst','disruptor')),
  spy_fake_color text check (spy_fake_color in ('red','blue')),
  -- Usage counters. analyst_used_round / escort_used_round reset each round;
  -- disruptor_used_game resets each game. Enforce the configurable limits.
  analyst_used_round int not null default 0,
  escort_used_round int not null default 0,
  disruptor_used_game int not null default 0
);

-- For existing databases created before usage counters were introduced.
alter table public.player_secrets add column if not exists analyst_used_round int not null default 0;
alter table public.player_secrets add column if not exists escort_used_round int not null default 0;
alter table public.player_secrets add column if not exists disruptor_used_game int not null default 0;

-- Escort attachments (who is protecting whom). Locked to clients.
create table if not exists public.escort_attachments (
  escort_player_id uuid primary key references public.players(id) on delete cascade,
  target_player_id uuid references public.players(id) on delete cascade,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Per-room disruption flag. Public boolean (reset each round).
create table if not exists public.room_state (
  room_id int primary key,
  disrupted boolean not null default false
);

-- Role-count configuration (secret-ish; locked to clients, edited via admin API).
create table if not exists public.settings (
  id int primary key default 1,
  spy int not null default 0,
  escort int not null default 0,
  analyst int not null default 0,
  disruptor int not null default 0,
  -- Usage limits. analyst_uses_per_round = max Analyst reveals per round (per
  -- analyst). escort_uses_per_round = max Bodyguard attach attempts per round
  -- (per bodyguard; keeps them from spamming attach to probe the VIPs).
  -- disruptor_uses_per_game = how many rounds each Disruptor may disrupt across
  -- the whole game (capped at round_count by the admin API).
  analyst_uses_per_round int not null default 3,
  escort_uses_per_round int not null default 1,
  disruptor_uses_per_game int not null default 1
);

-- For existing databases created before usage limits were introduced.
alter table public.settings add column if not exists analyst_uses_per_round int not null default 3;
alter table public.settings add column if not exists escort_uses_per_round int not null default 1;
alter table public.settings add column if not exists disruptor_uses_per_game int not null default 1;

-- Singleton game state. Public (round timer, status, winner once revealed).
create table if not exists public.game_state (
  id int primary key default 1,
  status text not null default 'lobby'
    check (status in ('lobby','between_rounds','in_round','ended')),
  current_round int not null default 0,
  round_count int not null default 3,
  round_duration_seconds int not null default 600,
  round_started_at timestamptz,
  round_ends_at timestamptz,
  winner text check (winner in ('red','blue')),
  revealed boolean not null default false
);

-- ---------------------------------------------------------------------------
-- Seed singleton rows
-- ---------------------------------------------------------------------------
insert into public.settings (id) values (1) on conflict (id) do nothing;
insert into public.game_state (id) values (1) on conflict (id) do nothing;
insert into public.room_state (room_id, disrupted)
  values (1, false), (2, false)
  on conflict (room_id) do nothing;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Public tables: allow anonymous SELECT (non-secret data only).
-- Secret tables: RLS enabled with NO policies => clients get nothing.
-- The server uses the service-role key which bypasses RLS entirely.
-- ---------------------------------------------------------------------------
alter table public.players          enable row level security;
alter table public.player_auth      enable row level security;
alter table public.player_secrets   enable row level security;
alter table public.escort_attachments enable row level security;
alter table public.room_state       enable row level security;
alter table public.settings         enable row level security;
alter table public.game_state       enable row level security;

drop policy if exists players_read on public.players;
create policy players_read on public.players for select using (true);

drop policy if exists game_state_read on public.game_state;
create policy game_state_read on public.game_state for select using (true);

drop policy if exists room_state_read on public.room_state;
create policy room_state_read on public.room_state for select using (true);

-- ---------------------------------------------------------------------------
-- Realtime: publish only the non-secret tables.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'players'
  ) then
    alter publication supabase_realtime add table public.players;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'game_state'
  ) then
    alter publication supabase_realtime add table public.game_state;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_state'
  ) then
    alter publication supabase_realtime add table public.room_state;
  end if;
end $$;
