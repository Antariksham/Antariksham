-- Private, first-party counts. The deployment runner enables RLS and revokes
-- browser access. Each ID identifies a single event, never a visitor or session.
create table public.mission_events (
  id uuid primary key,
  created_at timestamptz not null,
  path text not null,
  action text not null,
  source text not null
);
