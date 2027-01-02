import { describe, expect, it } from "vitest";

import { fillingIn, nth, seeAll } from "@/lib/seen";
import type { Station } from "@/lib/station";

const [farm, store] = (["wind", "battery"] as const).map(
  (kind, id) => ({ id, name: kind, kind, most: 100 }) as Station,
);
const day = { date: "2026-06-01", price: [100, 50] };
/** The farm generated 20 MW, and the battery did this */
const see = (mw: number[]) =>
  seeAll([farm, store], day, { 0: { mw: [20, 20] }, 1: { mw } }, null, 1, undefined);

describe("what there is to see of a station", () => {
  it("has what it sold, at the market price", () => {
    const [wind, battery] = see([-10, 10]);
    expect(wind.now.sold).toBe(10 * 100 + 10 * 50);
    expect(battery.now.sold).toBe(-5 * 100 + 5 * 50);
  });

  it("doesn’t say what a store made when nobody knows what it used to fill up", () => {
    const seen = see([0, 10]);
    expect(fillingIn(seen)).toBe(false);
    expect(seen.map((s) => s.now.sold)).toEqual([1500, null]);
  });
});

it("counts like people do", () => {
  expect([1, 2, 3, 4, 11, 12, 21, 102].map(nth)).toEqual(
    "1st 2nd 3rd 4th 11th 12th 21st 102nd".split(" "),
  );
});
