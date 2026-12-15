-- Stufe 1: Rezepte, Zutaten, Kategorien, Favoriten, Fotos
-- Alles gehört einem Haushalt. RLS: nur der eigene Haushalt, für alle Mitglieder gleich.

-- ── Rezepte ─────────────────────────────────────────────────────────────────

create table public.recipe (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null default public.my_household_id() references public.household (id) on delete cascade,
  title         text not null check (char_length(trim(title)) between 1 and 120),
  servings      int  not null default 2 check (servings between 1 and 99),
  image_path    text check (char_length(image_path) <= 200),
  -- Nur normale Webadressen, damit keine javascript:- oder data:-Links gespeichert werden.
  source_url    text check (source_url is null or (source_url ~* '^https?://[^[:space:]]+$' and char_length(source_url) <= 2000)),
  prep_min      int check (prep_min between 0 and 1440),
  cook_min      int check (cook_min between 0 and 1440),
  rest_min      int check (rest_min between 0 and 10080),
  oven_temp     int check (oven_temp between 30 and 300),
  oven_mode     text check (oven_mode in ('ober_unterhitze', 'umluft', 'grill')),
  oven_rack     text check (oven_rack in ('unten', 'mitte', 'oben')),
  oven_min      int check (oven_min between 0 and 1440),
  steps         text[] not null default '{}' check (cardinality(steps) <= 60),
  is_favorite   boolean not null default false,   -- gemeinsam für den ganzen Haushalt
  created_by    uuid default auth.uid() references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, household_id)
);

create index recipe_household on public.recipe (household_id);

create table public.recipe_ingredient (
  id            uuid primary key default gen_random_uuid(),
  recipe_id     uuid not null,
  household_id  uuid not null,
  position      int  not null,
  name          text not null check (char_length(trim(name)) between 1 and 120),
  amount        numeric check (amount > 0 and amount < 100000),
  unit          text check (char_length(unit) <= 20),
  note          text check (char_length(note) <= 120),
  foreign key (recipe_id, household_id) references public.recipe (id, household_id) on delete cascade
);

create index recipe_ingredient_recipe on public.recipe_ingredient (recipe_id);

-- ── Kategorien ──────────────────────────────────────────────────────────────

create table public.category (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null default public.my_household_id() references public.household (id) on delete cascade,
  name          text not null check (char_length(trim(name)) between 1 and 30),
  position      int  not null default 100,
  unique (id, household_id)
);

create unique index category_name_unique on public.category (household_id, lower(name));

create table public.recipe_category (
  recipe_id     uuid not null,
  category_id   uuid not null,
  household_id  uuid not null,
  primary key (recipe_id, category_id),
  foreign key (recipe_id, household_id)   references public.recipe (id, household_id)   on delete cascade,
  foreign key (category_id, household_id) references public.category (id, household_id) on delete cascade
);

create index recipe_category_category on public.recipe_category (category_id);

-- ── RLS ─────────────────────────────────────────────────────────────────────

alter table public.recipe            enable row level security;
alter table public.recipe_ingredient enable row level security;
alter table public.category          enable row level security;
alter table public.recipe_category   enable row level security;

create policy "Eigener Haushalt" on public.recipe for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));

create policy "Eigener Haushalt" on public.recipe_ingredient for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));

create policy "Eigener Haushalt" on public.category for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));

create policy "Eigener Haushalt" on public.recipe_category for all to authenticated
  using (household_id = (select public.my_household_id()))
  with check (household_id = (select public.my_household_id()));

-- ── updated_at ──────────────────────────────────────────────────────────────

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger recipe_touch before update on public.recipe
  for each row execute function public.touch_updated_at();

-- ── Standard-Kategorien ─────────────────────────────────────────────────────

