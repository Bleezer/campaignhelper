-- Kampánytérkép: táblák, jogosultságok, képtároló.
-- Alapelv: csak az lát bármit, akinek van sora a profil táblában.

-- ---------- Belső séma: az API-n keresztül nem érhető el ----------
create schema priv;
revoke all on schema priv from public;
grant usage on schema priv to authenticated;

-- A csapat. Csak az itt felsorolt címekhez jön létre profil.
create table priv.tag_lista (
  email text primary key,
  nev   text not null,
  dm    boolean not null default false
);
alter table priv.tag_lista enable row level security;
insert into priv.tag_lista (email, nev, dm) values
  ('dm@morticollis.example',     'DM',     true),
  ('lucien@morticollis.example', 'Lucien', true),   -- csak a fejlesztés idejére DM
  ('erdinn@morticollis.example', 'Erdinn', false),
  ('lothar@morticollis.example', 'Lothar', false),
  ('wagon@morticollis.example',  'Wagon',  false);

-- ---------- Táblák ----------
create table public.profil (
  id  uuid primary key references auth.users on delete cascade,
  nev text not null unique,
  dm  boolean not null default false
);

create table public.terkep (
  id         text primary key,             -- 'domain', 'torgazlo'
  nev        text not null,
  kep        text,
  szelesseg  int not null,
  magassag   int not null,
  utak       jsonb not null default '[]',
  verzio     int not null default 1,
  modosito   uuid references public.profil on delete set null,
  modositva  timestamptz not null default now()
);

create table public.hely (
  id         text primary key,
  terkep_id  text not null references public.terkep,
  sor        int not null default 0,
  nev        text not null check (length(nev) between 1 and 120),
  alcim      text,
  x          int not null,
  y          int not null,
  magas      real not null default 0,
  nagy       boolean not null default false,
  terulet    boolean not null default false,
  ceh        boolean not null default false,
  allapot    text check (allapot in ('jartunk','hallottunk','ismeretlen')),
  sugar      int,
  altterkep  text references public.terkep,  -- ha a helynek saját térképe van
  kep        text,
  link       jsonb,
  leiras     text not null default '',
  verzio     int not null default 1,
  modosito   uuid references public.profil on delete set null,
  modositva  timestamptz not null default now()
);

create table public.npc (
  id         text primary key,
  hely_id    text references public.hely on delete set null,
  sor        int not null default 0,
  nev        text not null check (length(nev) between 1 and 120),
  kep        text,
  leiras     text not null default '',
  verzio     int not null default 1,
  modosito   uuid references public.profil on delete set null,
  modositva  timestamptz not null default now()
);

create table public.cikk (
  id         text primary key,
  csoport    text not null,
  sor        int not null default 0,
  cim        text not null,
  kep        text,
  nagy       boolean not null default false,
  szoveg     text not null default '',
  tabla      jsonb,
  verzio     int not null default 1,
  modosito   uuid references public.profil on delete set null,
  modositva  timestamptz not null default now()
);

create table public.jegyzet (
  id         uuid primary key default gen_random_uuid(),
  fajta      text not null check (fajta in ('dm','kozos','sajat')),
  -- pontosan egy célpont: hely, NPC vagy egy pont valamelyik térképen (gombostű)
  hely_id    text references public.hely on delete cascade,
  npc_id     text references public.npc on delete cascade,
  terkep_id  text references public.terkep on delete cascade,
  x          int,
  y          int,
  cim        text check (length(cim) <= 80),
  szoveg     text check (length(szoveg) <= 10000),
  titok      text check (length(titok) <= 60000),   -- DM: a böngészőben titkosítva
  szerzo     uuid references public.profil on delete set null,
  letrehozva timestamptz not null default now(),
  verzio     int not null default 1,
  modosito   uuid references public.profil on delete set null,
  modositva  timestamptz not null default now(),
  torolve    timestamptz,
  constraint egy_celpont check (num_nonnulls(hely_id, npc_id, terkep_id) = 1),
  constraint pont_helye  check ((terkep_id is null and x is null and y is null) or (terkep_id is not null and x is not null and y is not null)),
  -- DM-jegyzet nyílt szöveggel nem menthető
  constraint tartalom    check (case when fajta = 'dm' then titok is not null and cim is null and szoveg is null
                                     else titok is null and coalesce(cim, szoveg) is not null end)
);

-- Korábbi változatok
create table public.naplo (
  id      bigint generated always as identity primary key,
  tabla   text not null,
  sor_id  text not null,
  fajta   text,          -- jegyzetnél: a régi változat fajtája dönti el, ki láthatja
  szerzo  uuid,
  regi    jsonb not null,
  ki      uuid,
  mikor   timestamptz not null default now()
);

-- A DM titkosító kulcsa, a DM jelszavával becsomagolva. A jelszó sehol nincs tárolva.
create table public.dm_kulcs (
  id        int primary key default 1 check (id = 1),
  so        text not null,
  korok     int not null check (korok >= 100000),
  csomag    text not null,
  verzio    int not null default 1,
  modosito  uuid references public.profil on delete set null,
  modositva timestamptz not null default now()
);

create index on public.hely (terkep_id);
create index on public.hely (altterkep);
create index on public.npc (hely_id);
create index on public.jegyzet (hely_id);
create index on public.jegyzet (npc_id);
create index on public.jegyzet (terkep_id);
create index on public.jegyzet (szerzo);
create index on public.naplo (tabla, sor_id, id desc);

