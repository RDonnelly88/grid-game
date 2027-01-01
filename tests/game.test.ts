import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  bernieSays,
  blowOf,
  celiaSays,
  gailSays,
  gridSays,
  headline,
  islaSays,
  nowSays,
  raySays,
  standfirst,
  why,
} from "@/lib/cast";
import { BRITAIN, MAP } from "@/lib/coast";
import {
  MADE,
  average,
  averageOver,
  batteryDay,
  earned,
  earnedOver,
  forecastGwh,
  gwh,
  weekday,
  type Day,
  type Made,
} from "@/lib/day";
import { fetchUnits, inStations, toldIn } from "@/lib/elexon";
import { KIND_NAMES, dayTotals, fileOf, type StationDay, type Stations } from "@/lib/station";
import {
  KINDS,
  ROUNDS,
  banked,
  pickWeek,
  readGame,
  results,
  settle,
  weeks,
  type Call,
  type Kind,
} from "@/lib/week";

import { normal, random } from "./random";

const days = JSON.parse(readFileSync("public/days/days.json", "utf8")) as Day[];
const starts = weeks(days);

/** What each week scores for someone who always calls it the same way, in order. */
const play = (guess: (today: Day, tomorrow: Day, lately: Day[]) => Call) =>
  starts
    .map((s) =>
      banked(
        results(
          days,
          s,
          Array.from({ length: ROUNDS }, (_, i) =>
            guess(days[s + i], days[s + i + 1], days.slice(s + i - 4, s + i + 1)),
          ),
        ),
      ),
    )
    .toSorted((a, b) => a - b);
const middle = (all: number[]) => all[Math.floor(all.length / 2)];

describe("the days", () => {
  it("are all there, and whole", () => {
    expect(days.length).toBeGreaterThan(350);
    for (const [i, d] of days.entries()) {
      if (i) expect(Date.parse(d.date) - Date.parse(days[i - 1].date)).toBe(86_400_000);
      const halves = d.price.length;
      expect([46, 48, 50]).toContain(halves);
      for (const m of MADE) expect(d.made[m], `${m} on ${d.date}`).toHaveLength(halves);
      expect(d.system).toHaveLength(halves);
      expect(d.forecast).toHaveLength(halves / 2);
      for (const n of [
        ...MADE.flatMap((m) => d.made[m]),
        ...d.price,
        ...d.system,
        ...d.forecast,
        ...Object.values(d.grid),
      ]) {
        expect(Number.isFinite(n), d.date).toBe(true);
      }
      expect(Math.min(...d.made.wind, ...d.made.nuclear), d.date).toBeGreaterThan(0);
    }
  });

  it("weight what's earned by when it was generated", () => {
    const flat = {
      ...days[0],
      price: [10, 30],
      made: { ...days[0].made, wind: [3, 1], solar: [0, 5] },
    };
    expect(average(flat)).toBe(20);
    expect(earned(flat, "wind")).toBe(15);
    expect(earned(flat, "solar")).toBe(30);
  });

  it("have a battery that fills before it empties", () => {
    for (const d of days) {
      const b = batteryDay(d);
      expect(b.empty, d.date).toBeGreaterThanOrEqual(b.fill + 4);
      expect(b.made).toBeCloseTo(b.sold - b.bought);
    }
  });
});

it("over a year, wind and solar earn under the average and gas over it", () => {
  const part = (m: Made) => earnedOver(days, m) / averageOver(days);
  expect(part("wind")).toBeGreaterThan(0.85);
  expect(part("wind")).toBeLessThan(0.96);
  expect(part("solar")).toBeLessThan(part("wind"));
  expect(part("nuclear")).toBeCloseTo(1, 1);
  expect(part("gas")).toBeGreaterThan(1.1);
  expect(earnedOver([days[9]], "wind")).toBe(earned(days[9], "wind"));
});

