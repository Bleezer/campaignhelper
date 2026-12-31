-- Alteregók: egy játékos hőséhez több NPC-sor is tartozhat, mindegyik egy-egy személyiség. Közülük mindig egy aktív.
alter table public.npc drop constraint npc_hos_key;
alter table public.npc add column aktiv  boolean not null default true;    -- ez látszik a menüben és a térképen
alter table public.npc add column valodi boolean not null default false;   -- az igazi énje
alter table public.npc add column titkos boolean not null default false;   -- a karakterek nem tudják (a játékosok igen)
alter table public.npc add column hol    text check (length(hol) <= 120);  -- hol ismerik ezen a néven
create unique index npc_egy_aktiv  on public.npc (hos) where aktiv;
create unique index npc_egy_valodi on public.npc (hos) where valodi;

create or replace function priv.npc_felvette() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.felvette := auth.uid(); new.letrehozva := now();
      -- alteregót csak az vehet fel, akinek már van hőse, és csak magának
      if new.hos is distinct from auth.uid() or not exists (select 1 from public.npc where hos = auth.uid()) then new.hos := null; end if;
      new.aktiv := new.hos is null;
    else
      new.felvette := old.felvette; new.hos := old.hos; new.letrehozva := old.letrehozva;
    end if;
    if new.hos is not null then new.torolve := null; new.gazda_id := null;   -- hőst nem lehet törölni
    else new.aktiv := true; new.valodi := false; new.titkos := false; new.hol := null; end if;
  end if;
  return new;
end $$;

-- Váltás: egyszerre kapcsolja ki a régit és be az újat. A sorszintű szabályok itt is érvényesek.
create function public.aktiv_arc(uj text) returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.npc where id = uj and hos = auth.uid()) then raise exception 'Ez nem a te karaktered.'; end if;
  update public.npc set aktiv = false where hos = auth.uid() and aktiv and id <> uj;
  update public.npc set aktiv = true where id = uj and not aktiv;
end $$;
revoke all on function public.aktiv_arc(text) from public, anon;
grant execute on function public.aktiv_arc(text) to authenticated;

update public.npc set hol = 'Morticollis' where id = 'hos-lucien';
