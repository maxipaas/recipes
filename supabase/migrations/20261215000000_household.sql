-- Stufe 0: Haushalt, Mitglieder, Einladungen
-- Alle Daten der App hängen später an household_id. RLS ist auf jeder Tabelle an.

-- ── Tabellen ────────────────────────────────────────────────────────────────

create table public.household (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  created_at  timestamptz not null default now()
);

create table public.household_member (
  household_id  uuid not null references public.household (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 1 and 30),
  joined_at     timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- Jeder Nutzer gehört zu genau einem Haushalt.
create unique index household_member_one_per_user on public.household_member (user_id);

create table public.household_invite (
  token         uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.household (id) on delete cascade,
  created_by    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null default now() + interval '7 days',
  used_by       uuid references auth.users (id) on delete set null,
  used_at       timestamptz
);

create index household_invite_household on public.household_invite (household_id);

alter table public.household        enable row level security;
alter table public.household_member enable row level security;
alter table public.household_invite enable row level security;

-- ── Hilfsfunktion für RLS ───────────────────────────────────────────────────

-- security definer, damit die Regel auf household_member sich nicht selbst aufruft.
create function public.my_household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id from public.household_member where user_id = (select auth.uid())
$$;

-- ── Regeln ──────────────────────────────────────────────────────────────────
-- Anlegen von Haushalt und Mitgliedschaft nur über die Funktionen unten.

create policy "Haushalt lesen" on public.household
  for select to authenticated using (id = (select public.my_household_id()));

create policy "Haushalt umbenennen" on public.household
  for update to authenticated
  using (id = (select public.my_household_id()))
  with check (id = (select public.my_household_id()));

create policy "Mitglieder lesen" on public.household_member
  for select to authenticated using (household_id = (select public.my_household_id()));

create policy "Eigenen Namen ändern" on public.household_member
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and household_id = (select public.my_household_id()));

create policy "Einladungen lesen" on public.household_invite
  for select to authenticated using (household_id = (select public.my_household_id()));

create policy "Einladung erstellen" on public.household_invite
  for insert to authenticated
  with check (
    household_id = (select public.my_household_id())
    and created_by = (select auth.uid())
    and used_by is null and used_at is null
    and expires_at <= now() + interval '7 days'
  );

create policy "Einladung zurückziehen" on public.household_invite
  for delete to authenticated using (household_id = (select public.my_household_id()));

-- ── Funktionen ──────────────────────────────────────────────────────────────

create function public.create_household(p_name text, p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id  uuid;
begin
  if v_uid is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from public.household_member where user_id = v_uid) then
    raise exception 'Du bist schon in einem Haushalt';
  end if;

  insert into public.household (name) values (trim(p_name)) returning id into v_id;
  insert into public.household_member (household_id, user_id, display_name)
    values (v_id, v_uid, trim(p_display_name));
  return v_id;
end;
$$;

-- Zeigt vor dem Beitreten, zu welchem Haushalt die Einladung gehört.
create function public.invite_info(p_token uuid)
returns table (household_name text, valid boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select h.name, (i.used_at is null and i.expires_at > now())
  from public.household_invite i
  join public.household h on h.id = i.household_id
  where i.token = p_token and auth.uid() is not null
$$;

create function public.accept_invite(p_token uuid, p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_invite public.household_invite;
begin
  if v_uid is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from public.household_member where user_id = v_uid) then
    raise exception 'Du bist schon in einem Haushalt';
  end if;

  select * into v_invite from public.household_invite where token = p_token for update;
  if not found then raise exception 'Einladung nicht gefunden'; end if;
  if v_invite.used_at is not null then raise exception 'Einladung wurde schon benutzt'; end if;
  if v_invite.expires_at <= now() then raise exception 'Einladung ist abgelaufen'; end if;

  insert into public.household_member (household_id, user_id, display_name)
    values (v_invite.household_id, v_uid, trim(p_display_name));
  update public.household_invite set used_by = v_uid, used_at = now() where token = p_token;
  return v_invite.household_id;
end;
$$;

-- Nur angemeldete Nutzer dürfen die Funktionen aufrufen.
revoke execute on function public.my_household_id()             from public, anon;
revoke execute on function public.create_household(text, text)  from public, anon;
revoke execute on function public.invite_info(uuid)             from public, anon;
revoke execute on function public.accept_invite(uuid, text)     from public, anon;
grant  execute on function public.my_household_id()             to authenticated;
grant  execute on function public.create_household(text, text)  to authenticated;
grant  execute on function public.invite_info(uuid)             to authenticated;
grant  execute on function public.accept_invite(uuid, text)     to authenticated;
