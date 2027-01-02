import { MADE, type Day, type Flows, type FromSites, type Made, type Stores } from "./day";

/** What a station runs on. */
export const KIND_NAMES = {
  wind: "Wind",
  solar: "Solar",
  nuclear: "Nuclear",
  gas: "Gas",
  diesel: "Diesel",
  biomass: "Biomass",
  hydro: "Hydro",
  pumped: "Pumped hydro",
  battery: "Battery",
} as const;
export type StationKind = keyof typeof KIND_NAMES;
/** What to call one of them. */
export const SITE_NAMES: Record<StationKind, string> = {
  wind: "Wind farm",
  solar: "Solar site",
  nuclear: "Nuclear plant",
  gas: "Gas plant",
  diesel: "Diesel plant",
  biomass: "Biomass plant",
  hydro: "Hydro plant",
  pumped: "Pumped hydro",
  battery: "Battery",
};

/** Ones that have to be filled up before there's anything to get out of them. */
export const isStore = (kind: StationKind): kind is "battery" | "pumped" =>
  kind === "battery" || kind === "pumped";

/** £ and GWh. Down is what it was told not to generate, and up is what it was asked to generate on top. */
export type Totals = {
  gwh: number;
  gwa: number | null;
  /** What it took to fill up, and the price it did it at. Nothing, for anything that isn't a store */
  filled: number;
  filledAt: number | null;
  down: number;
  downPaid: number;
  up: number;
  upPaid: number;
};
export type Station = {
  id: number;
  name: string;
  kind: StationKind;
  lon: number;
  lat: number;
  /** Put at the nearest town or village, as nobody's written down quite where it is */
  near: boolean;
  /** The most it generated in any half hour all year, MW */
  most: number;
  /** Where it is on the map, nudged apart from anything it'd be on top of */
  x: number;
  y: number;
} & Totals;

/** Every station, and the last day there's anything from them for */
export type Stations = { to: string; all: Station[] };

/** What a station is, and the units Elexon knows it by. */
export type Listed = { id: number; kind: StationKind; units: string[] };

/** One station's day: MW by the half hour, which goes below nothing for a store that's filling up, MWh it was moved by, and £ for that. What never happened is left out. About means at least some of it's what it planned, for want of a meter reading. */
export type Shift = {
  mw?: number[];
  down?: number[];
  up?: number[];
  paid?: [down: number, up: number];
  about?: true;
};
/** Planned is before any of the meters have been read */
export type StationDay = { date: string; planned?: true; all: Record<string, Shift> };

/** Today so far, from midnight to now, with the half hour we're in at the end. */
export type Live = Omit<Day, "forecast"> & {
  at: string;
  all: Record<string, Shift>;
};

/** All the map needs to know of a day */
export type Priced = Pick<Day, "date" | "price">;

/** Days that have finished since the ones the site was built with, and what each station did on them. */
export type Since = { days: Day[]; stations: StationDay[] };

/** The days are kept a week to a file. This is which one a day's in. */
export const fileOf = (date: string) => Math.floor(Date.parse(date) / 604_800_000);

const sum = (all: number[] = []) => all.reduce((a, b) => a + b, 0);

/** MWh generated and what it earned at the market price, and the same for what went on filling up. */
export function soldAndFilled(mw: number[], price: number[]) {
  const side = (of: (n: number) => number) => {
    const all = mw.map((n) => Math.max(0, of(n)) / 2);
    return { mwh: sum(all), worth: sum(all.map((n, i) => n * (price[i] ?? 0))) };
  };
  return { sold: side((n) => n), filled: side((n) => -n) };
}

/**
 * £ for what it planned, at the market price. By the time it's told to generate less it's already sold that
 * power, and it keeps the money. What it's asked for on top, it hadn't sold. A store pays for what it planned to fill up with.
 */
export const soldFor = (shift: Shift | undefined, price: number[]) =>
  sum(
    price.map(
      (p, i) => ((shift?.mw?.[i] ?? 0) / 2 + (shift?.down?.[i] ?? 0) - (shift?.up?.[i] ?? 0)) * p,
    ),
  );

/** A station's day added up. */
export function dayTotals(shift: Shift | undefined, day: Priced): Totals & { sold: number } {
  const { sold, filled } = soldAndFilled(shift?.mw ?? [], day.price);
  return {
    gwh: sold.mwh / 1000,
    gwa: sold.mwh ? sold.worth / sold.mwh : null,
    filled: filled.mwh / 1000,
    filledAt: filled.mwh ? filled.worth / filled.mwh : null,
    down: sum(shift?.down) / 1000,
    downPaid: shift?.paid?.[0] ?? 0,
    up: sum(shift?.up) / 1000,
    upPaid: shift?.paid?.[1] ?? 0,
    sold: soldFor(shift, day.price),
  };
}

/** Which colour a station is on the charts. */
const madeFrom = (kind: StationKind): Made =>
  kind === "hydro" || kind === "diesel" ? "other" : kind;

/** GW that everybody was told to change by, by the half hour: more, and less. */
export function changedIn(
  all: Record<string, Shift>,
  stations: readonly { id: number; kind: StationKind }[],
  halves: number,
): Flows {
  const none = () =>
    Object.fromEntries(MADE.map((m) => [m, new Array<number>(halves).fill(0)])) as Flows["from"];
  const out = { from: none(), to: none() };
  for (const s of stations) {
    const shift = all[s.id] as Shift | undefined;
    const made = madeFrom(s.kind);
    for (const [i, mwh] of (shift?.up ?? []).entries()) out.from[made][i] += mwh / 500;
    for (const [i, mwh] of (shift?.down ?? []).entries()) out.to[made][i] += mwh / 500;
  }
  return out;
}

/** What it took to keep everything balanced: GWh, and £m. */
export function gridFrom(
  all: Record<string, Shift>,
  stations: readonly { id: number; kind: StationKind }[],
): Day["grid"] {
  const of = (kind: StationKind | null, n: (s: Shift) => number, per: number) =>
    Number(
      (
        sum(stations.flatMap((s) => (kind && s.kind !== kind ? [] : n(all[s.id] ?? {})))) / per
      ).toFixed(2),
    );
  return {
    windOff: of("wind", (s) => sum(s.down), 1000),
    windPaid: of("wind", (s) => s.paid?.[0] ?? 0, 1e6),
    gasOn: of("gas", (s) => sum(s.up), 1000),
    gasPaid: of("gas", (s) => s.paid?.[1] ?? 0, 1e6),
    total: of(null, (s) => sum(s.paid), 1e6),
  };
}

/**
 * GW from all the biomass, by the half hour, and from all the batteries and all the pumped hydro: what they
 * gave, and that less what they took.
 */
export function fromSites(
  all: Record<string, Shift>,
  stations: readonly { id: number; kind: StationKind }[],
  halves: number,
): FromSites {
  const of = (kind: StationKind, way: (mw: number) => number) => {
    const out = new Array<number>(halves).fill(0);
    for (const s of stations) {
      if (s.kind !== kind) continue;
      for (const [i, mw] of (all[s.id]?.mw ?? []).entries()) out[i] += way(mw) / 1000;
    }
    return out.map((gw) => Number(gw.toFixed(2)));
  };
  const both = (way: (mw: number) => number): Stores => ({
    pumped: of("pumped", way),
    battery: of("battery", way),
  });
  const given = (mw: number) => Math.max(0, mw);
  return { net: both((mw) => mw), gave: both(given), biomass: of("biomass", given) };
}
