import type { Day, Flows } from "./day";
import { patternIn, stops, type Pattern } from "./pattern";
import {
  changedIn,
  isStore,
  soldAndFilled,
  soldFor,
  type Listed,
  type StationDay,
} from "./station";

/*
 * What a station did over the whole year, a day at a time. It's worked out from the days when the site's
 * built, and put beside them, as there's too much in a year of half hours to send anybody.
 */

/** In the same order as the days. A day there's nothing from any station for is null. */
type Daily = (number | null)[];
export type StationYear = {
  /** MWh: what it generated, and what it took to fill up, which is only for stores */
  mwh: Daily;
  filled?: Daily;
  /** MWh it was told to change by, and £ for it, which is below nothing where it paid. Left out if it never was */
  down?: Daily;
  downPaid?: Daily;
  /** £/MWh on the market, over the half hours it was told to generate less in */
  downAt?: Daily;
  up?: Daily;
  upPaid?: Daily;
  /** £ for what it planned, at the market price */
  sold: Daily;
};
/** What's worked out over the lot of them. Everything by station only has the ones there's something to say of. */
export type WholeYear = {
  /** GW that everybody was told to change by, averaged over each day */
  told: Flows;
  /** £ each station sold its power for */
  sold: Partial<Record<string, number>>;
  /** How each wind farm's price to stop goes with the market */
  patterns: Partial<Record<string, Pattern>>;
};

/** Too many stations to have a file each. This is which one a station's in. */
export const yearFileOf = (id: number) => id % 32;

const sum = (all: number[] = []) => all.reduce((a, b) => a + b, 0);
const round = (n: number, places = 0) => Number(n.toFixed(places));

/** What a station did on every one of the days. */
function stationYear(
  { id, kind }: Listed,
  days: Day[],
  on: Map<string, StationDay>,
): StationYear | null {
  const each = (of: (shift: StationDay["all"][string], price: number[]) => number | null): Daily =>
    days.map(({ date, price }) => {
      const all = on.get(date)?.all;
      return all ? of(all[id] ?? {}, price) : null;
    });
  /** Nothing at all, if it was nothing every day */
  const any = (all: Daily) => (all.some(Boolean) ? all : undefined);
  const year: StationYear = {
    mwh: each(({ mw }, price) => round(soldAndFilled(mw ?? [], price).sold.mwh)),
    ...(isStore(kind) && {
      filled: each(({ mw }, price) => round(soldAndFilled(mw ?? [], price).filled.mwh)),
    }),
    down: any(each(({ down }) => sum(down))),
    downPaid: any(each(({ paid }) => paid?.[0] ?? 0)),
    downAt: any(
      each(({ down }, price) => {
        const all = sum(down);
        return all ? round(sum(down?.map((mwh, i) => mwh * (price[i] ?? 0))) / all, 1) : null;
      }),
    ),
    up: any(each(({ up }) => sum(up))),
    upPaid: any(each(({ paid }) => paid?.[1] ?? 0)),
    sold: each((shift, price) => round(soldFor(shift, price))),
  };
  return any(year.mwh) || year.filled?.some(Boolean) || year.down || year.up ? year : null;
}

/** Everything that's worked out from the days: each station's year, and the country's. */
export function yearOf(days: Day[], map: StationDay[], stations: Listed[]) {
  const on = new Map(map.map((d) => [d.date, d]));
  const each = stations.flatMap((s): [number, StationYear][] => {
    const year = stationYear(s, days, on);
    return year ? [[s.id, year]] : [];
  });
  const daily = days.map((d) => changedIn(on.get(d.date)?.all ?? {}, stations, d.price.length));
  const over = (way: keyof Flows) =>
    Object.fromEntries(
      Object.keys(daily[0][way]).map((m) => [
        m,
        daily.map((d) => {
          const all = d[way][m as keyof Flows["from"]];
          return round(sum(all) / all.length, 3);
        }),
      ]),
    ) as Flows["from"];
  const windy = new Set(stations.flatMap((s) => (s.kind === "wind" ? [s.id] : [])));
  const whole: WholeYear = {
    told: { from: over("from"), to: over("to") },
    sold: Object.fromEntries(each.map(([id, y]) => [id, sum(y.sold.map((n) => n ?? 0))])),
    patterns: Object.fromEntries(
      each.flatMap(([id, y]) => {
        const found = windy.has(id) ? patternIn(stops(y)) : null;
        return found ? [[id, found]] : [];
      }),
    ),
  };
  return { each: new Map(each), whole };
}
