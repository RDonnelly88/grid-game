-- The game's data: real days on the grid, from Elexon, in a schema of their own. Run with the project's
-- postgres login, then loader.sql and reader.sql. Safe to run again.
--
-- gridgame.stations is filled in by hand. There's no copy of the first ones in the repo. Their names, and which
-- units go together, are mostly from the Power Station Dictionary (CC BY 4.0). Its places can be a long way out, so
-- they're from Wikidata where it has them, then the Global Power Plant Database (CC BY 4.0), then the nearest
-- place on Wikipedia. The rest are in sites.sql, with where each one came from, and that's where to add another.
-- After adding or moving one, run the daily job, as builds are locked to the ones there were.
-- It also goes back and gets the past year for one that's been added, or that's had its units changed. When
-- Elexon has a new unit that isn't in here, it opens an issue to say so (scripts/unlisted.ts).
--
-- Rows are only ever added. data/days.lock names a moment, and what had been fetched by then
-- is what a build gets, so nothing that's been locked to can change under it. A day goes in again if it's
-- read differently (READ_SINCE in scripts/fetch.ts), and the newest counts. A station's day goes in up to
-- three times: from its plan the next morning, from the meters a week on, and again after a month. All of
-- a day's rows from one go share their fetched_at, and the newest go is the one that counts. Then any that came
-- late, for a station that was added or changed after that go, count over what it had.
create schema if not exists gridgame;
revoke all on schema gridgame from public, anon, authenticated;

create table if not exists gridgame.stations (
  id smallint primary key,
  name text not null,
  kind text not null,
  lon numeric(7, 3) not null,
  lat numeric(6, 3) not null,
  near boolean not null default false,
  units text[] not null,
  unique (name, kind)
);
alter table gridgame.stations drop constraint if exists stations_kind_check, add constraint stations_kind_check
  check (kind in ('wind', 'solar', 'nuclear', 'gas', 'diesel', 'biomass', 'hydro', 'pumped', 'battery'));
comment on column gridgame.stations.near is 'Put at the nearest town, as nobody has written down quite where it is';
comment on column gridgame.stations.units is 'Elexon BM units that make it up';

-- The ones from before this was kept count as always having been as they are
alter table gridgame.stations add column if not exists changed_at timestamptz not null default '-infinity';
alter table gridgame.stations alter column changed_at set default now();
comment on column gridgame.stations.changed_at is 'When it was added, or what it is or its units last changed. Days read before then are read again for it';
create or replace function gridgame.station_changed() returns trigger language plpgsql set search_path = '' as $$
begin
  new.changed_at := now();
  return new;
end $$;
create or replace trigger station_changed before update on gridgame.stations
  for each row when (old.units is distinct from new.units or old.kind is distinct from new.kind)
  execute function gridgame.station_changed();

create table if not exists gridgame.days (
  date date not null,
  day jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (date, fetched_at)
);
comment on column gridgame.days.day is 'The Day in lib/day.ts: mix, prices, balancing and forecast by the half hour';

create table if not exists gridgame.station_days (
  date date not null,
  station smallint not null references gridgame.stations,
  mw smallint[],
  down smallint[],
  up smallint[],
  down_paid integer not null default 0,
  up_paid integer not null default 0,
  mwh numeric not null default 0,
  earned numeric not null default 0,
  most smallint not null default 0,
  fetched_at timestamptz not null default now(),
  about boolean not null default false,
  primary key (date, station, fetched_at)
);
-- A schema from when a day could only go in once
alter table gridgame.station_days drop constraint if exists station_days_date_fkey;
alter table gridgame.days drop constraint if exists days_pkey, add primary key (date, fetched_at);

alter table gridgame.station_days add column if not exists late boolean not null default false;
comment on column gridgame.station_days.late is 'Went in after the rest of its day, as the station was added or changed later. It can be a row with nothing in it, if the station did nothing';
comment on column gridgame.station_days.about is 'Some of it is from the plan and what it was told to change, as it has no meter reading';
create index if not exists station_days_station_idx on gridgame.station_days (station);
comment on table gridgame.station_days is 'By the half hour: MW generated, and MWh told to generate less or more. Money is £, and paid is below nothing where the station did the paying. Earned is at the market index price.';

alter table gridgame.stations enable row level security;
alter table gridgame.days enable row level security;
alter table gridgame.station_days enable row level security;
revoke all on all tables in schema gridgame from anon, authenticated;
