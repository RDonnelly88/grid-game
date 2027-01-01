import { readFileSync } from "node:fs";

import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import type { Day } from "../lib/day";
import { weeks } from "../lib/week";

const days = JSON.parse(readFileSync("public/days/days.json", "utf8")) as Day[];
const challenge = `/?week=${days[weeks(days)[0]].date}&beat=300`;

/** Every page, light and dark, against the accessibility rules a machine can check. */
const PAGES = ["/", "/about", challenge];

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });
    for (const path of PAGES) {
      test(`${path === challenge ? "a challenge" : path} has nothing for a screen reader or a keyboard to trip on`, async ({
        page,
      }) => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
          .analyze();
        const found = violations.flatMap((v) =>
          v.nodes.map((n) => `${v.id}: ${v.help} ${n.target.join(" ")}`),
        );
        expect(found).toEqual([]);
      });
    }
  });
}
