-- Stufe 4: Einlesen mit Claude
-- Zählt pro Person, wie oft eingelesen wurde, damit niemand (z. B. mit einem
-- verlorenen Handy) unbegrenzt Kosten verursachen kann.

create table public.extraction_usage (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create index extraction_usage_user_time on public.extraction_usage (user_id, created_at desc);

alter table public.extraction_usage enable row level security;

-- Nur lesen, was man selbst verbraucht hat. Schreiben geht nur über use_extraction().
create policy "Eigene Nutzung lesen" on public.extraction_usage for select to authenticated
  using (user_id = (select auth.uid()));

-- Prüft die Grenze und zählt in einem Schritt. true = darf einlesen.
create function public.use_extraction(p_per_minute int, p_per_day int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then return false; end if;
  -- Gleichzeitige Anfragen derselben Person nacheinander prüfen.
  perform pg_advisory_xact_lock(hashtext(v_uid::text));

  if (select count(*) from public.extraction_usage where user_id = v_uid and created_at > now() - interval '1 minute') >= least(p_per_minute, 10)
     or (select count(*) from public.extraction_usage where user_id = v_uid and created_at > now() - interval '1 day') >= least(p_per_day, 200) then
    return false;
  end if;

  insert into public.extraction_usage (user_id) values (v_uid);
  delete from public.extraction_usage where user_id = v_uid and created_at < now() - interval '7 days';
  return true;
end;
$$;

revoke execute on function public.use_extraction(int, int) from public, anon;
grant  execute on function public.use_extraction(int, int) to authenticated;
