-- Migration 002: checklist templates
-- Run in Supabase SQL Editor

create table checklist_templates (
  id uuid primary key default uuid_generate_v4(),
  cottage_id uuid not null references cottages(id) on delete cascade,
  title text not null,
  list_type text not null check (list_type in ('checkin', 'checkout')),
  sort_order int not null default 0,
  created_at timestamptz default now()
);

create index on checklist_templates (cottage_id, list_type, sort_order);

-- RLS: public read (guests need it), owner writes
alter table checklist_templates enable row level security;

create policy "checklist_templates: public read"
  on checklist_templates for select using (true);

create policy "checklist_templates: owner write"
  on checklist_templates for all
  using (cottage_id in (
    select id from cottages where owner_id = auth.uid()
  ));

-- Track guest checklist completions
create table checklist_completions (
  id uuid primary key default uuid_generate_v4(),
  reservation_id uuid not null references reservations(id) on delete cascade,
  list_type text not null check (list_type in ('checkin', 'checkout')),
  completed_count int not null default 0,
  total_count int not null default 0,
  confirmed_at timestamptz default now(),
  unique (reservation_id, list_type)
);

alter table checklist_completions enable row level security;

-- Anyone can insert (guests confirming) — owner can read via cottage join
create policy "completions: insert open"
  on checklist_completions for insert with check (true);

create policy "completions: owner read"
  on checklist_completions for select
  using (reservation_id in (
    select r.id from reservations r
    join cottages c on c.id = r.cottage_id
    where c.owner_id = auth.uid()
  ));