create function public.seed_categories(p_household uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.category (household_id, name, position)
  select p_household, c.name, c.pos
  from (values ('Frühstück', 1), ('Hauptgericht', 2), ('Backen', 3), ('Dessert', 4),
               ('Snack', 5), ('Schnell', 6), ('Vegetarisch', 7)) as c(name, pos)
  on conflict do nothing
$$;

revoke execute on function public.seed_categories(uuid) from public, anon, authenticated;

-- Bestehende Haushalte bekommen die Standard-Kategorien jetzt ...
select public.seed_categories(id) from public.household;

-- ... neue beim Anlegen.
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
  return v_id;
end;
$$;

-- ── Rezept speichern (in einem Schritt, damit nie ein halbes Rezept entsteht) ─

-- security invoker: Die RLS-Regeln gelten wie bei jedem anderen Zugriff.
create function public.save_recipe(p jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_hh uuid := public.my_household_id();
  v_id uuid := nullif(p->>'id', '')::uuid;
  v_steps text[] := array(
    select trim(s) from jsonb_array_elements_text(coalesce(p->'steps', '[]'::jsonb)) as s
    where trim(s) <> ''
  );
begin
  if v_hh is null then raise exception 'Kein Haushalt'; end if;

  if v_id is null then
    insert into public.recipe (household_id, title, servings, image_path, source_url,
      prep_min, cook_min, rest_min, oven_temp, oven_mode, oven_rack, oven_min, steps)
    values (v_hh, trim(p->>'title'), (p->>'servings')::int, p->>'image_path', nullif(trim(p->>'source_url'), ''),
      (p->>'prep_min')::int, (p->>'cook_min')::int, (p->>'rest_min')::int,
      (p->>'oven_temp')::int, p->>'oven_mode', p->>'oven_rack', (p->>'oven_min')::int, v_steps)
    returning id into v_id;
  else
    update public.recipe set
      title = trim(p->>'title'), servings = (p->>'servings')::int, image_path = p->>'image_path',
      source_url = nullif(trim(p->>'source_url'), ''),
      prep_min = (p->>'prep_min')::int, cook_min = (p->>'cook_min')::int, rest_min = (p->>'rest_min')::int,
      oven_temp = (p->>'oven_temp')::int, oven_mode = p->>'oven_mode', oven_rack = p->>'oven_rack',
      oven_min = (p->>'oven_min')::int, steps = v_steps
    where id = v_id and household_id = v_hh;
    if not found then raise exception 'Rezept nicht gefunden'; end if;
    delete from public.recipe_ingredient where recipe_id = v_id;
    delete from public.recipe_category where recipe_id = v_id;
  end if;

  insert into public.recipe_ingredient (recipe_id, household_id, position, name, amount, unit, note)
  select v_id, v_hh, (i.ord - 1)::int, trim(i.e->>'name'), (i.e->>'amount')::numeric,
         nullif(trim(i.e->>'unit'), ''), nullif(trim(i.e->>'note'), '')
  from jsonb_array_elements(coalesce(p->'ingredients', '[]'::jsonb)) with ordinality as i(e, ord)
  where trim(coalesce(i.e->>'name', '')) <> '';

  insert into public.recipe_category (recipe_id, category_id, household_id)
  select v_id, c::uuid, v_hh
  from jsonb_array_elements_text(coalesce(p->'category_ids', '[]'::jsonb)) as c;

  return v_id;
end;
$$;

revoke execute on function public.save_recipe(jsonb) from public, anon;
grant  execute on function public.save_recipe(jsonb) to authenticated;

-- ── Fotos ───────────────────────────────────────────────────────────────────
-- Privater Speicher. Pfad: <household_id>/<datei>. Nur der eigene Haushalt.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Rezeptfotos lesen" on storage.objects for select to authenticated
  using (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = (select public.my_household_id())::text);

create policy "Rezeptfotos hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = (select public.my_household_id())::text);

create policy "Rezeptfotos ändern" on storage.objects for update to authenticated
  using (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = (select public.my_household_id())::text);

create policy "Rezeptfotos löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = (select public.my_household_id())::text);
