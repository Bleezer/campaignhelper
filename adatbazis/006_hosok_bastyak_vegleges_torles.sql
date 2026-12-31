-- 1. Hősök: olyan NPC-sorok, amelyek egy játékoshoz tartoznak. Csak az az egy játékos szerkesztheti, a DM sem.
alter table public.npc add column hos uuid unique references public.profil on delete set null;
-- Egy NPC tartozhat egy másikhoz is (például egy hős kísérője)
alter table public.npc add column gazda_id text references public.npc on delete set null check (gazda_id <> id);
create index on public.npc (gazda_id);

create or replace function priv.npc_felvette() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then new.felvette := auth.uid(); new.hos := null;
    else
      new.felvette := old.felvette; new.hos := old.hos;
      if old.hos is not null then new.torolve := old.torolve; new.gazda_id := null; end if;   -- hőst nem lehet törölni
    end if;
  end if;
  return new;
end $$;

drop policy modosit on public.npc;
create policy modosit on public.npc for update to authenticated
  using      ((select priv.tag()) and case when hos is not null then hos = (select auth.uid()) else (select priv.dm()) or felvette = (select auth.uid()) end)
  with check ((select priv.tag()) and case when hos is not null then hos = (select auth.uid()) else (select priv.dm()) or felvette = (select auth.uid()) end);

-- 2. Bástyák
alter table public.hely add column bastya boolean not null default false;
update public.hely set bastya = true where id in ('bal', 'dragolovkuria');

-- 3. Törölt írás végleges törlése. Csak az teheti meg, aki szerkesztheti, és csak a töröltek közül.
grant delete on public.iras to authenticated;
create policy torol on public.iras for delete to authenticated using ((select priv.tag()) and torolve is not null and (
  szerzo = (select auth.uid()) or (feltolto = (select auth.uid()) and kozzeteve is not null)));

-- Vele mennek a korábbi változatai
create function priv.iras_torolve() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from public.naplo where tabla = 'iras' and sor_id = old.id::text; return null; end $$;
revoke all on function priv.iras_torolve() from public;
create trigger d_torolve after delete on public.iras for each row execute function priv.iras_torolve();

-- És a képei, ha más írás nem használja őket
create function priv.iras_kep_torolheto(ut text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.iras i where i.torolve is not null
      and (i.szerzo = (select auth.uid()) or (i.feltolto = (select auth.uid()) and i.kozzeteve is not null))
      and (i.kepek ? ut or exists (select 1 from public.naplo n where n.tabla = 'iras' and n.sor_id = i.id::text and n.regi->'kepek' ? ut)))
    and not exists (select 1 from public.iras j where j.torolve is null and j.kepek ? ut) $$;
revoke all on function priv.iras_kep_torolheto(text) from public;
grant execute on function priv.iras_kep_torolheto(text) to authenticated;
create policy kampany_iras_torol on storage.objects for delete to authenticated using (
  bucket_id = 'kampany' and (storage.foldername(name))[1] = 'irasok' and priv.iras_kep_torolheto(name));
