<p align="center">
  <img src="app/icon.svg" width="112" alt="Watts the Price's icon: a yellow price tag with a lightning bolt on it, on teal" />
</p>

<h1 align="center">Watts the Price</h1>

<p align="center"><strong>Guess tomorrow's wind, and what power will cost.</strong></p>

<p align="center">
  <a href="https://wattstheprice.vercel.app"><img alt="Play at wattstheprice.vercel.app" src="https://img.shields.io/badge/play-wattstheprice.vercel.app-d63a1a?style=for-the-badge&logo=vercel&logoColor=white" /></a>
</p>

<p align="center">
  <a href="https://github.com/RDonnelly88/watts-the-price/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/RDonnelly88/watts-the-price/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <a href="https://github.com/RDonnelly88/watts-the-price/actions/workflows/daily.yml"><img alt="Daily days" src="https://github.com/RDonnelly88/watts-the-price/actions/workflows/daily.yml/badge.svg?branch=main" /></a>
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-0b2f35?logo=nextdotjs&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-0b2f35?logo=react&logoColor=61dafb" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-0b2f35?logo=typescript&logoColor=3178c6" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-0b2f35?logo=tailwindcss&logoColor=38bdf8" />
  <img alt="Tested with Vitest and Playwright" src="https://img.shields.io/badge/tested_with-Vitest_%26_Playwright-ffcb2e?logo=vitest&logoColor=0b2f35" />
  <a href="https://bmrs.elexon.co.uk/"><img alt="Data: Elexon" src="https://img.shields.io/badge/data-Elexon-0c4b53" /></a>
</p>

---

Every day in it really happened on Britain's grid. You see how one went, then say how windy the next one was and what
power cost, for a week at a time. You get help, of a sort:

- **Gail** is the wind. Left a scarf in Norway.
- **Ray** is the sun. Did you see Ray? Everyone saw Ray.
- **Celia** is a battery. Buy low, sell high, have a biscuit.
- **Bernie** is the gas plant, and fills in when Gail's having a quiet day.
- **Isla Watt** has had the forecast, and isn't sure about it.

Then there's what's behind it:

- **The guess.** Tomorrow's wind and tomorrow's price, from what today looked like.
- **The map.** What every power station's generating right now, on any day of the past year, or over all of it. Tap one
  for what it planned, what it was told to change, and what it generated.
- **The charts.** What the power came from, what it cost each half hour, and what each kind earned for it.

There's no account, and scores stay in the player's browser. **Beat my score** sends somebody else the same week, with the
score to beat in the link.

## Running it

```bash
npm install
npm run days        # the days, with DATABASE_URL set (see below)
npm run dev
```

```bash
npm run check       # types, lint, formatting, dead code, unit tests
npm run e2e         # browser tests, on a desktop and a phone
npm run artifact    # the game as one page with its days beside it, in dist/
```

## Layout

|                                 |                                                                                          |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| `app/`, `components/`, `hooks/` | The site. `components/scene.tsx` and `people.tsx` draw the characters, `map.tsx` the map |
| `lib/week.ts`                   | A week of guesses, and how they're marked                                                |
| `lib/challenge.ts`              | Beat my score: writing the link and reading it                                           |
| `lib/store.ts`                  | What the player's done, in their own browser                                             |
| `app/now/`                      | Today so far, asked of Elexon when somebody looks                                        |
| `lib/day.ts`, `lib/station.ts`  | What a day and a power station are, and the sums on them                                 |
| `lib/cast.ts`                   | Who's in it, and what they say about a day, worked out from the day                      |
| `lib/queries.ts`, `lib/api.ts`  | Everything the site asks for, through React Query                                        |
| `lib/motion.ts`                 | How things move, with Motion                                                             |
| `lib/elexon.ts`                 | Reading Elexon's feeds                                                                   |
| `lib/site.ts`                   | The name, the address, and what it says about itself                                     |
| `scripts/`                      | Fetching days, checking them against the lock, and the one-file build                    |
| `data/days.lock`                | Which data the site's built from                                                         |
| `sql/`                          | The database's tables and logins                                                         |

## The days

They're real days from Elexon, in the `gridgame` schema in Supabase and never in the repo, which only has
`data/days.lock`: a time, and a hash of the last year as it was by then. Rows are only ever added, so that names the
data exactly. `npm run days`, which every build runs first, fetches what the lock names into `public/days`, and stops
the build if it isn't what it should be.

```bash
npm run days               # the days the lock names
npm run days:fetch         # add the days that are missing to the schema, from Elexon
npm run days -- --refresh  # lock to the days as they are now
DAYS=made-up npm run days  # a year that never happened, which needs no login
```

Dependabot isn't given the database login, so CI checks its pull requests on the made-up year. Vercel's builds do have the
login, so it doesn't build them. Made-up days can't go on the site: a build on Vercel stops if it's asked for them.

Every morning `.github/workflows/daily.yml` fetches what's missing, moves the lock, checks the game against it and
merges the lock through a pull request, which deploys it. A run that fails changes nothing on the site. It needs "Allow
GitHub Actions to create and approve pull requests" ticked in the repository's Actions settings.

What each station generated goes in up to three times, and the newest counts. The next morning it's what the station
planned plus what it was told to change, which is close. About a week later it's the meter readings, and after a month
it's those again, as they get corrected. Where a meter plainly wasn't read the first time, or was in back to front, the
plan's used until it's corrected.

"Right now" on the map isn't in the database. `app/now/route.ts` asks Elexon for today so far, and Vercel keeps the
answer for four minutes, so it's one set of requests however many people are looking.

## Deploying

Vercel deploys `main`, and visits are counted with Web Analytics, which uses no cookies. `sql/` sets the schema up, with a login for each job. Set their passwords in Supabase's SQL editor:

| Secret                | Login                                   | Where it goes                                                     |
| --------------------- | --------------------------------------- | ----------------------------------------------------------------- |
| `DATABASE_URL`        | `gridgame_reader`, which only reads     | Vercel, for production and previews, and the repository's secrets |
| `LOADER_DATABASE_URL` | `gridgame_loader`, which reads and adds | The repository's secrets only                                     |

```bash
DATABASE_URL="postgresql://gridgame_reader.<project ref>:<password>@<pooler host>:5432/postgres" npm run days
```

## Credit

Contains BMRS data © Elexon Limited copyright and database right. Some of the solar is from the
[Carbon Intensity service](https://carbonintensity.org.uk/) run by the National Energy System Operator. Stations are
matched up with the [Power Station Dictionary](https://github.com/OSUKED/Power-Station-Dictionary) (Open Source UK
Energy Data, CC BY 4.0), and placed with Wikidata, Wikipedia and the Global Power Plant Database (World Resources
Institute, CC BY 4.0). The coast is from Natural Earth. The credit on the site has to stay.
