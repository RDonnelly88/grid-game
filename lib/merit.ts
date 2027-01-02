import { MADE, flowsIn, mean, type Day, type Made } from "./day";

/*
 * The merit order, to show how it works. How much comes from each is what really did, but the prices are only
 * indicative: nobody publishes what each site costs to run, so they're about what power cost when that much was needed.
 */

/** Everything but wind and sun, in the order it's lined up. Nuclear runs whatever the price, and stores wait for a high one. */
export const REST = [
  "nuclear",
  "abroad",
  "biomass",
  "other",
  "gas",
  "battery",
  "pumped",
] as const satisfies readonly Made[];
type Rest = (typeof REST)[number];

/** All the half hours when everything but wind and sun supplied about this much. */
type Step = {
  gw: number;
  /** £/MWh, and only roughly */
  price: number;
  /** GW from each, which add up to all of it */
  from: Record<Rest, number>;
};
export type Merit = {
  /** One for each GW, smallest first */
  steps: Step[];
  /** GW that was supplied on average, with what went abroad or into store in it */
  demand: number;
  /** GW of wind and sun on average */
  free: number;
  /** How much of each GW of wind and sun is wind, 0 to 1 */
  windy: number;
};

/** £ to the nearest, so nobody takes it for a real one */
const ROUGHLY = 10;
/** GW either side that counts as about the same */
const NEAR = 1;
/** With less than a day's worth, it's more about those few hours than about how much was needed */
const ENOUGH = 48;

export function merit(days: Day[]): Merit {
  const halves = days.flatMap((d) => {
    const { from } = flowsIn(d);
    return d.price.map((price, i) => {
      const gw = (m: Made) => from[m][i];
      const rest = REST.reduce((n, m) => n + gw(m), 0);
      return { price, rest, wind: gw("wind"), all: MADE.reduce((n, m) => n + gw(m), 0), gw };
    });
  });
  const most = Math.ceil(Math.max(...halves.map((h) => h.rest)));
  const steps = Array.from({ length: most + 1 }, (_, gw) => gw).flatMap((gw): Step[] => {
    const about = halves.filter((h) => Math.abs(h.rest - gw) <= NEAR);
    if (!gw || about.length < ENOUGH) return [];
    const scale = gw / mean(about.map((h) => h.rest));
    return [
      {
        gw,
        price: Math.max(ROUGHLY, Math.round(mean(about.map((h) => h.price)) / ROUGHLY) * ROUGHLY),
        from: Object.fromEntries(
          REST.map((m) => [m, mean(about.map((h) => h.gw(m))) * scale]),
        ) as Step["from"],
      },
    ];
  });
  const demand = mean(halves.map((h) => h.all));
  const free = demand - mean(halves.map((h) => h.rest));
  return { steps, demand, free, windy: mean(halves.map((h) => h.wind)) / free };
}
