import { MADE, gwh, type Day, type Made, type Power } from "./day";
import type { Seen } from "./seen";

/*
 * Who's in the picture, and what each of them's up to. They don't speak: how they look is worked out from
 * how much power there is from each.
 */

/** From left to right. The last one's out at sea. */
export const CAST = ["wind", "solar", "nuclear", "gas", "battery", "abroad"] as const;

export type Blow = "gale" | "breezy" | "light" | "calm";
/** GW from the big wind farms */
export const blowOf = (gw: number): Blow =>
  gw >= 14 ? "gale" : gw >= 9 ? "breezy" : gw >= 4.5 ? "light" : "calm";

/** How hard something that burns fuel, or lets water through, is going */
export type Work = "off" | "low" | "some" | "hard";
/** What a store's up to. Over a day or a year, it's been both */
export type Store = "filling" | "emptying" | "both" | "resting";

export type Doing = {
  blow: Blow;
  sun: "set" | "low" | "some" | "big";
  /** How light it is, 0 to 1 */
  light: number;
  /** Going by how much of the power's gas */
  gas: Work;
  battery: Exclude<Store, "both">;
  abroad: "in" | "out" | "still";
};

/** Less than this is as good as nothing, GW */
const STILL = 0.15;
const way = <T>(gw: number, up: T, down: T, still: T) =>
  gw > STILL ? up : gw < -STILL ? down : still;

/** GW from each, in one half hour or on average over the lot. */
const levels = (made: Day["made"], at: number | null) =>
  Object.fromEntries(
    MADE.map((m) => [
      m,
      at === null ? made[m].reduce((a, b) => a + b, 0) / made[m].length : made[m][at],
    ]),
  ) as Record<Made, number>;

export function doing(day: Pick<Day, "made">, at: number | null): Doing {
  const gw = levels(day.made, at);
  const whole = at === null;
  const gas = gw.gas / MADE.reduce((n, m) => n + Math.max(0, gw[m]), 0);
  // The sun's only up for part of the day, so a day's average is a good bit under what it got to
  const solar = whole ? gw.solar * 3 : gw.solar;
  return {
    blow: blowOf(gw.wind),
    sun: solar < 0.05 ? "set" : solar < 2 ? "low" : solar < 6 ? "some" : "big",
    light: whole ? 1 : Math.min(1, Math.sqrt(gw.solar / 1.5)),
    gas: gas > 0.35 ? "hard" : gas > 0.2 ? "some" : gas > 0.08 ? "low" : "off",
    // Over a day it's been both
    battery: whole ? "resting" : way(gw.battery, "emptying", "filling", "resting"),
    abroad: way(gw.abroad, "in", "out", "still"),
  };
}

/** What to put under each of them: GW in one half hour, or GWh over the lot. */
export function amount(day: Power, who: Made, at: number | null) {
  if (at !== null) return { n: day.made[who][at], unit: "GW" };
  const net = day.made[who].reduce((a, b) => a + b, 0) / 2;
  return { n: who === "abroad" ? net : gwh(day, who), unit: "GWh" };
}

/** What a site's character is up to, going by how close it is to the most that site's done all year. */
export function siteDoing({ mw, most }: Pick<Seen, "mw" | "most">, whole: boolean) {
  const part = most ? Math.abs(mw) / most : 0;
  const some = <T>([off, low, mid, high]: [T, T, T, T], of = part) =>
    of > 0.7 ? high : of > 0.35 ? mid : of > 0.03 ? low : off;
  // A store's average is small even when it's busy, as it spends half its time filling up
  const idle = whole ? Math.abs(mw) < 0.5 : part <= 0.03;
  const store: Store = idle ? "resting" : whole ? "both" : mw < 0 ? "filling" : "emptying";
  return {
    blow: some<Blow>(["calm", "light", "breezy", "gale"]),
    // The sun's only up for part of the day, so an average is a good bit under what it got to
    sun: some<Doing["sun"]>(["set", "low", "some", "big"], whole ? part * 3 : part),
    work: some<Work>(["off", "low", "some", "hard"]),
    store,
  };
}
