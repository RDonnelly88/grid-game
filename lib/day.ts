/** What generated the power, in the order they're stacked. */
export const MADE = ["wind", "solar", "nuclear", "other", "gas", "abroad"] as const;
export type Made = (typeof MADE)[number];

export const MADE_NAMES: Record<Made, string> = {
  wind: "Wind",
  solar: "Solar",
  nuclear: "Nuclear",
  other: "The rest",
  gas: "Gas",
  abroad: "From abroad",
};

/** One real day. Everything in a list is by the half hour, from midnight. */
export type Day = {
  date: string;
  /** GW. What came from abroad goes below nothing when we were sending it the other way. */
  made: Record<Made, number[]>;
  /** £/MWh, on the market for power later the same day */
  price: number[];
  /** £/MWh, for anyone who generated or used a different amount from what they'd said */
  system: number[];
  /** What the grid's operator paid people to change what they were doing: GWh, and £m */
  grid: { windOff: number; windPaid: number; gasOn: number; gasPaid: number; total: number };
  /** GW of wind each hour, as forecast at teatime the day before */
  forecast: number[];
};

const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
export const mean = (all: number[]) => sum(all) / all.length;

/** GWh over the day. What we sent abroad isn't taken off. */
export const gwh = (d: Day, what: Made) => sum(d.made[what].map((n) => Math.max(0, n))) / 2;
export const allGwh = (d: Day) => MADE.reduce((n, m) => n + gwh(d, m), 0);
export const share = (d: Day, what: Made) => gwh(d, what) / allGwh(d);
/** GWh of wind, as forecast the day before. */
export const forecastGwh = (d: Day) => sum(d.forecast);

/** The day's average price, £/MWh. */
export const average = (d: Pick<Day, "price">) => mean(d.price);
/** The average over a run of days, every half hour counting the same. */
export const averageOver = (days: Day[]) => mean(days.flatMap((d) => d.price));
/** What each MWh of it fetched over a run of days: the price in each half hour, counted by how much was generated in it. */
export function earnedOver(days: Day[], what: Made) {
  let [paid, all] = [0, 0];
  for (const d of days) {
    for (const [i, gw] of d.made[what].entries()) {
      all += Math.max(0, gw);
      paid += Math.max(0, gw) * d.price[i];
    }
  }
  return all ? paid / all : 0;
}
export const earned = (d: Day, what: Made) => earnedOver([d], what);

const HOLDS = 4;
/** What a battery that takes two hours to fill would've done with one go: when it filled, when it emptied, and what each MWh made. */
export function batteryDay(d: Day) {
  const run = (from: number) => mean(d.price.slice(from, from + HOLDS));
  let best = { fill: 0, empty: HOLDS, bought: 0, sold: 0, made: Number.NEGATIVE_INFINITY };
  let cheap = 0;
  for (let empty = HOLDS; empty + HOLDS <= d.price.length; empty++) {
    if (run(empty - HOLDS) < run(cheap)) cheap = empty - HOLDS;
    const made = run(empty) - run(cheap);
    if (made > best.made) best = { fill: cheap, empty, bought: run(cheap), sold: run(empty), made };
  }
  return best;
}

/** 5:30pm, for a half hour of the day. */
export function clock(half: number) {
  const h = Math.floor(half / 2) % 24;
  return `${h % 12 || 12}${half % 2 ? ":30" : ""}${h < 12 ? "am" : "pm"}`;
}
const WHEN = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
export const dayName = (date: string) => WHEN.format(new Date(`${date}T00:00Z`)).replace(",", "");
export const weekday = (date: string) => dayName(date).split(" ")[0];
