# The grid game

Guess tomorrow's wind and what power will cost, on real days from Britain's grid, with a cartoon turbine, sun,
battery and gas plant to explain themselves. There's a map of what every power station's generating right now, on
any day of the past year, or over all of it.

**To change its name, change `NAME` in `lib/site.ts`.** Every page, the phone icon and the one-file build read it
from there. Nothing in the code, the database or anyone's saved game is named after it.

## Running it

```bash
npm install
npm run days        # the days, with DATABASE_URL set (see below)
npm run dev
```

```bash
npm run check       # typecheck, lint, knip, unit tests
npm run e2e         # browser tests, on a desktop and a phone
npm run artifact    # the game as one page with its days beside it, in dist/
```

## The days

They're real days from Elexon, in the `gridgame` schema in Supabase and never in the repo, which only has
`data/days.lock`: a time, and a hash of the last year as it was by then. Rows are only ever added, so that names the
data exactly. `npm run days`, which every build runs first, fetches what the lock names into `public/days`, and stops
the build if it isn't what it should be.

```bash
npm run days               # the days the lock names
npm run days:fetch         # add the days that are missing to the schema, from Elexon
npm run days -- --refresh  # lock to the days as they are now
```

Every morning `.github/workflows/daily.yml` fetches what's missing, moves the lock, checks the game against it and
commits the lock, which deploys it. A run that fails changes nothing on the site.

What each station generated goes in up to three times, and the newest counts. The next morning it's what the station
planned plus what it was told to change, which is close. About a week later it's the meter readings, and after a month
it's those again, as they get corrected. Where a meter plainly wasn't read the first time, or was in back to front, the
plan's used until it's corrected.

"Right now" on the map isn't in the database. `app/now/route.ts` asks Elexon for today so far, and Vercel keeps the
answer for four minutes, so it's one set of requests however many people are looking.

`sql/` sets the schema up, with a login for each job. Set their passwords in Supabase's SQL editor:

| Secret | Login | Where it goes |
| --- | --- | --- |
| `DATABASE_URL` | `gridgame_reader`, which only reads | Vercel, and the repository's secrets |
| `LOADER_DATABASE_URL` | `gridgame_loader`, which reads and adds | The repository's secrets only |

```bash
DATABASE_URL="postgresql://gridgame_reader.<project ref>:<password>@<pooler host>:5432/postgres" npm run days
```
