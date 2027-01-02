import type { StationYear } from "./year";

/*
 * How the price a wind farm's paid to stop goes with the market price, over the year. It loses its support
 * payment on whatever it doesn't generate, so the pattern says something about what sort of payment that is.
 */

/** A day it was told to stop, and £/MWh: what the market was at while it was, and what it got for it. */
export type Stop = { day: number; mwh: number; market: number; paid: number };
/** With less than this in a day, in MWh, it could be anything */
const ENOUGH = 50;
/** £/MWh it can move about by, on a usual day, and still be the same whatever the price */
const STEADY = 10;
/** The fewest days there can be a pattern in */
export const FEWEST = 8;

export const stops = ({ down, downPaid, downAt }: StationYear): Stop[] =>
  (down ?? []).flatMap((mwh, day) => {
    const market = downAt?.at(day) ?? null;
    return mwh !== null && mwh >= ENOUGH && market !== null
      ? [{ day, mwh, market, paid: (downPaid?.at(day) ?? 0) / mwh }]
      : [];
  });

/** MWh it was told to stop over the whole year, and £ it got for that, which is below nothing if it paid. */
export const stoppedFor = ({ down, downPaid }: StationYear) => {
  const over = (all: StationYear["down"] = []) => all.reduce<number>((n, x) => n + (x ?? 0), 0);
  return { mwh: over(down), paid: over(downPaid) };
};

export type Pattern = {
  /** Falls as the market price goes up, or stays the same: high, low or somewhere in between */
  how: "falls" | "high" | "middle" | "low";
  /** £/MWh: what it got on average, and how much that changes for each £1 on the market price */
  paid: number;
  slope: number;
  /** £/MWh that it was between on all but the highest and lowest tenth of the days */
  from: number;
  to: number;
  days: number;
};

/** The pattern, if there is one, with a big day counting for more than a small one. */
export function patternIn(all: Stop[]): Pattern | null {
  const mwh = all.reduce((n, s) => n + s.mwh, 0);
  const over = (of: (s: Stop) => number) => all.reduce((n, s) => n + s.mwh * of(s), 0) / mwh;
  if (all.length < FEWEST) return null;
  const [market, paid] = [over((s) => s.market), over((s) => s.paid)];
  const spread = over((s) => (s.market - market) ** 2);
  const both = over((s) => (s.market - market) * (s.paid - paid));
  const swing = over((s) => (s.paid - paid) ** 2);
  const slope = spread ? both / spread : 0;
  // How close the days come to lying on one line, from 0 to −1
  const fit = spread && swing ? both / Math.sqrt(spread * swing) : 0;
  const inOrder = all.map((s) => s.paid).toSorted((a, b) => a - b);
  const tenth = Math.floor(all.length / 10);
  const [from, to] = [inOrder[tenth], inOrder[all.length - 1 - tenth]];
  const found = { paid, slope, from, to, days: all.length };
  if (slope < -0.5 && fit < -0.7) return { ...found, how: "falls" };
  if (Math.abs(slope) > 0.25 || Math.sqrt(swing) > STEADY) return null;
  return { ...found, how: paid >= 70 ? "high" : paid <= 45 ? "low" : "middle" };
}

/**
 * Who has a Contract for Difference, by what they're called on the map, and the year they were given it. From
 * the government's own lists: see HOLDERS. Only the ones with a pattern that it explains are here, as some of
 * the others have one for just part of what they generate, or that hasn't started yet.
 */
const CFD: Record<string, { given: number; part?: string }> = {
  Beatrice: { given: 2014 },
  Walney: { given: 2014, part: "its extension" },
  "East Anglia One": { given: 2015 },
  "Neart na Gaoithe": { given: 2015 },
  Dorenell: { given: 2015 },
  "Kype Muir": { given: 2015 },
  "Middle Muir": { given: 2015 },
  "Bad a Cheo": { given: 2015 },
  "Hornsea Two": { given: 2017 },
  "Moray East": { given: 2017 },
  "Triton Knoll": { given: 2017 },
  Benbrack: { given: 2023, part: "part of it" },
};
export const contractOf = (name: string) => CFD[name] as (typeof CFD)[string] | undefined;

/** Where the government says who's been given one. */
export const HOLDERS = [
  {
    year: 2014,
    href: "https://www.gov.uk/government/news/government-unveils-eight-major-new-renewables-projects-supporting-8500-green-jobs",
  },
  {
    year: 2015,
    href: "https://assets.publishing.service.gov.uk/media/5a7ffb0ee5274a2e8ab4d776/Contracts_for_Difference_-_Auction_Results_-_Official_Statistics.pdf",
  },
  {
    year: 2017,
    href: "https://assets.publishing.service.gov.uk/media/5a82efe7e5274a2e8ab5a1bb/CFD_allocation_round_2_outcome_FINAL.pdf",
  },
  {
    year: 2023,
    href: "https://www.gov.uk/government/publications/contracts-for-difference-cfd-allocation-round-5-results/contracts-for-difference-cfd-allocation-round-5-results-accessible-webpage",
  },
];
