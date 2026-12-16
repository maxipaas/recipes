-- Stufe 3: Einkaufslisten
-- Eine feste Lebensmittelliste pro Haushalt (Ziel des Plus-Knopfs) plus eigene Listen.
-- Mengen werden nicht als fertige Summe gespeichert, sondern als Beiträge:
-- pro Rezept auf der Liste und von Hand. Angezeigt wird die Summe.

create table public.shopping_list (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null default public.my_household_id() references public.household (id) on delete cascade,
  name          text not null check (char_length(trim(name)) between 1 and 40),
  kind          text not null default 'custom' check (kind in ('lebensmittel', 'custom')),
  position      int  not null default 100,
  created_at    timestamptz not null default now(),
  unique (id, household_id)
);

-- Genau eine Lebensmittelliste pro Haushalt.
create unique index shopping_list_one_lebensmittel on public.shopping_list (household_id) where kind = 'lebensmittel';

-- Welche Rezepte mit wie vielen Portionen auf der Lebensmittelliste liegen (Quelle fürs Dropdown).
create table public.list_recipe (
  id            uuid primary key default gen_random_uuid(),
  list_id       uuid not null,
  household_id  uuid not null,
  recipe_id     uuid references public.recipe (id) on delete set null,
  recipe_title  text not null,               -- bleibt lesbar, falls das Rezept gelöscht wird
  servings      int  not null check (servings between 1 and 999),
  added_by      uuid default auth.uid() references auth.users (id) on delete set null,
  added_at      timestamptz not null default now(),
  unique (id, list_id),
  foreign key (list_id, household_id) references public.shopping_list (id, household_id) on delete cascade
);

create unique index list_recipe_once on public.list_recipe (list_id, recipe_id) where recipe_id is not null;

create table public.shopping_item (
  id            uuid primary key default gen_random_uuid(),
  list_id       uuid not null,
  household_id  uuid not null,
  name          text not null check (char_length(trim(name)) between 1 and 120),
  name_key      text not null,               -- klein geschrieben, zum Zusammenfassen
  unit          text check (char_length(unit) <= 20),  -- Grundeinheit: g statt kg, ml statt l
  aisle         text not null default 'sonstiges',
  checked       boolean not null default false,
  checked_by    uuid references auth.users (id) on delete set null,
  checked_at    timestamptz,
  created_at    timestamptz not null default now(),
  unique (id, list_id),
  foreign key (list_id, household_id) references public.shopping_list (id, household_id) on delete cascade
);

-- Gleiche Zutat mit gleicher Einheit = eine Zeile.
create unique index shopping_item_merge on public.shopping_item (list_id, name_key, (coalesce(unit, '')));

create table public.item_contribution (
  id              uuid primary key default gen_random_uuid(),
  item_id         uuid not null,
  list_id         uuid not null,
  household_id    uuid not null,
  list_recipe_id  uuid,                      -- null = von Hand
  amount          numeric check (amount > -100000 and amount < 1000000),
  created_by      uuid default auth.uid() references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  foreign key (item_id, list_id)        references public.shopping_item (id, list_id) on delete cascade,
  foreign key (list_recipe_id, list_id) references public.list_recipe (id, list_id)   on delete cascade,
  foreign key (list_id, household_id)   references public.shopping_list (id, household_id) on delete cascade
);

create unique index item_contribution_per_recipe on public.item_contribution (item_id, list_recipe_id) where list_recipe_id is not null;
create index item_contribution_item on public.item_contribution (item_id);

-- ── RLS ─────────────────────────────────────────────────────────────────────

alter table public.shopping_list     enable row level security;
alter table public.list_recipe       enable row level security;
alter table public.shopping_item     enable row level security;
alter table public.item_contribution enable row level security;

create policy "Listen lesen" on public.shopping_list for select to authenticated
  using (household_id = (select public.my_household_id()));
create policy "Eigene Liste anlegen" on public.shopping_list for insert to authenticated
  with check (household_id = (select public.my_household_id()) and kind = 'custom');
create policy "Liste umbenennen" on public.shopping_list for update to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));
-- Die Lebensmittelliste lässt sich nicht löschen.
create policy "Eigene Liste löschen" on public.shopping_list for delete to authenticated
  using (household_id = (select public.my_household_id()) and kind = 'custom');

create policy "Rezepte auf der Liste" on public.list_recipe for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (
    household_id = (select public.my_household_id())
    and exists (select 1 from public.shopping_list l where l.id = list_id and l.kind = 'lebensmittel')
  );

create policy "Einträge" on public.shopping_item for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));

create policy "Beiträge" on public.item_contribution for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));

