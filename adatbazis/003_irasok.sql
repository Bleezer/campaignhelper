-- A játékosok írásai és képei. Piszkozatot csak a szerző lát, a DM sem.
create table public.iras (
  id         uuid primary key default gen_random_uuid(),
  cim        text not null check (length(btrim(cim)) between 1 and 120),
  szoveg     text not null default '' check (length(szoveg) <= 200000),
  kepek      jsonb not null default '[]' check (jsonb_typeof(kepek) = 'array' and jsonb_array_length(kepek) <= 31),
  datum      date not null default current_date,      -- mikor készült, eszerint áll az időrend
  -- legfeljebb egy helye van: hely, NPC vagy gombostű. Hely nélkül is lehet.
  hely_id    text references public.hely on delete set null,
  npc_id     text references public.npc on delete set null,
  tu_id      uuid references public.jegyzet on delete set null,
  szerzo     uuid not null references public.profil on delete cascade,
  feltolto   uuid references public.profil on delete set null,
  kozzeteve  timestamptz,                             -- üres = piszkozat
  letrehozva timestamptz not null default now(),
  verzio     int not null default 1,
  modosito   uuid references public.profil on delete set null,
  modositva  timestamptz not null default now(),
  torolve    timestamptz,
  constraint egy_hely check (num_nonnulls(hely_id, npc_id, tu_id) <= 1)
);
create index on public.iras (hely_id);
create index on public.iras (npc_id);
create index on public.iras (tu_id);
create index on public.iras (szerzo);

create function priv.iras_szabaly() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.feltolto := auth.uid(); new.letrehozva := now(); new.szerzo := coalesce(new.szerzo, auth.uid());
    end if;
    if new.kozzeteve is not null then new.kozzeteve := now(); end if;
  else
    if auth.uid() is not null then
      new.feltolto := old.feltolto; new.letrehozva := old.letrehozva;
      -- a szerzőt csak az javíthatja, aki DM-joggal feltöltötte
      if old.feltolto is distinct from auth.uid() or not priv.dm() then new.szerzo := old.szerzo; end if;
    end if;
    if new.kozzeteve is not null then new.kozzeteve := coalesce(old.kozzeteve, now()); end if;
  end if;
  return new;
end $$;
revoke all on function priv.iras_szabaly() from public;
create trigger a_szabaly before insert or update on public.iras for each row execute function priv.iras_szabaly();
create trigger b_belyegez before insert or update on public.iras for each row execute function priv.belyegez();
create trigger c_naploz after update on public.iras for each row execute function priv.naploz();

alter table public.iras enable row level security;
revoke all on public.iras from anon, authenticated;
grant select, insert, update on public.iras to authenticated;

create policy olvas on public.iras for select to authenticated using ((select priv.tag()) and (
  szerzo = (select auth.uid()) or (kozzeteve is not null and (torolve is null or feltolto = (select auth.uid())))));
-- Más nevében csak DM-jogú tölthet fel, és csak közzétett darabot
create policy uj on public.iras for insert to authenticated with check ((select priv.tag()) and (
  szerzo = (select auth.uid()) or (kozzeteve is not null and (select priv.dm()))));
-- A szerző szerkeszti. A feltöltő is javíthatja, amit ő tett fel, amíg közzétett.
create policy modosit on public.iras for update to authenticated
  using      ((select priv.tag()) and (szerzo = (select auth.uid()) or (feltolto = (select auth.uid()) and kozzeteve is not null)))
  with check ((select priv.tag()) and (szerzo = (select auth.uid()) or (feltolto = (select auth.uid()) and kozzeteve is not null)));

-- A korábbi változatokban piszkozat is lehet: azokat csak a szerző látja
drop policy olvas on public.naplo;
create policy olvas on public.naplo for select to authenticated using (
  ((select priv.dm()) and tabla <> 'iras')
  or (tabla = 'jegyzet' and (select priv.tag()) and (fajta = 'kozos' or (fajta = 'sajat' and szerzo = (select auth.uid()))))
  or (tabla = 'iras' and (select priv.tag()) and szerzo = (select auth.uid())));

-- Az írások képei külön mappában vannak. Más csak akkor nyithatja meg őket, ha közzétett íráshoz tartoznak.
create function priv.iras_kep(ut text) returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.iras where kepek ? ut and (szerzo = (select auth.uid()) or (kozzeteve is not null and torolve is null))) $$;
revoke all on function priv.iras_kep(text) from public;
grant execute on function priv.iras_kep(text) to authenticated;
drop policy kampany_olvas on storage.objects;
create policy kampany_olvas on storage.objects for select to authenticated using (
  bucket_id = 'kampany' and (select priv.tag())
  and ((storage.foldername(name))[1] is distinct from 'irasok' or owner_id = (select auth.uid())::text or priv.iras_kep(name)));
drop policy kampany_csapat_uj on storage.objects;
create policy kampany_csapat_uj on storage.objects for insert to authenticated with check (
  bucket_id = 'kampany' and (select priv.tag()) and (storage.foldername(name))[1] in ('feltoltes','irasok')
  and lower(storage.extension(name)) in ('webp','jpg','jpeg','png'));
