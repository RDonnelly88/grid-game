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

Once a day, say how windy Britain's going to be tomorrow and what power's going to cost. You've until midnight, and the
real numbers come in the morning after it's over.

- **Play.** What's forecast, what it's been like lately, and your call on tomorrow. The last one's scored next to what
  you'd have got for going with the forecast.
- **Why.** What wind and sun do to the price, how power's bought and sold, and how the grid's kept in balance: hedging,
  Contracts for Difference, who's paid to stop and why some ask for more than others. The charts are all from the past
  year, and whatever isn't says where it's from.
- **Map.** What every big power station's generating right now, on any day of the past year, or over all of it. Zoom in,
  and tap one for what it generated, what it was told to change, roughly what it took in, and how its price to stop goes
  with the market.
- **Charts.** Where the power came from, what it cost, when the batteries and the pumped hydro filled up and emptied,
  what the grid told everybody to change, and what each kind earned. They're the same for today, a day and the year.

A wind turbine, the sun, a nuclear plant, a gas plant, a battery and a cable to the neighbours show what's going on
without saying a word.

If tomorrow's too long to wait, `/week` plays seven real days in a row from the past year. **Beat my score** sends
somebody else the same week, with the score to beat in the link.

There's no account, and calls and scores stay in the player's browser.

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

|                                           |                                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `app/`, `components/`, `hooks/`           | The site. `components/scene.tsx` and `people.tsx` draw the characters, `map.tsx` the map |
| `lib/daily.ts`                            | One call a day: when it closes, when it's scored, and how they're going                  |
| `lib/week.ts`                             | A week of guesses, and how any guess is marked                                           |
| `lib/challenge.ts`                        | Beat my score: writing the link and reading it                                           |
| `lib/store.ts`                            | What the player's done, in their own browser                                             |
| `app/now/`, `app/forecast/`, `app/since/` | Today so far, tomorrow's wind, and any day that's finished since the last build          |
| `lib/day.ts`, `lib/station.ts`            | What a day and a power station are, and the sums on them                                 |
| `lib/cast.ts`, `lib/story.ts`             | How the characters look, and what there is to say about a day, worked out from the day   |
| `lib/why.ts`, `lib/market.ts`             | What wind and sun do to the price, and what buying early or a contract would do          |
| `lib/year.ts`, `lib/pattern.ts`           | Each station's year, and how what it's paid to stop goes with the market price           |
| `lib/view.ts`                             | Which part of the map's in view                                                          |
| `lib/queries.ts`, `lib/api.ts`            | Everything the site asks for, through React Query                                        |
| `lib/motion.ts`                           | How things move, with Motion                                                             |
| `lib/elexon.ts`                           | Reading Elexon's feeds                                                                   |
| `lib/site.ts`                             | The name, the address, and what it says about itself                                     |
| `scripts/`                                | Fetching days, checking them against the lock, and the one-file build                    |
| `data/days.lock`                          | Which data the site's built from                                                         |
| `sql/`                                    | The database's tables and logins                                                         |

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
planned plus what it was told to change, and no more than it said it could give, which is close. About a week later it's the meter readings, and after a month
it's those again, as they get corrected. Where a meter plainly wasn't read the first time, or was in back to front, the
plan's used until it's corrected.

Elexon's half hours aren't always right. It's put solar out twice, and when some of its five-minute readings don't arrive
it counts them as nothing, so `lib/elexon.ts` takes the newest solar and draws straight across the gaps. Now and then a
meter reads far more than the station could ever give, and then its plan's used. If how a day's read changes, put the
time in `READ_SINCE` in `scripts/fetch.ts`, and the days from before it are read again the next morning. They go in
beside what was there, and the newest counts.

What's happening right now and tomorrow's forecast aren't in the database. `app/now` and `app/forecast` ask Elexon for
them, and so does `app/since` for any day that's finished since the site was built, as yesterday's there before the
morning's run is. Vercel keeps each answer for a few minutes, so it's one set of requests however many people are looking.

`npm run days` also works out each station's year from the days, a day at a time, and puts it in `public/days/year`. It
isn't in the lock, as it only says what the days already do.

Elexon counts batteries in with everything else that's small. They're taken out of that by adding up the battery
stations, which is why a battery that isn't in `gridgame.stations` shows up as part of "the rest". Days fetched before
anyone kept what the batteries use to fill up are fetched again the next morning.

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
