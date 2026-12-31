-- 1. Szerkesztő: karbantartó felhasználó. Minden helyet, NPC-t és cikket szerkeszthet, és más nevében is tölthet fel írást,
--    de a sárga és piros jegyzeteket, a piszkozatokat és a hősöket nem éri el.
alter table public.profil add column szerkeszto boolean not null default false;
alter table priv.tag_lista add column szerkeszto boolean not null default false;
insert into priv.tag_lista (email, nev, dm, szerkeszto) values ('developer@morticollis.example', 'Developer', false, true);

create or replace function priv.uj_felhasznalo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profil (id, nev, dm, szerkeszto)
    select new.id, t.nev, t.dm, t.szerkeszto from priv.tag_lista t where t.email = lower(new.email)
    on conflict do nothing;
  return new;
end $$;

create function priv.szerk() returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.profil where id = (select auth.uid()) and (dm or szerkeszto)) $$;
revoke all on function priv.szerk() from public;
grant execute on function priv.szerk() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['terkep','hely','cikk'] loop
    execute format('alter policy uj on public.%I with check ((select priv.szerk()))', t);
  end loop;
  foreach t in array array['terkep','cikk'] loop
    execute format('alter policy modosit on public.%I using ((select priv.szerk())) with check ((select priv.szerk()))', t);
  end loop;
end $$;
alter policy modosit on public.hely
  using      ((select priv.szerk()) or (jatekos and (select priv.tag())))
  with check ((select priv.szerk()) or (jatekos and (select priv.tag())));
alter policy uj on public.npc with check ((select priv.szerk()) or (felvette = (select auth.uid()) and (select priv.tag())));
alter policy modosit on public.npc
  using      ((select priv.tag()) and case when hos is not null then hos = (select auth.uid()) else (select priv.szerk()) or felvette = (select auth.uid()) end)
  with check ((select priv.tag()) and case when hos is not null then hos = (select auth.uid()) else (select priv.szerk()) or felvette = (select auth.uid()) end);
alter policy uj on public.iras with check ((select priv.tag()) and (
  szerzo = (select auth.uid()) or (kozzeteve is not null and (select priv.szerk()))));
alter policy olvas on public.naplo using (
  ((select priv.dm()) and tabla <> 'iras')
  or ((select priv.szerk()) and tabla not in ('iras', 'jegyzet'))
  or (tabla = 'jegyzet' and (select priv.tag()) and (fajta = 'kozos' or (fajta = 'sajat' and szerzo = (select auth.uid()))))
  or (tabla = 'iras' and (select priv.tag()) and szerzo = (select auth.uid())));
alter policy kampany_uj on storage.objects with check (
  bucket_id = 'kampany' and (select priv.szerk()) and (storage.foldername(name))[1] is distinct from 'irasok');
alter policy kampany_modosit on storage.objects
  using      (bucket_id = 'kampany' and (select priv.szerk()) and (storage.foldername(name))[1] is distinct from 'irasok')
  with check (bucket_id = 'kampany' and (select priv.szerk()) and (storage.foldername(name))[1] is distinct from 'irasok');

create or replace function priv.hely_mezok() returns trigger language plpgsql set search_path = '' as $$
declare regi public.hely := old;
begin
  if auth.uid() is not null and not priv.szerk() then
    regi.leiras := new.leiras; regi.kep := new.kep; regi.kepek := new.kepek;
    return regi;
  end if;
  return new;
end $$;

create or replace function priv.iras_szabaly() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.feltolto := auth.uid(); new.letrehozva := now(); new.szerzo := coalesce(new.szerzo, auth.uid());
    end if;
    if new.kozzeteve is not null then new.kozzeteve := now(); end if;
  else
    if auth.uid() is not null then
      new.feltolto := old.feltolto; new.letrehozva := old.letrehozva;
      -- a szerzőt csak az javíthatja, aki DM- vagy szerkesztőjoggal feltöltötte
      if old.feltolto is distinct from auth.uid() or not priv.szerk() then new.szerzo := old.szerzo; end if;
    end if;
    if new.kozzeteve is not null then new.kozzeteve := coalesce(old.kozzeteve, now()); end if;
  end if;
  return new;
end $$;

-- 2. Újdonságok. Mikor lett közös a jegyzet, és mikor vették fel az NPC-t?
alter table public.jegyzet add column kozos_ota timestamptz;
alter table public.npc add column letrehozva timestamptz not null default now();
alter table public.jegyzet disable trigger user;
update public.jegyzet set kozos_ota = letrehozva where fajta = 'kozos';
alter table public.jegyzet enable trigger user;
alter table public.npc disable trigger user;
update public.npc n set letrehozva = coalesce((select min((l.regi->>'modositva')::timestamptz) from public.naplo l where l.tabla = 'npc' and l.sor_id = n.id), n.modositva);
alter table public.npc enable trigger user;

create or replace function priv.jegyzet_szerzo() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.szerzo := auth.uid(); new.letrehozva := now();
    new.kozos_ota := case when new.fajta = 'kozos' then now() end;
  else
    if auth.uid() is not null then
      new.szerzo := old.szerzo;            -- a szerzőt senki nem írhatja át
      new.letrehozva := old.letrehozva;
    end if;
    new.kozos_ota := case when new.fajta <> 'kozos' then null when old.fajta = 'kozos' then old.kozos_ota else now() end;
  end if;
  return new;
end $$;

create or replace function priv.npc_felvette() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then new.felvette := auth.uid(); new.hos := null; new.letrehozva := now();
    else
      new.felvette := old.felvette; new.hos := old.hos; new.letrehozva := old.letrehozva;
      if old.hos is not null then new.torolve := old.torolve; new.gazda_id := null; end if;   -- hőst nem lehet törölni
    end if;
  end if;
  return new;
end $$;

-- Ki meddig látta a változásokat. lattam: eddig mindent. kulon: ami azután történt, de már megnézte { "npc:id": idő }
create table public.latogatas (
  id         uuid primary key references public.profil on delete cascade,
  lattam     timestamptz not null,
  kulon      jsonb not null default '{}' check (jsonb_typeof(kulon) = 'object' and pg_column_size(kulon) < 200000),
  verzio     int not null default 1,
  modosito   uuid references public.profil on delete set null,
  modositva  timestamptz not null default now()
);
create trigger b_belyegez before insert or update on public.latogatas for each row execute function priv.belyegez();
alter table public.latogatas enable row level security;
revoke all on public.latogatas from anon, authenticated;
grant select, insert, update on public.latogatas to authenticated;
create policy olvas on public.latogatas for select to authenticated using (id = (select auth.uid()));
create policy uj on public.latogatas for insert to authenticated with check (id = (select auth.uid()) and (select priv.tag()));
create policy modosit on public.latogatas for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
insert into public.latogatas (id, lattam) select id, now() from public.profil;   -- a mostani csapatnál innen indul a számlálás
