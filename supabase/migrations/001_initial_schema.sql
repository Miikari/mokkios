-- Mökki OS — initial schema
-- Run this in your Supabase SQL editor or via: supabase db push

-- ─── Extensions ──────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ─── Profiles ────────────────────────────────────────────────────────────────
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  role text not null default 'guest' check (role in ('owner','manager','family','guest')),
  created_at timestamptz default now()
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ─── Cottages ────────────────────────────────────────────────────────────────
create table cottages (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid not null references profiles(id) on delete cascade,
  name text not null default '',
  slug text not null unique,
  description text,
  address text not null default '',
  latitude float,
  longitude float,
  door_code text,
  hero_image_url text,
  max_guests int not null default 6,
  created_at timestamptz default now()
);

-- ─── Reservations ────────────────────────────────────────────────────────────
create table reservations (
  id uuid primary key default uuid_generate_v4(),
  cottage_id uuid not null references cottages(id) on delete cascade,
  guest_name text not null,
  guest_email text not null,
  check_in date not null,
  check_out date not null,
  status text not null default 'confirmed'
    check (status in ('pending','confirmed','checked_in','checked_out','cancelled')),
  booking_code char(6) not null,
  notes text,
  created_at timestamptz default now(),
  constraint check_dates check (check_out > check_in)
);

create index on reservations (cottage_id, check_in);
create index on reservations (booking_code);

-- ─── Cottage tips ─────────────────────────────────────────────────────────────
create table cottage_tips (
  id uuid primary key default uuid_generate_v4(),
  cottage_id uuid not null references cottages(id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'info'
    check (category in ('important','info','activity','checkout_task')),
  sort_order int not null default 0,
  created_at timestamptz default now()
);

-- ─── Tasks ───────────────────────────────────────────────────────────────────
create table tasks (
  id uuid primary key default uuid_generate_v4(),
  cottage_id uuid not null references cottages(id) on delete cascade,
  reservation_id uuid references reservations(id) on delete set null,
  title text not null,
  assigned_to uuid references profiles(id) on delete set null,
  status text not null default 'open'
    check (status in ('open','in_progress','done')),
  priority text not null default 'normal'
    check (priority in ('normal','urgent')),
  due_date date,
  created_at timestamptz default now()
);

-- ─── Messages (guest ↔ owner chat) ───────────────────────────────────────────
create table messages (
  id uuid primary key default uuid_generate_v4(),
  reservation_id uuid not null references reservations(id) on delete cascade,
  sender_id uuid references profiles(id) on delete set null,
  sender_name text not null,
  body text not null,
  created_at timestamptz default now()
);

create index on messages (reservation_id, created_at);

-- ─── Notifications ───────────────────────────────────────────────────────────
create table notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text not null,
  type text not null
    check (type in ('checkin','checkout','task_done','new_reservation','message')),
  read boolean not null default false,
  reservation_id uuid references reservations(id) on delete set null,
  created_at timestamptz default now()
);

create index on notifications (user_id, read);

-- ─── Favorite cottages ───────────────────────────────────────────────────────
create table favorite_cottages (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  cottage_id uuid not null references cottages(id) on delete cascade,
  created_at timestamptz default now(),
  unique (user_id, cottage_id)
);

-- ─── Row Level Security ───────────────────────────────────────────────────────
alter table profiles enable row level security;
alter table cottages enable row level security;
alter table reservations enable row level security;
alter table cottage_tips enable row level security;
alter table tasks enable row level security;
alter table messages enable row level security;
alter table notifications enable row level security;
alter table favorite_cottages enable row level security;

-- Profiles: users see/edit only their own
create policy "profiles: own" on profiles for all using (auth.uid() = id);

-- Cottages: owner full access; anyone can read (for guest pages)
create policy "cottages: owner" on cottages for all using (auth.uid() = owner_id);
create policy "cottages: public read" on cottages for select using (true);

-- Reservations: owner of cottage can see/manage all; guests can see by booking code via API
create policy "reservations: owner" on reservations for all
  using (cottage_id in (select id from cottages where owner_id = auth.uid()));

-- Cottage tips: public read, owner writes
create policy "tips: public read" on cottage_tips for select using (true);
create policy "tips: owner write" on cottage_tips for all
  using (cottage_id in (select id from cottages where owner_id = auth.uid()));

-- Tasks: owner only
create policy "tasks: owner" on tasks for all
  using (cottage_id in (select id from cottages where owner_id = auth.uid()));

-- Messages: owner of cottage
create policy "messages: owner" on messages for all
  using (reservation_id in (
    select r.id from reservations r
    join cottages c on c.id = r.cottage_id
    where c.owner_id = auth.uid()
  ));

-- Notifications: own only
create policy "notifs: own" on notifications for all using (auth.uid() = user_id);

-- Favorites: own only
create policy "favs: own" on favorite_cottages for all using (auth.uid() = user_id);
