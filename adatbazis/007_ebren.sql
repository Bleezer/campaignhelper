-- A napi ébren tartó lekérdezéshez (.github/workflows/ebren.yml). Belépés nélkül hívható, és semmilyen adatot nem ad ki.
create function public.ebren() returns boolean language sql stable set search_path = '' as $$ select true $$;
revoke all on function public.ebren() from public;
grant execute on function public.ebren() to anon;
