import { averageOver, type Day } from "./day";

/* How power's bought and sold, worked out on the year's own prices. */

/** The days of each whole month, oldest first. The odd day or two either end isn't a month. */
export const months = <T extends { date: string }>(days: T[]) =>
  [...Map.groupBy(days, (d) => d.date.slice(0, 7))]
    .filter(([, all]) => all.length > 20)
    .map(([month, all]) => ({ month, days: all }));

/** £/MWh each month for somebody who bought part of it long before, at the one price, and the rest as it came. */
export function boughtEarly(days: Day[], part: number) {
  const agreed = averageOver(days);
  return {
    agreed,
    months: months(days).map(({ month, days: all }) => {
      const market = averageOver(all);
      return { month, market, paid: agreed * part + market * (1 - part) };
    }),
  };
}

/**
 * £/MWh over the year for a wind farm that ran like all the rest, with one of the newest contracts for an agreed
 * price. Those pay nothing while power's going for less than nothing.
 */
export function withContract(days: Day[], agreed: number) {
  let [gw, market, up, back] = [0, 0, 0, 0];
  const under = { halves: 0, gw: 0, got: 0 };
  for (const d of days) {
    for (const [i, price] of d.price.entries()) {
      const wind = d.made.wind[i];
      gw += wind;
      market += wind * price;
      if (price >= 0) up += wind * Math.max(0, agreed - price);
      else {
        under.halves++;
        under.gw += wind;
        under.got += wind * price;
      }
      back += wind * Math.max(0, price - agreed);
    }
  }
  return {
    /** What it sold for */
    market: market / gw,
    /** What it was topped up by when the price was under, and paid back when it was over */
    up: up / gw,
    back: back / gw,
    /** The hours when power went for less than nothing, which there's no top-up for: how much of the wind was in them, and what it sold for */
    under: { hours: under.halves / 2, part: under.gw / gw, price: under.got / (under.gw || 1) },
  };
}

/** What balancing came to each month: £m. */
export const balancingByMonth = (days: Day[]) =>
  months(days).map(({ month, days: all }) => {
    const of = (key: "total" | "windPaid" | "gasPaid") => all.reduce((n, d) => n + d.grid[key], 0);
    return { month, total: of("total"), wind: of("windPaid"), gas: of("gasPaid") };
  });