describe("a call", () => {
  const day = days[41];
  const right = { wind: gwh(day, "wind"), price: average(day) };

  it("gets everything for being spot on, and never less than nothing", () => {
    expect(settle(day, right).total).toBe(100);
    expect(settle(day, { wind: 9999, price: 9999 }).total).toBe(0);
  });

  it("loses the same for being over as under", () => {
    expect(settle(day, { wind: right.wind + 20, price: right.price - 5 })).toMatchObject({
      windPoints: 40,
      pricePoints: 45,
    });
    expect(settle(day, { wind: right.wind - 20, price: right.price + 5 })).toMatchObject({
      windPoints: 40,
      pricePoints: 45,
    });
  });
});

describe("a week", () => {
  it("can be found of every kind, however the luck falls", () => {
    for (const kind of Object.keys(KINDS) as Kind[]) {
      for (const luck of [0, 0.5, 0.999]) expect(starts).toContain(pickWeek(days, kind, luck));
    }
  });

  it("goes better for knowing the tricks than for copying what's there", () => {
    const next = random(7);
    const guessing = play((t, m) => ({
      wind: forecastGwh(m) + normal(next) * 80,
      price: average(t) + normal(next) * 25,
    }));
    const copying = play((t, m) => ({ wind: forecastGwh(m), price: average(t) }));
    const tricks = play((t, m, lately) => {
      const over = lately.reduce((n, d) => n + forecastGwh(d) - gwh(d, "wind"), 0) / lately.length;
      const wind = forecastGwh(m) - (Math.max(0, over) * forecastGwh(m)) / 300;
      const price = average(t) * (1 - (wind - gwh(t, "wind")) / 1000);
      return { wind, price: price + ({ Monday: 8, Saturday: -5 }[weekday(m.date)] ?? 0) };
    });
    expect(middle(copying)).toBeGreaterThan(middle(guessing) + 30);
    expect(middle(tricks)).toBeGreaterThan(middle(copying) + 30);
  });

  it("is only carried on if it makes sense", () => {
    const good = { from: "2026-03-01", calls: [{ wind: 200, price: 90 }] };
    expect(readGame(good)).toEqual(good);
    // One from when there were bets
    expect(readGame({ from: "2026-03-01", calls: [{ wind: 200, price: 90, mw: 10 }] })).toEqual(
      good,
    );
    for (const bad of [
      null,
      3,
      {},
      { from: 3, calls: [] },
      { from: "x", calls: [{ wind: "lots", price: 1 }] },
      { from: "x", calls: [{ wind: 1 }] },
    ]) {
      expect(readGame(bad)).toBeNull();
    }
  });
});

