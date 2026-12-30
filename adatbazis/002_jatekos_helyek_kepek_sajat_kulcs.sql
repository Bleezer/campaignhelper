-- 1. Helyek, amelyeket a játékosok is szerkeszthetnek
alter table public.hely add column jatekos boolean not null default false;
update public.hely set jatekos = true where id in ('bal', 'dragolovkuria');

-- 2. Több kép egy helyhez vagy NPC-hez. A "kep" marad a borító, a "kepek" a többi.
alter table public.hely add column kepek jsonb not null default '[]' check (jsonb_typeof(kepek) = 'array' and jsonb_array_length(kepek) <= 30);
alter table public.npc  add column kepek jsonb not null default '[]' check (jsonb_typeof(kepek) = 'array' and jsonb_array_length(kepek) <= 30);

drop policy modosit on public.hely;
create policy modosit on public.hely for update to authenticated
  using      ((select priv.dm()) or (jatekos and (select priv.tag())))
  with check ((select priv.dm()) or (jatekos and (select priv.tag())));

-- A játékos csak a leírást és a képeket írhatja át, minden más mező a régi marad
create function priv.hely_mezok() returns trigger language plpgsql set search_path = '' as $$
declare regi public.hely := old;
begin
  if auth.uid() is not null and not priv.dm() then
    regi.leiras := new.leiras; regi.kep := new.kep; regi.kepek := new.kepek;
    return regi;
  end if;
  return new;
end $$;
revoke all on function priv.hely_mezok() from public;
create trigger a_mezok before update on public.hely for each row execute function priv.hely_mezok();

-- Képet a csapat bármely tagja feltölthet, de csak a "feltoltes" mappába, és meglévőt nem írhat felül
create policy kampany_csapat_uj on storage.objects for insert to authenticated with check (
  bucket_id = 'kampany' and (select priv.tag()) and (storage.foldername(name))[1] = 'feltoltes'
  and lower(storage.extension(name)) in ('webp','jpg','jpeg','png'));

-- 3. Minden DM-jogú felhasználónak saját titkosító kulcsa van, a belépési jelszavával becsomagolva
alter table public.dm_kulcs drop constraint dm_kulcs_id_check;
alter table public.dm_kulcs alter column id drop default;
alter table public.dm_kulcs alter column id type uuid using modosito;
alter table public.dm_kulcs add constraint dm_kulcs_id_fkey foreign key (id) references public.profil on delete cascade;
drop policy olvas on public.dm_kulcs;
drop policy uj on public.dm_kulcs;
drop policy modosit on public.dm_kulcs;
create policy olvas on public.dm_kulcs for select to authenticated using (id = (select auth.uid()) and (select priv.dm()));
create policy uj on public.dm_kulcs for insert to authenticated with check (id = (select auth.uid()) and (select priv.dm()));
create policy modosit on public.dm_kulcs for update to authenticated
  using (id = (select auth.uid()) and (select priv.dm())) with check (id = (select auth.uid()) and (select priv.dm()));
-- Jelszócsere után a régi csomag ne maradjon meg a naplóban
drop trigger c_naploz on public.dm_kulcs;
