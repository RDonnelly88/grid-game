import { average, forecastGwh, gwh, mean, type Day } from "./day";
import type { Store } from "./store";

/*
 * A week of real days that have been, to practise on. Each evening you say how much wind there'll be tomorrow and
 * what power will cost, and get points for how close you were.
 */
export const ROUNDS = 7;
/** The days before a week starts that there have to be, for the last month's averages */
const BEFORE = 30;

export type Call = { wind: number; price: number };
/** `beat` is the score to beat, if somebody sent them the week. */
export type Game = { from: string; calls: Call[]; beat?: number };

/** Points for each guess that's spot on, and how far out loses you one of them */
export const FULL = 50;
/** What a perfect week would get. */
export const MOST = ROUNDS * FULL * 2;
export const LOSE = { gwh: 2, pounds: 1 };
const points = (off: number, each: number) => Math.max(0, FULL - Math.round(off / each));

/** How it went, once tomorrow's been. */
export function settle(tomorrow: Day, call: Call) {
  const [wind, price] = [gwh(tomorrow, "wind"), average(tomorrow)];
  const [windOff, priceOff] = [Math.abs(call.wind - wind), Math.abs(call.price - price)];
  const [windPoints, pricePoints] = [points(windOff, LOSE.gwh), points(priceOff, LOSE.pounds)];
  return {
    wind,
    price,
    // In whole numbers, like a call, so the two can be held up against each other
    forecast: Math.round(forecastGwh(tomorrow)),
    windOff,
    priceOff,
    windPoints,
    pricePoints,
    total: windPoints + pricePoints,
  };
}
export type Settled = ReturnType<typeof settle>;

/** Going with the forecast for the wind, and the same price again. */
export const easyCall = (today: Day, tomorrow: Day): Call => ({
  wind: Math.round(forecastGwh(tomorrow)),
  price: Math.round(average(today)),
});

/** How much closer to the wind it was than the forecast, in GWh. */
const closer = (r: Settled) => Math.abs(r.forecast - r.wind) - r.windOff;
export const beat = (all: Settled[]) => all.filter((r) => closer(r) > 0).length;
export const level = (all: Settled[]) => all.filter((r) => closer(r) === 0).length;

/** Every call so far, settled. `start` is where the week's first day is in the list. */
export const results = (days: Day[], start: number, calls: Call[]) =>
  calls.map((c, i) => settle(days[start + i + 1], c));
/** What it would have got for going the easy way every time. */
export const easyWeek = (days: Day[], start: number) =>
  banked(
    results(
      days,
      start,
      Array.from({ length: ROUNDS }, (_, i) => easyCall(days[start + i], days[start + i + 1])),
    ),
  );
export const banked = (all: Settled[]) => all.reduce((n, r) => n + r.total, 0);

/** Weeks that can be played: a month before them to go by, and every day after that there. */
export function weeks(days: Day[]) {
  const starts: number[] = [];
  for (let i = BEFORE + 1; i + ROUNDS < days.length; i++) {
    if (
      Date.parse(days[i + ROUNDS].date) - Date.parse(days[i - BEFORE - 1].date) ===
      (ROUNDS + BEFORE + 1) * 86_400_000
    ) {
      starts.push(i);
    }
  }
  return starts;
}

export const KINDS = {
  any: { name: "Any old week", says: "Seven days in a row from the past year." },
  gale: { name: "A right hoolie", says: "One of the windiest weeks of the year." },
  still: { name: "Dead calm", says: "One of the calmest weeks, when power tends to cost more." },
  wild: { name: "All over the place", says: "A week when the price moved a lot." },
} as const;
export type Kind = keyof typeof KINDS;

/** Somewhere to start. The other kinds pick from the ten most like it. */
export function pickWeek(days: Day[], kind: Kind, luck: number) {
  const all = weeks(days);
  const score = (start: number) => {
    const week = days.slice(start + 1, start + ROUNDS + 1);
    if (kind === "gale") return mean(week.map((d) => gwh(d, "wind")));
    if (kind === "still") return -mean(week.map((d) => gwh(d, "wind")));
    return mean(week.map((d, i) => Math.abs(average(d) - average(days[start + i]))));
  };
  const from = kind === "any" ? all : all.toSorted((a, b) => score(b) - score(a)).slice(0, 10);
  return from[Math.floor(luck * from.length)];
}

const isNumber = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
export const isScore = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) <= MOST;

/** A saved call, if it's still one that makes sense. */
export function readCall(v: unknown): Call | null {
  const c = v as Call | null;
  return c && isNumber(c.wind) && isNumber(c.price) ? { wind: c.wind, price: c.price } : null;
}

/** A saved game, if it's still one that can be played. */
export function readGame(v: unknown): Game | null {
  const g = v as Game | null;
  if (!g || typeof g.from !== "string" || !Array.isArray(g.calls) || g.calls.length > ROUNDS) {
    return null;
  }
  const calls = g.calls.map(readCall).filter((c) => c !== null);
  return calls.length === g.calls.length
    ? { from: g.from, calls, ...(isScore(g.beat) && { beat: g.beat }) }
    : null;
}

export const PLAYING: Store<Game | null> = {
  key: "grid-game.week",
  read: readGame,
  initial: null,
};

/** How the week's summed up. */
export function ending(total: number) {
  if (total >= 580) {
    return { title: "Blew it away", says: "Close nearly every day, on both wind and price." };
  }
  if (total >= 520) return { title: "A good stiff breeze", says: "Close most of the time." };
  if (total >= 440) {
    return { title: "Light and variable", says: "Close on some days, and well out on others." };
  }
  if (total >= 340) return { title: "Wind in your face", says: "A bit out on most days." };
  return { title: "Umbrella inside out", says: "Well out on most days." };
}
