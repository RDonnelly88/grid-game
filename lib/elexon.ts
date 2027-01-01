import type { Day } from "./day";
import type { Live, Shift } from "./station";

/*
 * A day from Elexon's public data. No key's needed, and it has to be credited:
 * "Contains BMRS data © Elexon Limited copyright and database right".
 */
const API = "https://data.elexon.co.uk/bmrs/api/v1";

type Row = Record<string, unknown>;

async function rows(path: string, tries = 4): Promise<Row[]> {
  try {
    const res = await fetch(`${API}/${path}${path.includes("?") ? "&" : "?"}format=json`, {
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`${res.status} from ${path}`);
    const body = await res.json();
    return Array.isArray(body) ? body : body.data;
  } catch (error) {
    if (tries <= 1) throw error;
    await new Promise((go) => setTimeout(go, 1500 * (5 - tries)));
    return rows(path, tries - 1);
  }
}

const shift = (date: string, by: number) =>
  new Date(Date.parse(`${date}T00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
const round = (n: number, places: number) => Number(n.toFixed(places));
const isAbroad = (fuel: string) => fuel.startsWith("INT");

/** The odd half hour's never published. Short gaps are drawn straight across, and a day with a long one's no use. */
function filled(all: (number | null)[], what: string, whole: boolean): number[] {
  const known = all.flatMap((n, i) => (n === null ? [] : [i]));
  if (whole && known.length < all.length) throw new Error(`Some of the ${what} isn't in yet`);
  if (known.length < all.length * 0.75) throw new Error(`Too much of the ${what} is missing`);
  return all.map((n, i) => {
    if (n !== null) return n;
    const after = known.find((k) => k > i);
    const before = known.findLast((k) => k < i);
    if (after === undefined || before === undefined) return all[after ?? before!]!;
    return all[before]! + ((all[after]! - all[before]!) * (i - before)) / (after - before);
  });
}

/** Solar from the share of the mix it's put at by the Carbon Intensity service, for the weeks that Elexon hasn't got. */
async function solarShare(date: string, half: number, rest: number[]) {
  const from = shift(date, -1);
  const res = await fetch(
    `https://api.carbonintensity.org.uk/generation/${from}T22:00Z/${shift(date, 1)}T00:00Z`,
    { signal: AbortSignal.timeout(30_000) },
  );
  if (!res.ok) throw new Error(`${res.status} for the solar on ${date}`);
  const { data } = (await res.json()) as {
    data: { from: string; generationmix: { fuel: string; perc: number }[] }[];
  };
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", dateStyle: "short" });
  const today = data.filter((d) => local.format(new Date(d.from)) === date).slice(0, half);
  if (today.length < half) throw new Error(`Part of the solar is missing on ${date}`);
  return today.map((d, i) => {
    const part = (d.generationmix.find((g) => g.fuel === "solar")?.perc ?? 0) / 100;
    return round((rest[i] * part) / (1 - part), 2);
  });
}

/** The fuel each unit runs on, by its name. */
export async function unitFuels() {
  return new Map(
    (await rows("reference/bmunits/all")).map((u) => [
      String(u.elexonBmUnit),
      typeof u.fuelType === "string" ? u.fuelType : "",
    ]),
  );
}

/** How many half hours there are in a day here: 48, but for the two when the clocks change. */
function halvesIn(date: string) {
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", dateStyle: "short" });
  const from = Date.parse(`${shift(date, -1)}T22:00Z`);
  return Array.from({ length: 56 }, (_, i) => local.format(new Date(from + i * 1_800_000))).filter(
    (d) => d === date,
  ).length;
}

/** A day. If it has to be whole, then one with any gaps in it is an error, as they may only be late. */
export async function fetchDay(
  date: string,
  fuels: Map<string, string>,
  whole: boolean,
): Promise<Day> {
  const paid = "balancing/settlement/indicative/cashflows/all";
  const moved = "balancing/settlement/indicative/volumes/all";
  const [made, sun, market, system, forecast, bidPaid, offerPaid, bidMoved, offerMoved] =
    await Promise.all([
      rows(`datasets/FUELHH?settlementDateFrom=${date}&settlementDateTo=${date}`),
      rows(
        `generation/actual/per-type/wind-and-solar?from=${date}&to=${date}&settlementPeriodFrom=1&settlementPeriodTo=50`,
      ),
      // The day starts at midnight here, which in summer is 11pm the day before in UTC
      rows(
        `balancing/pricing/market-index?from=${shift(date, -1)}T23:00Z&to=${shift(date, 1)}T00:00Z&dataProviders=APXMIDP`,
      ),
      rows(`balancing/settlement/system-prices/${date}`),
      rows(`forecast/generation/wind/history?publishTime=${shift(date, -1)}T17:00Z`),
      rows(`${paid}/bid/${date}`),
      rows(`${paid}/offer/${date}`),
      rows(`${moved}/bid/${date}`),
      rows(`${moved}/offer/${date}`),
    ]);
  const half = halvesIn(date);
  if (system.length !== half) throw new Error("Some of the balancing prices aren't in yet");
  const list = (all: Row[], value: string, is: (r: Row) => boolean = () => true) => {
    const out = new Array<number | null>(half).fill(null);
    for (const r of all) {
      const i = Number(r.settlementPeriod) - 1;
      if (r.settlementDate === date && i < half && is(r) && r.volume !== 0) {
        out[i] = (out[i] ?? 0) + Number(r[value] ?? 0);
      }
    }
    return filled(out, value, whole);
  };
  // Now and again a half hour comes out as nothing at all from anyone, which it can't have been
  const real = new Set(
    made
      .filter((r) => r.fuelType === "NUCLEAR" && Number(r.generation) > 0)
      .map((r) => r.settlementPeriod),
  );
  const gw = (is: (fuel: string) => boolean) =>
    list(
      made.filter((r) => real.has(r.settlementPeriod)),
      "generation",
      (r) => is(String(r.fuelType)),
    ).map((n) => round(n / 1000, 2));
  const sum = (all: Row[], value: string, is: (fuel: string) => boolean = () => true) =>
    all.reduce(
      (n, r) => (is(fuels.get(String(r.bmUnit)) ?? "") ? n + Number(r[value] ?? 0) : n),
      0,
    );
  const all = (r: Row) => r.dataType === "Tagged";
  const wind = (f: string) => f === "WIND";
  const gas = (f: string) => f === "CCGT" || f === "OCGT";
  let solar: number[];
  try {
    solar = list(sun, "quantity", (r) => r.psrType === "Solar").map((n) => round(n / 1000, 2));
  } catch {
    solar = await solarShare(
      date,
      half,
      gw((f) => !isAbroad(f)).map((n, i) => n + Math.max(0, gw(isAbroad)[i])),
    );
  }
  return {
    date,
    made: {
      wind: gw(wind),
      solar,
      nuclear: gw((f) => f === "NUCLEAR"),
      other: gw((f) => !wind(f) && !gas(f) && f !== "NUCLEAR" && !isAbroad(f)),
      gas: gw(gas),
      abroad: gw(isAbroad),
    },
    price: list(market, "price").map((n) => round(n, 1)),
    system: list(system, "systemSellPrice").map((n) => round(n, 1)),
    grid: {
      windOff: round(-sum(bidMoved.filter(all), "totalVolumeAccepted", wind) / 1000, 1),
      windPaid: round(sum(bidPaid, "totalCashflow", wind) / 1e6, 2),
      gasOn: round(sum(offerMoved.filter(all), "totalVolumeAccepted", gas) / 1000, 1),
      gasPaid: round(sum(offerPaid, "totalCashflow", gas) / 1e6, 2),
      total: round((sum(bidPaid, "totalCashflow") + sum(offerPaid, "totalCashflow")) / 1e6, 2),
    },
    // Only on the hour, so the half hours between are drawn across and dropped again
    forecast: Array.from({ length: half / 2 }, (_, i) =>
      forecast.find((r) => r.settlementDate === date && Number(r.settlementPeriod) === i * 2 + 1),
    ).map((r) => {
      if (!r) throw new Error("Part of the forecast is missing");
      return round(Number(r.generation) / 1000, 2);
    }),
  };
}

/** Everyone's is a lot to ask for, and too many names won't fit in one address, so it goes a batch at a time. */
async function forUnits(units: string[], path: string) {
  const batches = Array.from({ length: Math.ceil(units.length / 150) }, (_, i) =>
    units.slice(i * 150, i * 150 + 150),
  );
  return (
    await Promise.all(
      batches.map((b) => rows(path + b.map((u) => `&bmUnit=${encodeURIComponent(u)}`).join(""))),
    )
  ).flat();
}

/** What one unit did in a day, by the half hour: MW generated, MWh it was paid to change by, and £ for it. Nothing's there for a part that never happened. */
export type Unit = {
  mw?: number[];
  down?: number[];
  up?: number[];
  downPaid?: number[];
  upPaid?: number[];
  about?: true;
};

/**
 * A unit that's off still uses a bit, which shows as just under nothing. Exactly nothing, this often, while
 * it meant to be running, is a meter that's not been read. Well under nothing is one that's in back to front.
 * That's only so of the first reading. Once it's been corrected, nothing means nothing, and the grid's totals agree.
 */
const UNREAD = { mw: 20, halves: 6 };
const FIRST_READING = "II";
const unreadable = (mw: number | null | undefined, plan: number) =>
  plan >= UNREAD.mw && (!mw || mw < -Math.max(UNREAD.mw, plan / 2));

/**
 * Every unit's day. Each has to say what it's about to run at, and that plus what it was then told to
 * change by is out by the next morning, and close. What the meters read takes about a week, and gets
 * corrected for months. Where one plainly hasn't been read, it's the plan that's used, and it says so.
 */
export async function fetchUnits(date: string, units: string[], metered: boolean) {
  const out: Record<string, Unit> = {};
  const wanted = new Set(units);
  const half = halvesIn(date);
  const add = (
    to: Record<string, Unit>,
    unit: unknown,
    what: Exclude<keyof Unit, "about">,
    period: unknown,
    n: number,
    places: number,
  ) => {
    if (!n || !wanted.has(String(unit))) return;
    const u = (to[String(unit)] ??= {});
    const list = (u[what] ??= new Array<number>(half).fill(0));
    list[Number(period) - 1] = round(list[Number(period) - 1] + n, places);
  };

  const indicative = "balancing/settlement/indicative";
  const [bids, offers, bidPaid, offerPaid, notified] = await Promise.all([
    rows(`${indicative}/volumes/all/bid/${date}`),
    rows(`${indicative}/volumes/all/offer/${date}`),
    rows(`${indicative}/cashflows/all/bid/${date}`),
    rows(`${indicative}/cashflows/all/offer/${date}`),
    forUnits(
      units,
      `datasets/PN/stream?from=${shift(date, -1)}T22:30Z&to=${shift(date, 1)}T00:30Z`,
    ),
  ]);
  for (const [volumes, flows, moved, paid] of [
    [bids, bidPaid, "down", "downPaid"],
    [offers, offerPaid, "up", "upPaid"],
  ] as const) {
    for (const r of volumes) {
      if (r.dataType === "Tagged") {
        add(out, r.bmUnit, moved, r.settlementPeriod, Number(r.totalVolumeAccepted ?? 0), 1);
      }
    }
    for (const r of flows) {
      add(out, r.bmUnit, paid, r.settlementPeriod, Number(r.totalCashflow ?? 0), 0);
    }
  }

  const plans: Record<string, Unit> = {};
  for (const r of notified) {
    if (r.settlementDate !== date) continue;
    const hours = (Date.parse(String(r.timeTo)) - Date.parse(String(r.timeFrom))) / 3_600_000;
    add(
      plans,
      r.bmUnit,
      "mw",
      r.settlementPeriod,
      (Number(r.levelFrom) + Number(r.levelTo)) * hours,
      3,
    );
  }
  if (!Object.keys(plans).length) throw new Error("No plans in yet");
  const planned = (unit: string, i: number) =>
    (plans[unit]?.mw?.[i] ?? 0) + ((out[unit]?.down?.[i] ?? 0) + (out[unit]?.up?.[i] ?? 0)) * 2;

  const read: Record<string, (number | null)[]> = {};
  const first = new Set<string>();
  if (metered) {
    for (const r of await forUnits(
      units,
      `datasets/B1610/stream?settlementDateFrom=${date}&settlementDateTo=${date}&settlementPeriodFrom=1&settlementPeriodTo=50`,
    )) {
      (read[String(r.bmUnit)] ??= new Array<number | null>(half).fill(null))[
        Number(r.settlementPeriod) - 1
      ] = Number(r.quantity ?? 0) * 2;
      if (r.settlementRunType === FIRST_READING) first.add(String(r.bmUnit));
    }
    if (!Object.keys(read).length) throw new Error("Nothing metered yet");
  }
  for (const unit of new Set([...Object.keys(out), ...Object.keys(plans), ...Object.keys(read)])) {
    const plan = Array.from({ length: half }, (_, i) => planned(unit, i));
    const unread = plan.map(
      (n, i) => (first.has(unit) || !read[unit]) && unreadable(read[unit]?.[i], n),
    );
    const about = !metered || unread.filter(Boolean).length >= UNREAD.halves;
    const mw = plan.map((n, i) =>
      Math.round(!metered || (about && unread[i]) ? n : (read[unit]?.[i] ?? 0)),
    );
    if (out[unit] || mw.some(Boolean)) out[unit] = { ...out[unit], mw, ...(about && { about }) };
  }
  return out;
}

const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);

/** Puts units together into the stations they're part of. What a station uses itself, or to fill up, isn't something it generated. */
export function inStations(
  units: Record<string, Unit>,
  stations: readonly { id: number; units: string[] }[],
  halves: number,
): Record<string, Shift> {
  const out: Record<string, Shift> = {};
  for (const s of stations) {
    const mine = s.units.flatMap((u) => units[u] ?? []);
    const add = (what: Exclude<keyof Unit, "about">) =>
      Array.from({ length: halves }, (_, i) => sum(mine.map((u) => u[what]?.[i] ?? 0)));
    const mw = add("mw").map((n) => Math.round(Math.max(0, n)));
    const down = add("down").map((n) => Math.round(Math.max(0, -n)));
    const up = add("up").map((n) => Math.round(Math.max(0, n)));
    const paid: [number, number] = [
      Math.round(sum(add("downPaid"))),
      Math.round(sum(add("upPaid"))),
    ];
    if (!sum(mw) && !sum(down) && !sum(up) && !paid[0] && !paid[1]) continue;
    out[s.id] = {
      ...(sum(mw) && { mw }),
      ...(sum(down) && { down }),
      ...(sum(up) && { up }),
      ...((paid[0] || paid[1]) && { paid }),
      ...(mine.some((u) => u.about) && { about: true as const }),
    };
  }
  return out;
}

/** What each unit planned to run at in one moment, and what it was to run at once it had been told to change. MW */
function levelsAt(time: number, plans: Row[], orders: Row[]) {
  const level = (r: Row) => {
    const [from, to] = [Date.parse(String(r.timeFrom)), Date.parse(String(r.timeTo))];
    if (from > time || to <= time) return null;
    return (
      Number(r.levelFrom) +
      ((Number(r.levelTo) - Number(r.levelFrom)) * (time - from)) / (to - from)
    );
  };
  const out = new Map<string, { plan: number; mw: number }>();
  for (const r of plans) {
    const mw = level(r);
    if (mw !== null) out.set(String(r.bmUnit), { plan: mw, mw });
  }
  // The newest order is the one that stands
  const newest = new Map<string, number>();
  for (const r of orders) {
    const mw = level(r);
    const unit = String(r.bmUnit);
    const order = Number(r.acceptanceNumber);
    if (mw === null || order <= (newest.get(unit) ?? -1)) continue;
    newest.set(unit, order);
    out.set(unit, { plan: out.get(unit)?.plan ?? 0, mw });
  }
  return out;
}

/** MWh each unit was told to change by in a half hour, from the orders, a minute at a time. Down is below nothing. */
export function toldIn(start: number, plans: Row[], orders: Row[]) {
  const out = new Map<string, { down: number; up: number }>();
  for (let m = 0; m < 30; m++) {
    for (const [unit, { plan, mw }] of levelsAt(start + (m + 0.5) * 60_000, plans, orders)) {
      if (mw === plan) continue;
      const u = out.get(unit) ?? { down: 0, up: 0 };
      u[mw < plan ? "down" : "up"] += (mw - plan) / 60;
      out.set(unit, u);
    }
  }
  return out;
}

/** Elexon adds up what everyone was told about 20 minutes after each half hour, so the last one or two can still be to come. */
const LATE = 2;

/** Today up to this minute. The half hour we're in goes by what each station should be doing now, as it's not been added up yet. */
export async function fetchLive(
  stations: readonly { id: number; units: string[] }[],
  now = new Date(),
): Promise<Live> {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    dateStyle: "short",
  }).format(now);
  const half = halvesIn(date);
  const starts = Array.from(
    { length: 56 },
    (_, i) => Date.parse(`${shift(date, -1)}T22:00Z`) + i * 1_800_000,
  );
  const midnight = starts.find(
    (t) =>
      new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", dateStyle: "short" }).format(
        new Date(t),
      ) === date,
  )!;
  const at = Math.min(half - 1, Math.floor((now.getTime() - midnight) / 1_800_000));
  const iso = (t: number) => `${new Date(t).toISOString().slice(0, 16)}Z`;
  const all = stations.flatMap((s) => s.units);
  const [units, market, made, orders, plans] = await Promise.all([
    fetchUnits(date, all, false),
    rows(
      `balancing/pricing/market-index?from=${iso(midnight)}&to=${iso(now.getTime())}&dataProviders=APXMIDP`,
    ),
    rows(
      `datasets/FUELINST?publishDateTimeFrom=${iso(now.getTime() - 1_800_000)}&publishDateTimeTo=${iso(now.getTime())}`,
    ),
    // Orders given in the last few hours can still be standing
    rows(
      `datasets/BOALF/stream?from=${iso(now.getTime() - 4 * 3_600_000)}&to=${iso(now.getTime() + 1_800_000)}`,
    ),
    Promise.all(
      Array.from({ length: Math.min(LATE, at) + 1 }, (_, i) =>
        rows(
          `balancing/physical/all?dataset=PN&settlementDate=${date}&settlementPeriod=${at + 1 - i}`,
        ),
      ),
    ).then((all) => all.flat()),
  ]);

  for (let i = Math.max(0, at - LATE); i < at; i++) {
    if (Object.values(units).some((u) => u.down?.[i] || u.up?.[i])) continue;
    for (const [u, { down, up }] of toldIn(midnight + i * 1_800_000, plans, orders)) {
      if (!all.includes(u)) continue;
      const unit = (units[u] ??= {});
      const put = (list: number[] | undefined, n: number) =>
        Array.from({ length: half }, (_, k) => (k === i ? n : (list?.[k] ?? 0)));
      unit.mw = put(unit.mw, Math.round((unit.mw?.[i] ?? 0) + (down + up) * 2));
      unit.down = put(unit.down, round(down, 1));
      unit.up = put(unit.up, round(up, 1));
    }
  }

  const levels = levelsAt(now.getTime(), plans, orders);
  for (const u of all) {
    const { plan, mw } = levels.get(u) ?? { plan: 0, mw: 0 };
    const unit = units[u] ?? (plan || mw ? (units[u] = {}) : null);
    if (!unit) continue;
    // The plans run on past now, and those haven't happened
    const upTo = (list: number[] | undefined, last: number) =>
      Array.from({ length: at + 1 }, (_, i) => (i === at ? last : (list?.[i] ?? 0)));
    unit.mw = upTo(unit.mw, Math.round(mw));
    unit.down = upTo(unit.down, Math.min(0, mw - plan) / 2);
    unit.up = upTo(unit.up, Math.max(0, mw - plan) / 2);
  }

  const paid = new Array<number | null>(at + 1).fill(null);
  for (const r of market) {
    if (r.settlementDate === date && Number(r.volume) && Number(r.settlementPeriod) <= at + 1) {
      paid[Number(r.settlementPeriod) - 1] = Number(r.price);
    }
  }
  const known = paid.flatMap((n, i) => (n === null ? [] : [i]));
  // A price that isn't out yet is taken to be the same as the nearest one that is
  const price = paid.map(
    (n, i) =>
      n ??
      (known.length
        ? paid[known.reduce((a, b) => (Math.abs(b - i) < Math.abs(a - i) ? b : a))]!
        : 0),
  );
  const newest = made.reduce((t, r) => (String(r.startTime) > t ? String(r.startTime) : t), "");
  const gw = (is: (fuel: string) => boolean) =>
    round(
      sum(
        made
          .filter((r) => r.startTime === newest && is(String(r.fuelType)))
          .map((r) => Math.max(0, Number(r.generation))),
      ) / 1000,
      1,
    );
  return {
    at: now.toISOString(),
    date,
    price: price.map((n) => round(n, 1)),
    wind: gw((f) => f === "WIND"),
    gas: gw((f) => f === "CCGT" || f === "OCGT"),
    total: gw(() => true),
    all: inStations(units, stations, at + 1),
  };
}
