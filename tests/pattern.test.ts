import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { FEWEST, contractOf, patternIn, stoppedFor, stops, type Stop } from "@/lib/pattern";

/** Thirty days told to stop, with the market going from £50 to £195 */
const days = (paid: (market: number, i: number) => number): Stop[] =>
  Array.from({ length: 30 }, (_, day) => {
    const market = 50 + day * 5;
    return { day, mwh: 100 + day, market, paid: paid(market, day) };
  });
const wobble = (i: number) => (i % 2 ? 6 : -6);

describe("what a wind farm’s price to stop goes by", () => {
  it("falls a pound for every pound, when what it loses is a top-up to an agreed price", () => {
    const found = patternIn(days((market, i) => 120 - market + wobble(i)))!;
    expect(found.how).toBe("falls");
    expect(found.slope).toBeCloseTo(-1, 1);
    expect(found.days).toBe(30);
  });

  it("stays put when what it loses is the same whatever the price", () => {
    expect(patternIn(days((_, i) => 80 + wobble(i)))?.how).toBe("high");
    expect(patternIn(days((_, i) => 55 + wobble(i)))?.how).toBe("middle");
    expect(patternIn(days((_, i) => 5 + wobble(i)))?.how).toBe("low");
    expect(patternIn(days(() => 80))?.how).toBe("high");
  });

  it("says nothing when there’s no telling", () => {
    const falls = days((market) => 120 - market);
    expect(patternIn(falls.slice(0, FEWEST - 1))).toBeNull();
    // Up with the price, and all over the place on the way down
    expect(patternIn(days((market) => market / 2))).toBeNull();
    expect(patternIn(days((market, i) => 120 - market * 0.6 + wobble(i) * 20))).toBeNull();
  });

  it("says what it usually got, leaving out the odd days", () => {
    const found = patternIn(days((_, i) => (i === 3 ? 25 : i === 20 ? 2 : 10 + (i % 5))))!;
    expect([found.from, found.to]).toEqual([10, 14]);
  });

  it("doesn’t call it steady when it jumps about, even if the market’s nothing to do with it", () => {
    expect(patternIn(days((_, i) => (i % 2 ? 7 : 56)))).toBeNull();
  });

  it("adds up the whole year, small days and all, and knows when it was the one that paid", () => {
    const year = { mwh: [], sold: [], down: [100, null, 20, 0], downPaid: [8700, null, 1740, 0] };
    expect(stoppedFor(year)).toEqual({ mwh: 120, paid: 10_440 });
    expect(stoppedFor({ ...year, downPaid: [500, null, -1500, 0] }).paid).toBe(-1000);
    expect(stoppedFor({ mwh: [], sold: [] })).toEqual({ mwh: 0, paid: 0 });
  });

  it("only counts days it was told to stop for much, and where the price is known", () => {
    const year = {
      mwh: [500, 500, 500, 500],
      sold: [0, 0, 0, 0],
      down: [200, 10, null, 300],
      downPaid: [4000, 900, null, -600],
      downAt: [90, 90, null, null],
    };
    expect(stops(year)).toEqual([{ day: 0, mwh: 200, market: 90, paid: 20 }]);
  });
});

it("knows who has a contract by their name on the map, and only ever a wind farm", () => {
  expect(contractOf("Beatrice")).toEqual({ given: 2014 });
  expect(contractOf("Somewhere else")).toBeUndefined();
  const { all } = JSON.parse(readFileSync("public/days/stations.json", "utf8")) as {
    all: { name: string; kind: string }[];
  };
  for (const s of all) if (contractOf(s.name)) expect(s.kind, s.name).toBe("wind");
});
