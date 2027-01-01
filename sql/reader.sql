-- gridgame_reader: the site's login (DATABASE_URL), used by scripts/days.ts before every
-- build. It reads the gridgame tables and nothing else, and it can't write. Run after schema.sql; safe
-- to run again.
--
-- Its password isn't set here. Set it in the SQL editor, never in a file:
--   alter role gridgame_reader with password '...';

do $$ begin
  if not exists (select from pg_roles where rolname = 'gridgame_reader') then
    create role gridgame_reader with login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls
      connection limit 3;
  end if;
end $$;
alter role gridgame_reader set default_transaction_read_only = on;
alter role gridgame_reader set statement_timeout = '60s';

grant usage on schema gridgame to gridgame_reader;
revoke all on gridgame.stations, gridgame.days, gridgame.station_days from gridgame_reader;
grant select on gridgame.stations, gridgame.days, gridgame.station_days to gridgame_reader;

-- RLS is on, so the grant alone reads no rows
do $$
declare t text;
begin
  foreach t in array array['stations', 'days', 'station_days'] loop
    execute format('drop policy if exists "gridgame_reader reads %1$s" on gridgame.%1$I', t);
    execute format('create policy "gridgame_reader reads %1$s" on gridgame.%1$I for select to gridgame_reader using (true)', t);
  end loop;
end $$;
