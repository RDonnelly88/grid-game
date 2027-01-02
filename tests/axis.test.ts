import { expect, it } from "vitest";

import { axis } from "@/lib/axis";

it.each([
  [0, 145, 3],
  [0, 41.3, 5],
  [-6.2, 3.1, 5],
  [-0.4, 0.5, 5],
  [-172, 800, 4],
  [-3, 177, 4],
  [0, 1, 3],
  [0, 2620, 3],
])("goes past the top of what’s drawn, from %d to %d, in round numbers", (low, top, want) => {
  const { from, to, marks } = axis(low, top, want);
  expect(from).toBeLessThanOrEqual(low);
  expect(to).toBeGreaterThanOrEqual(top);
  expect(marks.at(-1)).toBeCloseTo(to);
  expect(marks).toContain(0);
  expect(marks.length).toBeGreaterThanOrEqual(3);
  expect(marks.length).toBeLessThanOrEqual(want + 2);
  // No more than half of it's empty
  expect(to - from).toBeLessThan((top - low) * 2);
});

it("goes as far down as up in the same steps", () => {
  expect(axis(-6.2, 3.1, 5).marks).toEqual([-8, -6, -4, -2, 0, 2, 4]);
});
