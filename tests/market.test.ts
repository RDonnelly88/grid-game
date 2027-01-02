import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { averageOver, type Day } from "@/lib/day";
import { balancingByMonth, boughtEarly, months, withContract } from "@/lib/market";

const days = JSON.parse(readFileSync("public/days/days.json", "utf8")) as Day[];

it("only counts whole months, in order", () => {
  const all = months(days);
  expect(all.length).toBeGreaterThanOrEqual(11);
  expect(all.length).toBeLessThanOrEqual(13);
  expect(all.map((m) => m.month)).toEqual(all.map((m) => m.month).toSorted());
});

describe("buying early", () => {
  it("costs what the market does if none of it was", () => {
    for (const m of boughtEarly(days, 0).months) expect(m.paid).toBeCloseTo(m.market);
  });

  it("costs the same every month if all of it was, and narrows them in between", () => {
    const { agreed, months: all } = boughtEarly(days, 1);
    expect(agreed).toBeCloseTo(averageOver(days));
    for (const m of all) expect(m.paid).toBeCloseTo(agreed);
    for (const m of boughtEarly(days, 0.5).months) {
      expect(Math.abs(m.paid - agreed)).toBeCloseTo(Math.abs(m.market - agreed) / 2);
    }
  });
});

describe("a Contract for Difference", () => {
  it.each([40, 91, 160])("leaves a wind farm with what was agreed, at £%i", (agreed) => {
    const { market, up, back } = withContract(days, agreed);
    const all = (of: (gw: number, price: number) => number) =>
      days.reduce((n, d) => n + d.price.reduce((m, p, i) => m + of(d.made.wind[i], p), 0), 0);
    // All it's short by is what it doesn't get while power's under nothing
    const short = all((gw, p) => (p < 0 ? gw * (agreed - p) : 0)) / all((gw) => gw);
    expect(market + up - back).toBeCloseTo(agreed - short);
    expect(up).toBeGreaterThanOrEqual(0);
    expect(back).toBeGreaterThanOrEqual(0);
  });

  it("says how much of the shortfall came from the hours under £0", () => {
    const { market, up, back, under } = withContract(days, 91);
    expect(91 - (market + up - back)).toBeCloseTo(under.part * (91 - under.price));
    const halves = days.flatMap((d) => d.price).filter((p) => p < 0);
    expect(under.hours).toBe(halves.length / 2);
  });
});

it("counts everything balancing came to in a month", () => {
  for (const { month, total, gas, wind } of balancingByMonth(days)) {
    const same = days.filter((d) => d.date.startsWith(month));
    expect(total).toBeCloseTo(same.reduce((n, d) => n + d.grid.total, 0));
    expect(gas + wind).not.toBeNaN();
  }
});
