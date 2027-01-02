/** Where the power came from, in the order they're stacked. */
export const MADE = [
  "nuclear",
  "wind",
  "solar",
  "biomass",
  "other",
  "gas",
  "abroad",
  "pumped",
  "battery",
] as const;
export type Made = (typeof MADE)[number];

export const MADE_NAMES: Record<Made, string> = {
  nuclear: "Nuclear",
  wind: "Wind",
  solar: "Solar",
  biomass: "Biomass",
  other: "Other",
  gas: "Gas",
  abroad: "Imports",
  pumped: "Pumped hydro",
  battery: "Batteries",
};

/** What can go below nothing: power going abroad, or filling something up. */
export const BOTH_WAYS = {
  abroad: "Exports",
  pumped: "Pumped hydro charging",
  battery: "Batteries charging",
} as const;
const goesBothWays = (m: Made): m is keyof typeof BOTH_WAYS => m in BOTH_WAYS;
/** What to call it, by which way it's going. */
export const nameOf = (m: Made, gw: number) =>
  gw < -0.05 && goesBothWays(m) ? BOTH_WAYS[m] : MADE_NAMES[m];

/** What power's kept in. Some of each are filling up while others are emptying, all over the country. */
const STORES = ["pumped", "battery"] as const;
export type Stores = Record<(typeof STORES)[number], number[]>;
const isStored = (m: Made): m is keyof Stores => (STORES as readonly Made[]).includes(m);

/** One real day. Everything in a list is by the half hour, from midnight. */
export type Day = {
  date: string;
  /** GW. Below nothing, it's going abroad or filling something up. */
  made: Record<Made, number[]>;
  /** GW that came out of store, without what went in at the same time taken off, as it is in `made` */
  gave: Stores;
  /** £/MWh, on the market for power later the same day */
  price: number[];
  /** £/MWh, for anyone who generated or used a different amount from what they'd said */
  system: number[];
  /** What the grid's operator paid people to change what they were doing: GWh, and £m */
  grid: { windOff: number; windPaid: number; gasOn: number; gasPaid: number; total: number };
  /** GW of wind each hour, as forecast at teatime the day before */
  forecast: number[];
};

/** The wind that's forecast for a day that's still to come. */
export type Forecast = Pick<Day, "date" | "forecast"> & { published: string };

/** What a day's power can be added up from */
export type Power = Pick<Day, "made" | "gave">;

/** What the sites themselves say, for the kinds that are kept in with the rest. GW by the half hour */
export type FromSites = { net: Stores; gave: Stores; biomass: number[] };

/** A day as it's kept, which has biomass, batteries and pumped hydro in with the rest. */
export type Fetched = Omit<Day, "made" | "gave"> & {
  made: Omit<Day["made"], keyof Stores | "biomass">;
};

/**
 * Takes biomass, batteries and pumped hydro out of the rest, and gives them a line each. The figure for the
 * rest has what pumped hydro uses to pump taken off it, but not what batteries use to fill up.
 */
export const takenOut = (made: Fetched["made"], { net, gave, biomass }: FromSites): Power => ({
  made: {
    ...made,
    ...net,
    biomass,
    other: made.other.map((gw, i) =>
      Math.max(0, Number((gw - net.pumped[i] - gave.battery[i] - biomass[i]).toFixed(2))),
    ),
  },
  gave,
});

/** GW from it in each half hour, whatever went the other way in the meantime. */
const out = (d: Power, m: Made) =>
  isStored(m) ? d.gave[m] : d.made[m].map((gw) => Math.max(0, gw));
/** GW that went the other way in each half hour. */
const back = (d: Power, m: Made) => out(d, m).map((gw, i) => Math.max(0, gw - d.made[m][i]));

const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
export const mean = (all: number[]) => sum(all) / all.length;

/** GWh that the country used. */
export const usedGwh = (d: Power) => sum(MADE.map((m) => sum(d.made[m]))) / 2;

/** GW from each, and GW going the other way, at every step along a chart. */
export type Flows = Record<"from" | "to", Record<Made, number[]>>;
const each = (of: (m: Made) => number[]) =>
  Object.fromEntries(MADE.map((m) => [m, of(m)])) as Record<Made, number[]>;
/** By the half hour. */
export const flowsIn = (d: Power): Flows => ({
  from: each((m) => out(d, m)),
  to: each((m) => back(d, m)),
});
/** By the day, as the average over each. */
export const flowsOver = (days: Power[]): Flows => ({
  from: each((m) => days.map((d) => mean(out(d, m)))),
  to: each((m) => days.map((d) => mean(back(d, m)))),
});

/** Each step evened out over the three either side of it, so a day comes out as its week. */
export const even = (all: number[]) =>
  all.map((_, i) => mean(all.slice(Math.max(0, i - 3), i + 4)));
export const evened = ({ from, to }: Flows): Flows => ({
  from: each((m) => even(from[m])),
  to: each((m) => even(to[m])),
});

/** GWh over the day. What went abroad, or on filling something up, isn't taken off. */
export const gwh = (d: Power, what: Made) => sum(out(d, what)) / 2;
export const allGwh = (d: Power) => MADE.reduce((n, m) => n + gwh(d, m), 0);
/** GWh of wind, as forecast the day before. */
export const forecastGwh = (d: Pick<Day, "forecast">) => sum(d.forecast);

/** The day's average price, £/MWh. */
export const average = (d: Pick<Day, "price">) => mean(d.price);
/** The average over a run of days, every half hour counting the same. */
export const averageOver = (days: Pick<Day, "price">[]) => mean(days.flatMap((d) => d.price));
/** The price over a run of days, with each half hour counting by how much power there was in it. */
function weighted(days: (Power & Pick<Day, "price">)[], flow: (d: Power) => number[]) {
  let [paid, all] = [0, 0];
  for (const d of days) {
    for (const [i, gw] of flow(d).entries()) {
      all += gw;
      paid += gw * d.price[i];
    }
  }
  return all ? paid / all : 0;
}
/** What each MWh of it fetched: its GWA. */
export const earnedOver = (days: (Power & Pick<Day, "price">)[], what: Made) =>
  weighted(days, (d) => out(d, what));
/** The same for what batteries or pumped hydro charged with, or nothing where that isn't known. */
export const chargedOver = (days: (Power & Pick<Day, "price">)[], what: keyof Stores) =>
  days.some((d) => sum(back(d, what)) >= 1) ? weighted(days, (d) => back(d, what)) : null;
export const earned = (d: Power & Pick<Day, "price">, what: Made) => earnedOver([d], what);

/** 5:30pm, for a half hour of the day. */
export function clock(half: number) {
  const h = Math.floor(half / 2) % 24;
  return `${h % 12 || 12}${half % 2 ? ":30" : ""}${h < 12 ? "am" : "pm"}`;
}
const [MONTH, MON] = (["long", "short"] as const).map(
  (month) => new Intl.DateTimeFormat("en-GB", { month, timeZone: "UTC" }),
);
/** January, from any date in it, or just 2026-01. */
export const monthName = (date: string) => MONTH.format(new Date(`${date.slice(0, 7)}-01T00:00Z`));
/** Jan */
export const shortMonth = (date: string) => MON.format(new Date(`${date.slice(0, 7)}-01T00:00Z`));

const WHOLE = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
/** 1 January 2027 */
export const dated = (date: string) => WHOLE.format(new Date(`${date}T00:00Z`));

const WHEN = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
export const dayName = (date: string) => WHEN.format(new Date(`${date}T00:00Z`)).replace(",", "");
export const weekday = (date: string) => dayName(date).split(" ")[0];
