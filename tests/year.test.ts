import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import type { Day } from "@/lib/day";
import { isStore, type Stations } from "@/lib/station";
import { yearFileOf, yearOf, type StationYear, type WholeYear } from "@/lib/year";

const read = (file: string): unknown =>
  JSON.parse(readFileSync(`public/days/${file}.json`, "utf8"));
const days = read("days") as Day[];
const { all: stations, to } = read("stations") as Stations;
const whole = read("year/all") as WholeYear;
const files = new Map<number, Partial<Record<string, StationYear>>>();
const yearFor = (id: number) => {
  const file = yearFileOf(id);
  if (!files.has(file)) {
    files.set(file, read(`year/${file}`) as Partial<Record<string, StationYear>>);
  }
  return files.get(file)![id];
};
const sum = (all: (number | null)[] = []) => all.reduce<number>((a, b) => a + (b ?? 0), 0);

describe("each station’s year, a day at a time", () => {
  it("has something for every station that did anything, and a place for every day", () => {
    const span = days.filter((d) => d.date <= to).length;
    for (const s of stations) {
      const year = yearFor(s.id);
      if (!year) {
        expect(s.gwh + s.down + s.up, s.name).toBeLessThan(0.5);
        continue;
      }
      for (const list of Object.values(year)) expect(list.length, s.name).toBe(span);
      expect(Boolean(year.filled), s.name).toBe(isStore(s.kind));
    }
  });

  it("adds up to what the map says for the year", () => {
    for (const s of stations) {
      const year = yearFor(s.id);
      if (!year) continue;
      // It's a whole number of MWh each day, so up to half of one out on each
      expect(Math.abs(sum(year.mwh) / 1000 - s.gwh), s.name).toBeLessThan(0.3);
      expect(Math.abs(sum(year.down) / 1000 - s.down), s.name).toBeLessThan(0.3);
      expect(sum(year.downPaid), s.name).toBe(s.downPaid);
      expect(sum(year.upPaid), s.name).toBe(s.upPaid);
      expect(whole.sold[s.id], s.name).toBe(sum(year.sold));
    }
  });
});

it("works out what a station sold, what it was told and what for", () => {
  const price = [100, 50];
  const day = { date: "2026-06-01", price } as Day;
  const farm = { id: 7, name: "A farm", kind: "wind", x: 0, y: 0, lat: 0, units: [] } as never;
  const { each } = yearOf(
    [day],
    // It planned 20 MW all along, and was told to stop for the second half hour
    [{ date: day.date, all: { 7: { mw: [20, 0], down: [0, 10], paid: [700, 0] } } }] as never,
    [farm],
  );
  expect(each.get(7)).toMatchObject({
    mwh: [10],
    down: [10],
    downPaid: [700],
    downAt: [50],
    sold: [10 * 100 + 10 * 50],
  });
});
