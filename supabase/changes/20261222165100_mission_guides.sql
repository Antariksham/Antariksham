-- The deployment runner enables RLS and revokes all browser access.
-- Keep the last public snapshot while the next version is in editorial review.
create table public.mission_guides (
  path text primary key,
  draft jsonb not null,
  stage text not null,
  revision integer not null,
  updated_at timestamptz not null,
  updated_by uuid not null,
  published jsonb,
  published_at timestamptz
);
