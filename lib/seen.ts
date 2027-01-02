import type { Priced, Shift, Station, StationDay, StationKind, Totals } from "./station";
import { dayTotals, isStore } from "./station";
import { num } from "./units";

/* What there is to see of each station on the map, whether that's over a day, at one time in it or over the year. */

export const INK: Record<StationKind, string> = {
  wind: "var(--source-wind)",
  solar: "var(--source-solar)",
  nuclear: "var(--source-nuclear)",
  gas: "var(--source-gas)",
  diesel: "var(--source-diesel)",
  biomass: "var(--source-biomass)",
  hydro: "var(--source-other)",
  pumped: "var(--source-pumped)",
  battery: "var(--source-battery)",
};

/** What to draw on top of that, which is dark where the colour's too light for white */
export const ON: Record<StationKind, string> = {
  wind: "#ffffff",
  solar: "#ffffff",
  nuclear: "#ffffff",
  gas: "#ffffff",
  diesel: "var(--on-diesel, #ffffff)",
  biomass: "var(--on-biomass, #ffffff)",
  hydro: "#ffffff",
  pumped: "#ffffff",
  battery: "#ffffff",
};

export type Seen = Station & {
  /** What it did over the whole of it, and £ for what it sold, if that's known yet */
  now: Totals & { sold: number | null };
  shift?: Shift;
  /** MW: over the day, or at the time that's picked, when it's below nothing for a store that's filling up */
  mw: number;
  less: number;
  more: number;
  /** How hard it ran, as a part of the most it's generated all year */
  flatOut: number;
};

export function seeAll(
  stations: Station[],
  day: Priced | null,
  all: StationDay["all"] | null,
  at: number | null,
  /** How many hours the year has in it */
  hours: number,
  sold: Partial<Record<string, number>> | undefined,
): Seen[] {
  const seen = stations.map((s): Seen => {
    if (!day || !all) {
      const mw = (s.gwh * 1000) / hours;
      return {
        ...s,
        now: { ...s, sold: sold ? (sold[s.id] ?? 0) : null },
        mw,
        less: (s.down * 1000) / hours,
        more: (s.up * 1000) / hours,
        flatOut: s.most ? mw / s.most : 0,
      };
    }
    const shift = all[s.id] as Shift | undefined;
    const now = dayTotals(shift, day);
    const halves = day.price.length;
    const average = (gwh: number) => (gwh * 2000) / halves;
    return {
      ...s,
      now,
      shift,
      mw: at === null ? average(now.gwh) : (shift?.mw?.[at] ?? 0),
      less: at === null ? average(now.down) : (shift?.down?.[at] ?? 0) * 2,
      more: at === null ? average(now.up) : (shift?.up?.[at] ?? 0) * 2,
      flatOut: s.most ? average(now.gwh) / s.most : 0,
    };
  });
  // Nobody kept what stores used to fill up on some older days, and without it there's no saying what they made
  return fillingIn(seen)
    ? seen
    : seen.map((s) => (isStore(s.kind) ? { ...s, now: { ...s.now, sold: null } } : s));
}

/** Whether it's known what any of them used to fill up. */
export const fillingIn = (seen: Seen[]) => seen.some((s) => s.now.filled > 0);

/** Less than this many GWh of being told to change is nothing worth saying */
export const WORTH_SAYING = 0.05;
/** £ a MWh it was paid to change, or paid itself if it's below nothing. */
export const pricedAt = (gwh: number, paid: number) =>
  gwh >= WORTH_SAYING ? paid / (gwh * 1000) : null;

const RULES = new Intl.PluralRules("en-GB", { type: "ordinal" });
const ENDS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "st", two: "nd", few: "rd" };
/** 1st, 2nd, 3rd. */
export const nth = (n: number) => `${num(n)}${ENDS[RULES.select(n)] ?? "th"}`;