it("everyone's always got something sensible to say", () => {
  for (let i = 7; i < days.length; i++) {
    const [y, d] = [days[i - 1], days[i]];
    const said = [
      ...gailSays(d),
      ...raySays(d),
      ...celiaSays(d),
      ...bernieSays(d),
      ...gridSays(d),
      headline(d),
      standfirst(d),
      why(y, d),
      ...islaSays(days.slice(i - 7, i), d),
    ];
    for (const s of said) {
      expect(s, d.date).not.toMatch(/NaN|undefined|Infinity|['"—]|about \*\*−/);
      expect(s.length).toBeGreaterThan(5);
    }
  }
});

describe("the map", () => {
  const { to, all: stations } = JSON.parse(
    readFileSync("public/days/stations.json", "utf8"),
  ) as Stations;
  const seen = days.filter((d) => d.date <= to);
  const weeksOf = new Map(
    [...new Set(seen.map((d) => fileOf(d.date)))].map((k) => [
      k,
      JSON.parse(readFileSync(`public/days/map/${k}.json`, "utf8")) as StationDay[],
    ]),
  );
  const on = (date: string) => weeksOf.get(fileOf(date))?.find((d) => d.date === date);

  it("has every station on it, once", () => {
    expect(BRITAIN.startsWith("M")).toBe(true);
    expect(stations.length).toBeGreaterThan(250);
    expect(new Set(stations.map((s) => s.name + s.kind)).size).toBe(stations.length);
    for (const s of stations) {
      expect(Object.keys(KIND_NAMES)).toContain(s.kind);
      expect(s.x > 0 && s.x < MAP.width && s.y > 0 && s.y < MAP.height, s.name).toBe(true);
    }
  });

  // Now and again Elexon never puts one out, like 8 December 2026
  it("has nearly every day up to the last one", () => {
    expect(seen.length).toBeGreaterThan(330);
    expect(seen.filter((d) => !on(d.date)).length).toBeLessThan(5);
  });

  it("adds up to what the year says", () => {
    const sums = new Map(stations.map((s) => [s.id, { mwh: 0, earned: 0, down: 0, paid: 0 }]));
    for (const d of seen) {
      for (const s of stations) {
        const shift = on(d.date)?.all[s.id];
        const t = dayTotals(shift, d);
        const sum = sums.get(s.id)!;
        sum.mwh += t.gwh * 1000;
        sum.earned += t.gwh * 1000 * (t.gwa ?? 0);
        sum.down += t.down * 1000;
        sum.paid += t.downPaid;
        for (const list of [shift?.mw, shift?.down, shift?.up]) {
          if (list) expect(list.length, `${s.name} on ${d.date}`).toBe(d.price.length);
        }
      }
    }
    for (const s of stations) {
      const sum = sums.get(s.id)!;
      expect(Math.abs(sum.mwh / 1000 - s.gwh), s.name).toBeLessThan(0.1);
      expect(Math.abs(sum.down / 1000 - s.down), s.name).toBeLessThan(0.1);
      expect(sum.paid, s.name).toBe(s.downPaid);
      if (s.gwh > 1) expect(Math.abs(sum.earned / sum.mwh - s.gwa!), s.name).toBeLessThan(0.1);
    }
  });

  it("agrees with the country’s wind, less what isn’t metered on its own", () => {
    const wind = new Set(stations.filter((s) => s.kind === "wind").map((s) => String(s.id)));
    for (const d of seen.filter((s) => on(s.date))) {
      const mine = Object.entries(on(d.date)!.all).reduce(
        (n, [id, s]) => n + (wind.has(id) ? dayTotals(s, d).gwh : 0),
        0,
      );
      expect(mine / gwh(d, "wind"), d.date).toBeGreaterThan(0.6);
      expect(mine / gwh(d, "wind"), d.date).toBeLessThan(1.15);
    }
  });
});

describe("right now", () => {
  it("gives everyone something to say, whatever it’s doing", () => {
    for (const wind of [0.3, 7, 12, 20]) {
      for (const part of [0, 0.2, 0.6]) {
        for (const sun of [0, 0.2, 0.9]) {
          for (const battery of [0, 900]) {
            for (const who of ["gail", "ray", "celia", "bernie"] as const) {
              for (const s of nowSays(who, {
                at: `2027-01-01T0${Math.round(part * 9)}:00Z`,
                wind,
                gas: part * 30,
                blow: blowOf(wind * 24),
                sun,
                gasPart: part,
                battery,
              })) {
                expect(s).not.toMatch(/NaN|undefined|['"—]/);
              }
            }
          }
        }
      }
    }
  });
});

describe("what a station generated", () => {
  const halves = Array.from({ length: 48 }, (_, i) => i);
  const date = "2026-12-21";
  const at = (i: number) => new Date(Date.parse(`${date}T00:00Z`) + i * 1_800_000).toISOString();
  /** Everyone plans 400 MW all day, and the grid takes 100 MW off the first one in the first half hour */
  const elexon = (meters: Record<string, (i: number) => number>, run = "II") =>
    vi.stubGlobal("fetch", (url: string) => {
      const units = [...url.matchAll(/bmUnit=([^&]+)/g)].map((m) => m[1]);
      const each = (row: (unit: string, i: number) => object) =>
        units.flatMap((bmUnit) =>
          halves.map((i) => ({
            settlementDate: date,
            settlementPeriod: i + 1,
            bmUnit,
            ...row(bmUnit, i),
          })),
        );
      if (url.includes("/PN/")) {
        return Response.json(
          each((_, i) => ({ timeFrom: at(i), timeTo: at(i + 1), levelFrom: 400, levelTo: 400 })),
        );
      }
      if (url.includes("/B1610/")) {
        return Response.json(
          Object.keys(meters).length
            ? each((unit, i) => ({ quantity: meters[unit](i) / 2, settlementRunType: run }))
            : [],
        );
      }
      if (url.includes("volumes/all/bid")) {
        return Response.json({
          data: [
            { dataType: "Tagged", bmUnit: "T_A-1", settlementPeriod: 1, totalVolumeAccepted: -50 },
          ],
        });
      }
      return Response.json({ data: [] });
    });
  const total = (all: number[] = []) => all.reduce((a, b) => a + b, 0) / 2;
  afterEach(() => void vi.unstubAllGlobals());

  it("is the plan and what it was told to change, until the meters are in", async () => {
    elexon({});
    const { "T_A-1": a } = await fetchUnits(date, ["T_A-1"], false);
    expect(a.about).toBe(true);
    expect(a.mw?.slice(0, 2)).toEqual([300, 400]);
    await expect(fetchUnits(date, ["T_A-1"], true)).rejects.toThrow("Nothing metered yet");
  });

  it("is what the meters say, unless they weren’t read or are back to front", async () => {
    elexon({
      "T_OK-1": () => 380,
      "T_UNREAD-1": () => 0,
      "T_BACKWARDS-1": () => -395,
      "T_BROKE-1": (i) => (i < 10 ? 390 : -3),
    });
    const units = await fetchUnits(
      date,
      ["T_OK-1", "T_UNREAD-1", "T_BACKWARDS-1", "T_BROKE-1"],
      true,
    );
    expect([total(units["T_OK-1"].mw), units["T_OK-1"].about]).toEqual([9120, undefined]);
    expect([total(units["T_UNREAD-1"].mw), units["T_UNREAD-1"].about]).toEqual([9600, true]);
    expect([total(units["T_BACKWARDS-1"].mw), units["T_BACKWARDS-1"].about]).toEqual([9600, true]);
    // One that broke down really did stop
    expect([total(units["T_BROKE-1"].mw), units["T_BROKE-1"].about]).toEqual([
      1950 - 57,
      undefined,
    ]);
  });

  it("takes the meters’ word for it once they’ve been corrected", async () => {
    elexon({ "T_OFF-1": () => 0 }, "SF");
    expect((await fetchUnits(date, ["T_OFF-1"], true))["T_OFF-1"]).toBeUndefined();
  });

  it("adds a station’s units together, and doesn’t count what it uses itself", () => {
    const all = inStations(
      {
        "T_A-1": { mw: [100, -5], down: [-10, 0], downPaid: [500, 0] },
        "T_A-2": { mw: [50, -5], about: true },
      },
      [
        { id: 7, units: ["T_A-1", "T_A-2"] },
        { id: 8, units: ["T_B-1"] },
      ],
      2,
    );
    expect(all).toEqual({ 7: { mw: [150, 0], down: [10, 0], paid: [500, 0], about: true } });
  });
});

describe("a half hour that Elexon hasn't added up yet", () => {
  const start = Date.parse("2026-12-31T10:00Z");
  const row = (
    bmUnit: string,
    from: number,
    to: number,
    levelFrom: number,
    levelTo: number,
    acceptanceNumber?: number,
  ) => ({
    bmUnit,
    timeFrom: new Date(start + from * 60_000).toISOString(),
    timeTo: new Date(start + to * 60_000).toISOString(),
    levelFrom,
    levelTo,
    acceptanceNumber,
  });

  it("goes by the orders, and the newest one where there are two", () => {
    const plans = [
      row("WIND", 0, 30, 100, 100),
      row("GAS", 0, 30, 0, 0),
      row("LEFT", 0, 30, 50, 50),
    ];
    const orders = [
      row("WIND", 0, 30, 0, 0, 2),
      row("WIND", 0, 30, 80, 80, 1),
      row("GAS", 15, 45, 200, 200, 1),
    ];
    const told = toldIn(start, plans, orders);
    expect(told.get("WIND")!.down).toBeCloseTo(-50);
    expect(told.get("WIND")!.up).toBe(0);
    expect(told.get("GAS")!.up).toBeCloseTo(50);
    expect(told.has("LEFT")).toBe(false);
  });
});