-- ── Lebensmittelliste für jeden Haushalt ────────────────────────────────────

insert into public.shopping_list (household_id, name, kind, position)
select id, 'Lebensmittel', 'lebensmittel', 0 from public.household
on conflict do nothing;

create or replace function public.create_household(p_name text, p_display_name text)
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
  perform public.seed_categories(v_id);
  insert into public.shopping_list (household_id, name, kind, position) values (v_id, 'Lebensmittel', 'lebensmittel', 0);
  return v_id;
end;
$$;

-- ── Gemerkte Gänge: einmal von Hand geändert, gilt künftig für diese Zutat ──

create table public.aisle_choice (
  household_id  uuid not null default public.my_household_id() references public.household (id) on delete cascade,
  name_key      text not null check (char_length(name_key) <= 120),
  aisle         text not null check (char_length(aisle) <= 30),
  primary key (household_id, name_key)
);
alter table public.aisle_choice enable row level security;
create policy "Gemerkte Gänge" on public.aisle_choice for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));

-- ── Hilfsfunktion: Eintrag finden oder anlegen ──────────────────────────────
-- War der Eintrag schon abgehakt (gekauft), zählt nur noch der neue Bedarf.

create function public.upsert_shopping_item(p_list uuid, p_household uuid, p_name text, p_unit text, p_aisle text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id      uuid;
  v_checked boolean;
begin
  insert into public.shopping_item (list_id, household_id, name, name_key, unit, aisle)
  values (p_list, p_household, trim(p_name), lower(trim(p_name)), nullif(trim(p_unit), ''), coalesce(nullif(p_aisle, ''), 'sonstiges'))
  on conflict (list_id, name_key, (coalesce(unit, '')))
    do update set name = public.shopping_item.name
  returning id, checked into v_id, v_checked;

  if v_checked then
    delete from public.item_contribution where item_id = v_id;
    update public.shopping_item set checked = false, checked_by = null, checked_at = null where id = v_id;
  end if;
  return v_id;
end;
$$;

-- ── Rezept auf die Lebensmittelliste ────────────────────────────────────────
-- p_items: [{name, amount, unit, aisle}], Mengen schon für p_servings und in Grundeinheit.
-- Liegt das Rezept schon auf der Liste, kommen die Portionen dazu.

create function public.add_recipe_to_list(p_recipe_id uuid, p_servings int, p_items jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_hh    uuid := public.my_household_id();
  v_list  uuid;
  v_title text;
  v_lr    uuid;
  v_item  uuid;
  v_amt   numeric;
  e       jsonb;
begin
  if v_hh is null then raise exception 'Kein Haushalt'; end if;
  select id into v_list from public.shopping_list where household_id = v_hh and kind = 'lebensmittel';
  select title into v_title from public.recipe where id = p_recipe_id and household_id = v_hh;
  if v_title is null then raise exception 'Rezept nicht gefunden'; end if;

  insert into public.list_recipe (list_id, household_id, recipe_id, recipe_title, servings)
  values (v_list, v_hh, p_recipe_id, v_title, p_servings)
  on conflict (list_id, recipe_id) where recipe_id is not null
    do update set servings = public.list_recipe.servings + excluded.servings, recipe_title = excluded.recipe_title
  returning id into v_lr;

  for e in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    continue when trim(coalesce(e->>'name', '')) = '';
    v_item := public.upsert_shopping_item(v_list, v_hh, e->>'name', e->>'unit', e->>'aisle');
    v_amt := (e->>'amount')::numeric;
    insert into public.item_contribution (item_id, list_id, household_id, list_recipe_id, amount)
    values (v_item, v_list, v_hh, v_lr, v_amt)
    on conflict (item_id, list_recipe_id) where list_recipe_id is not null
      do update set amount = case
        when excluded.amount is null then public.item_contribution.amount
        else coalesce(public.item_contribution.amount, 0) + excluded.amount
      end;
  end loop;

  return v_lr;
end;
$$;

-- ── Rezept von der Liste nehmen ─────────────────────────────────────────────
-- Nimmt seine Beiträge weg, auch von abgehakten Einträgen. Einträge ohne
-- übrigen Bedarf verschwinden; Handeinträge und andere Rezepte bleiben.

create function public.remove_recipe_from_list(p_list_recipe_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_list uuid;
begin
  delete from public.list_recipe where id = p_list_recipe_id returning list_id into v_list;
  if v_list is null then return; end if;
  perform public.cleanup_list(v_list);
end;
$$;

create function public.cleanup_list(p_list uuid)
returns void
language sql
set search_path = ''
as $$
  delete from public.shopping_item i
  where i.list_id = p_list
    -- kein Rezept braucht es mehr ...
    and not exists (select 1 from public.item_contribution c where c.item_id = i.id and c.list_recipe_id is not null)
    -- ... kein Handeintrag ohne Menge ("Spülmittel") ...
    and not exists (select 1 from public.item_contribution c where c.item_id = i.id and c.amount is null)
    -- ... und von Hand bleibt keine positive Menge übrig.
    and coalesce((select sum(c.amount) from public.item_contribution c where c.item_id = i.id), 0) <= 0
$$;


-- ── Von Hand hinzufügen ─────────────────────────────────────────────────────

create function public.add_manual_item(p_list_id uuid, p_name text, p_amount numeric, p_unit text, p_aisle text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_hh   uuid := public.my_household_id();
  v_item uuid;
begin
  if not exists (select 1 from public.shopping_list where id = p_list_id and household_id = v_hh) then
    raise exception 'Liste nicht gefunden';
  end if;
  v_item := public.upsert_shopping_item(p_list_id, v_hh, p_name, p_unit, p_aisle);
  insert into public.item_contribution (item_id, list_id, household_id, list_recipe_id, amount)
  values (v_item, p_list_id, v_hh, null, p_amount);
  return v_item;
end;
$$;

-- ── Menge eines Eintrags ändern ─────────────────────────────────────────────
-- Die Rezept-Beiträge bleiben, damit das Entfernen eines Rezepts weiter stimmt.
-- Der Handanteil wird so gesetzt, dass die Summe der gewünschten Menge entspricht.

create function public.set_item_amount(p_item_id uuid, p_amount numeric)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_item   public.shopping_item;
  v_recipe numeric;
  v_has_recipe boolean;
begin
  select * into v_item from public.shopping_item where id = p_item_id and household_id = public.my_household_id();
  if not found then raise exception 'Eintrag nicht gefunden'; end if;

  select coalesce(sum(amount), 0), count(*) > 0 into v_recipe, v_has_recipe
  from public.item_contribution where item_id = p_item_id and list_recipe_id is not null;

  delete from public.item_contribution where item_id = p_item_id and list_recipe_id is null;

  if p_amount is null then
    if not v_has_recipe then
      insert into public.item_contribution (item_id, list_id, household_id, amount)
      values (p_item_id, v_item.list_id, v_item.household_id, null);
    end if;
  elsif p_amount - v_recipe <> 0 then
    insert into public.item_contribution (item_id, list_id, household_id, amount)
    values (p_item_id, v_item.list_id, v_item.household_id, p_amount - v_recipe);
  end if;
end;
$$;

-- ── Erledigte löschen ───────────────────────────────────────────────────────
-- Danach verschwinden auch Rezepte aus dem Dropdown, von denen nichts mehr übrig ist.

create function public.clear_checked(p_list_id uuid)
returns void
language sql
set search_path = ''
as $$
  delete from public.shopping_item where list_id = p_list_id and checked;
  delete from public.list_recipe r where r.list_id = p_list_id
    and not exists (select 1 from public.item_contribution c where c.list_recipe_id = r.id);
$$;

-- Hilfsfunktionen laufen mit den Rechten des Aufrufers (RLS greift), dürfen aber nur angemeldet genutzt werden.
revoke execute on function public.upsert_shopping_item(uuid, uuid, text, text, text)     from public, anon;
revoke execute on function public.cleanup_list(uuid)                                      from public, anon;
revoke execute on function public.clear_checked(uuid)                                     from public, anon;
grant  execute on function public.upsert_shopping_item(uuid, uuid, text, text, text)      to authenticated;
grant  execute on function public.cleanup_list(uuid)                                      to authenticated;
grant  execute on function public.clear_checked(uuid)                                     to authenticated;
revoke execute on function public.add_recipe_to_list(uuid, int, jsonb)                   from public, anon;
revoke execute on function public.remove_recipe_from_list(uuid)                           from public, anon;
revoke execute on function public.add_manual_item(uuid, text, numeric, text, text)        from public, anon;
revoke execute on function public.set_item_amount(uuid, numeric)                          from public, anon;
grant  execute on function public.add_recipe_to_list(uuid, int, jsonb)                    to authenticated;
grant  execute on function public.remove_recipe_from_list(uuid)                           to authenticated;
grant  execute on function public.add_manual_item(uuid, text, numeric, text, text)        to authenticated;
grant  execute on function public.set_item_amount(uuid, numeric)                          to authenticated;

-- ── Live-Abgleich zwischen den Handys ───────────────────────────────────────

alter publication supabase_realtime add table public.shopping_list, public.list_recipe, public.shopping_item, public.item_contribution;
