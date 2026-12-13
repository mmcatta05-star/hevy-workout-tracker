-- ============================================================================
-- HEVYTRACK - Schema Supabase per Amici & Condivisione
-- Esegui tutto in: Supabase Dashboard → SQL Editor → New query → Run
-- ============================================================================

-- 1. PROFILI (uno per utente autenticato)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text check (char_length(display_name) <= 40),
  created_at timestamptz not null default now()
);

-- 2. AMICIZIE (richiesta → accettata)
create table if not exists public.friendships (
  id bigint generated always as identity primary key,
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  unique (requester, addressee),
  check (requester <> addressee)
);

-- 3. ELEMENTI CONDIVISI (schede e allenamenti pubblicati per gli amici)
create table if not exists public.shared_items (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('routine', 'workout')),
  title text not null check (char_length(title) <= 140),
  payload jsonb not null check (pg_column_size(payload) < 64000),
  created_at timestamptz not null default now()
);
create index if not exists shared_items_owner_created_idx on public.shared_items (owner, created_at desc);

-- Funzione di supporto: due utenti sono amici (amicizia accettata in qualunque direzione)?
create or replace function public.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.shared_items enable row level security;

-- Profili: gli utenti autenticati possono cercare username; ognuno modifica solo il proprio
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Amicizie: visibili solo ai due interessati
create policy "friendships_select_party" on public.friendships
  for select to authenticated using (auth.uid() in (requester, addressee));
-- Si possono solo INVIARE richieste a proprio nome, sempre in stato pending
create policy "friendships_insert_request" on public.friendships
  for insert to authenticated with check (requester = auth.uid() and status = 'pending');
-- Solo il destinatario può accettare
create policy "friendships_update_accept" on public.friendships
  for update to authenticated using (addressee = auth.uid()) with check (addressee = auth.uid() and status = 'accepted');
-- Entrambi possono rifiutare / rimuovere l'amicizia
create policy "friendships_delete_party" on public.friendships
  for delete to authenticated using (auth.uid() in (requester, addressee));

-- Elementi condivisi: li vedi se sono tuoi o di un amico; pubblichi/elimini solo i tuoi
create policy "shared_select_own_or_friends" on public.shared_items
  for select to authenticated using (owner = auth.uid() or public.are_friends(owner, auth.uid()));
create policy "shared_insert_own" on public.shared_items
  for insert to authenticated with check (owner = auth.uid());
create policy "shared_delete_own" on public.shared_items
  for delete to authenticated using (owner = auth.uid());

-- ============================================================================
-- PERMESSI (necessari sui progetti dove le nuove tabelle non sono esposte in automatico)
-- Solo gli utenti autenticati accedono; le policy RLS sopra decidono cosa vedono.
-- ============================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.friendships, public.shared_items to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.are_friends(uuid, uuid) to authenticated;
