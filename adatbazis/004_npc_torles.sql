-- NPC-t is lehet törölni, visszaállíthatóan. Felvenni, szerkeszteni és törölni továbbra is csak a DM tud.
alter table public.npc add column torolve timestamptz;
