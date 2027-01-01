import type { Day } from "./day";

/** What a station runs on. */
export const KIND_NAMES = {
  wind: "Wind",
  solar: "Solar",
  nuclear: "Nuclear",
  gas: "Gas",
  biomass: "Biomass",
  hydro: "Hydro",
  pumped: "Pumped hydro",
  battery: "Battery",
} as const;
export type StationKind = keyof typeof KIND_NAMES;

/** £ and GWh over the whole year. Down is what it was told not to generate, and up is what it was asked to generate on top. */
export type Totals = {
  gwh: number;
  gwa: number | null;
  down: number;
  downPaid: number;
  up: number;
  upPaid: number;
};
export interface Station extends Totals {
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
}

/** Every station, and the last day there's anything from them for */
export type Stations = { to: string; all: Station[] };

/** One station's day: MW by the half hour, MWh it was moved by, and £ for that. What never happened is left out. About means at least some of it's what it planned, for want of a meter reading. */
export type Shift = {
  mw?: number[];
  down?: number[];
  up?: number[];
  paid?: [down: number, up: number];
  about?: true;
};
/** Planned is before any of the meters have been read */
export type StationDay = { date: string; planned?: true; all: Record<string, Shift> };

/** Today so far, from midnight to now. Wind, gas and everything together are GW this minute, the whole country's. */
export type Live = {
  at: string;
  date: string;
  price: number[];
  wind: number;
  gas: number;
  total: number;
  all: Record<string, Shift>;
};

/** All the map needs to know of a day */
export type Priced = Pick<Day, "date" | "price">;

/** The days are kept a week to a file. This is which one a day's in. */
export const fileOf = (date: string) => Math.floor(Date.parse(date) / 604_800_000);

const sum = (all: number[] = []) => all.reduce((a, b) => a + b, 0);

/** A station's day added up. */
export function dayTotals(shift: Shift | undefined, day: Priced): Totals {
  const mw = shift?.mw ?? [];
  const all = sum(mw);
  return {
    gwh: all / 2000,
    gwa: all ? sum(mw.map((n, i) => n * (day.price[i] ?? 0))) / all : null,
    down: sum(shift?.down) / 1000,
    downPaid: shift?.paid?.[0] ?? 0,
    up: sum(shift?.up) / 1000,
    upPaid: shift?.paid?.[1] ?? 0,
  };
}
