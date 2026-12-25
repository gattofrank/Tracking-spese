-- Le mie spese: tabelle e regole di accesso (ognuno vede solo i propri dati)
create table if not exists public.movimenti (
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  id         bigint      not null,
  data       date        not null,
  bucket     text        not null,
  sub        text        not null,
  dettaglio  text        not null default '',
  valore     numeric(12,2) not null check (valore >= 0),
  verificato boolean     not null default false,
  in_saldo   boolean     not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists movimenti_user_data_idx on public.movimenti (user_id, data);
create table if not exists public.impostazioni (
  user_id    uuid        primary key default auth.uid() references auth.users(id) on delete cascade,
  config     jsonb       not null,
  updated_at timestamptz not null default now()
);
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists movimenti_updated_at on public.movimenti;
create trigger movimenti_updated_at before update on public.movimenti for each row execute function public.set_updated_at();
drop trigger if exists impostazioni_updated_at on public.impostazioni;
create trigger impostazioni_updated_at before update on public.impostazioni for each row execute function public.set_updated_at();
alter table public.movimenti    enable row level security;
alter table public.impostazioni enable row level security;
revoke all on public.movimenti    from anon;
revoke all on public.impostazioni from anon;
drop policy if exists "movimenti solo propri" on public.movimenti;
create policy "movimenti solo propri" on public.movimenti for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "impostazioni solo proprie" on public.impostazioni;
create policy "impostazioni solo proprie" on public.impostazioni for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
