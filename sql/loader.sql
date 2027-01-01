-- gridgame_loader: the daily run's login (LOADER_DATABASE_URL). It reads the gridgame tables and
-- adds days to them. It can't change or delete one, can't change the schema, and reaches nothing
-- else in the project. Run after schema.sql; safe to run again.
--
-- Its password isn't set here. Set it in the SQL editor, never in a file:
--   alter role gridgame_loader with password '...';

do $$ begin
  if not exists (select from pg_roles where rolname = 'gridgame_loader') then
    create role gridgame_loader with login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls
      connection limit 3;
  end if;
end $$;
alter role gridgame_loader set statement_timeout = '2min';

grant usage on schema gridgame to gridgame_loader;
revoke all on gridgame.stations, gridgame.days, gridgame.station_days from gridgame_loader;
grant select on gridgame.stations, gridgame.days, gridgame.station_days to gridgame_loader;
grant insert on gridgame.days, gridgame.station_days to gridgame_loader;

-- RLS is on, so the grants alone touch no rows
do $$
declare t text;
begin
  foreach t in array array['stations', 'days', 'station_days'] loop
    execute format('drop policy if exists "gridgame_loader uses %1$s" on gridgame.%1$I', t);
    execute format('create policy "gridgame_loader uses %1$s" on gridgame.%1$I for all to gridgame_loader using (true) with check (true)', t);
  end loop;
end $$;
