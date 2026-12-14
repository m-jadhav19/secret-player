create table if not exists secrets (
  id bigserial primary key,
  player_id text not null,
  kind text not null check (kind in ('daily', 'session')),
  puzzle_date date,
  session_id text,
  created_at timestamptz not null default now()
);

create unique index if not exists secrets_daily_date_uidx
  on secrets (puzzle_date)
  where kind = 'daily';

create unique index if not exists secrets_session_id_uidx
  on secrets (session_id)
  where kind = 'session';

create index if not exists secrets_player_created_idx
  on secrets (player_id, created_at desc);

create index if not exists secrets_created_at_idx
  on secrets (created_at desc);
