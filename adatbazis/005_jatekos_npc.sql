-- A játékosok is vehetnek fel NPC-t. A sajátjukat szerkeszthetik és törölhetik, a többit csak a DM.
alter table public.npc add column felvette uuid references public.profil on delete set null;
create index on public.npc (felvette);

-- Akik már az oldalon készültek (uuid azonosítóval), azoknál az első mentő a felvevő
alter table public.npc disable trigger user;
update public.npc n set felvette = coalesce((select (l.regi->>'modosito')::uuid from public.naplo l where l.tabla = 'npc' and l.sor_id = n.id order by l.id limit 1), n.modosito)
  where n.id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-';
alter table public.npc enable trigger user;

create function priv.npc_felvette() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then new.felvette := auth.uid(); else new.felvette := old.felvette; end if;
  end if;
  return new;
end $$;
revoke all on function priv.npc_felvette() from public;
create trigger a_felvette before insert or update on public.npc for each row execute function priv.npc_felvette();

drop policy uj on public.npc;
create policy uj on public.npc for insert to authenticated with check ((select priv.dm()) or (felvette = (select auth.uid()) and (select priv.tag())));
drop policy modosit on public.npc;
create policy modosit on public.npc for update to authenticated
  using      ((select priv.dm()) or (felvette = (select auth.uid()) and (select priv.tag())))
  with check ((select priv.dm()) or (felvette = (select auth.uid()) and (select priv.tag())));