-- ---------- Ki vagyok én? ----------
-- security definer: a profil táblát a szabályok kikerülésével nézik, különben körbehivatkoznának
create function priv.tag() returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.profil where id = (select auth.uid())) $$;
create function priv.dm() returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.profil where id = (select auth.uid()) and dm) $$;

-- ---------- Triggerek ----------
-- Új felhasználóhoz csak akkor lesz profil, ha rajta van a csapat listáján
create function priv.uj_felhasznalo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profil (id, nev, dm)
    select new.id, t.nev, t.dm from priv.tag_lista t where t.email = lower(new.email)
    on conflict do nothing;
  return new;
end $$;
create trigger uj_felhasznalo after insert on auth.users for each row execute function priv.uj_felhasznalo();

-- Verziószám és módosító. A kliens "where verzio = ..." feltétellel ment, így derül ki az ütközés.
create function priv.belyegez() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.verzio := old.verzio + 1;
  else
    new.verzio := 1;
  end if;
  new.modosito := auth.uid();
  new.modositva := now();
  return new;
end $$;

create function priv.jegyzet_szerzo() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.szerzo := auth.uid();
    new.letrehozva := now();
  elsif auth.uid() is not null then
    new.szerzo := old.szerzo;            -- a szerzőt senki nem írhatja át
    new.letrehozva := old.letrehozva;
  end if;
  return new;
end $$;

create function priv.naploz() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(old);
begin
  insert into public.naplo (tabla, sor_id, fajta, szerzo, regi, ki)
    values (tg_table_name, r->>'id', r->>'fajta', (r->>'szerzo')::uuid, r, auth.uid());
  return null;
end $$;

create trigger a_szerzo before insert or update on public.jegyzet for each row execute function priv.jegyzet_szerzo();
do $$
declare t text;
begin
  foreach t in array array['terkep','hely','npc','cikk','jegyzet','dm_kulcs'] loop
    execute format('create trigger b_belyegez before insert or update on public.%I for each row execute function priv.belyegez()', t);
    execute format('create trigger c_naploz after update on public.%I for each row execute function priv.naploz()', t);
  end loop;
end $$;

revoke all on all functions in schema priv from public;
grant execute on function priv.tag(), priv.dm() to authenticated;

-- ---------- Jogok és sorszintű szabályok ----------
do $$
declare t text;
begin
  foreach t in array array['profil','terkep','hely','npc','cikk','jegyzet','naplo','dm_kulcs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant insert, update on public.terkep, public.hely, public.npc, public.cikk, public.jegyzet, public.dm_kulcs to authenticated;
-- delete jogot senki nem kap: a törlés a "torolve" mező kitöltése

create policy olvas on public.profil for select to authenticated using ((select priv.tag()));

do $$
declare t text;
begin
  foreach t in array array['terkep','hely','npc','cikk'] loop
    execute format('create policy olvas on public.%I for select to authenticated using ((select priv.tag()))', t);
    execute format('create policy uj on public.%I for insert to authenticated with check ((select priv.dm()))', t);
    execute format('create policy modosit on public.%I for update to authenticated using ((select priv.dm())) with check ((select priv.dm()))', t);
  end loop;
end $$;

create policy olvas on public.jegyzet for select to authenticated using (
  (select priv.dm()) or (fajta = 'kozos' and (select priv.tag())) or (fajta = 'sajat' and szerzo = (select auth.uid()) and (select priv.tag())));
create policy uj on public.jegyzet for insert to authenticated with check (
  (select priv.tag()) and szerzo = (select auth.uid()) and (fajta in ('kozos','sajat') or (select priv.dm())));
create policy modosit on public.jegyzet for update to authenticated
  using      ((select priv.tag()) and (fajta = 'kozos' or (fajta = 'sajat' and szerzo = (select auth.uid())) or (fajta = 'dm' and (select priv.dm()))))
  with check ((select priv.tag()) and (fajta = 'kozos' or (fajta = 'sajat' and szerzo = (select auth.uid())) or (fajta = 'dm' and (select priv.dm()))));

create policy olvas on public.naplo for select to authenticated using (
  (select priv.dm()) or (tabla = 'jegyzet' and (select priv.tag()) and (fajta = 'kozos' or (fajta = 'sajat' and szerzo = (select auth.uid())))));

create policy olvas on public.dm_kulcs for select to authenticated using ((select priv.dm()));
create policy uj on public.dm_kulcs for insert to authenticated with check ((select priv.dm()));
create policy modosit on public.dm_kulcs for update to authenticated using ((select priv.dm())) with check ((select priv.dm()));

-- ---------- Privát képtároló ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('kampany', 'kampany', false, 10485760, array['image/png','image/jpeg','image/webp','application/json']);
create policy kampany_olvas on storage.objects for select to authenticated using (bucket_id = 'kampany' and (select priv.tag()));
create policy kampany_uj on storage.objects for insert to authenticated with check (bucket_id = 'kampany' and (select priv.dm()));
create policy kampany_modosit on storage.objects for update to authenticated using (bucket_id = 'kampany' and (select priv.dm())) with check (bucket_id = 'kampany' and (select priv.dm()));
create policy kampany_torol on storage.objects for delete to authenticated using (bucket_id = 'kampany' and (select priv.dm()));
