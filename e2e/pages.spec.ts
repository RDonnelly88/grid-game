import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import type { Stations } from "../lib/station";
import { aDayOfItsOwn } from "./days";

const { all: stations } = JSON.parse(readFileSync("public/days/stations.json", "utf8")) as Stations;
const farm = stations.find((s) => s.kind === "wind")!;

test.beforeEach(async ({ page }) => {
  await aDayOfItsOwn(page);
});

test("every page can be got to from the tabs, and fits the screen", async ({ page }) => {
  await page.goto("/");
  const tabs = page.getByRole("navigation", { name: "Pages" });
  for (const [name, heading] of [
    ["Why", "Why prices move"],
    ["Map", "Map"],
    ["Charts", "Charts"],
    ["About", "About"],
  ]) {
    await tabs.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(tabs.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
  }
});

test("charts the power, the price and the batteries, for today, a day and the year", async ({
  page,
}) => {
  await page.goto("/charts");
  for (const span of ["Today so far", "A day", "The year"]) {
    await page.getByRole("button", { name: span, exact: true }).click();
    for (const chart of [
      "What generated the power, GW",
      "What power cost, £ a MWh",
      "Batteries and pumped hydro, GW",
      "What the grid told them to change, GW",
    ]) {
      await expect(
        page.getByRole("figure").filter({ hasText: chart }).getByRole("img"),
        `${chart} over ${span}`,
      ).toBeVisible();
    }
    for (const title of ["What each MWh earned", "What balancing cost"]) {
      await expect(page.getByRole("heading", { name: title }), `${title}, ${span}`).toBeVisible();
    }
  }
});

test("shows wind, sun and the duck against the price", async ({ page }) => {
  await page.goto("/why");
  for (const name of ["Wind", "Sun"]) {
    const most = page.getByRole("group", { name, exact: true }).getByRole("button").last();
    await most.click();
    await expect(most).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/% of the time\. Half of those were between/)).toBeVisible();
    await most.click();
  }
  await page
    .getByRole("group", { name: "Which kind" })
    .getByRole("button", { name: "Nuclear" })
    .click();
  await expect(
    page.getByRole("img", { name: /^Nuclear over the year, from its most to its least/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "As the year went" }).click();
  await expect(page.getByRole("img", { name: /^Nuclear through the year/ })).toBeVisible();
  const duck = page.getByRole("img", { name: /^An average day in/ });
  const before = await duck.getAttribute("aria-label");
  await page.getByRole("slider", { name: "An average day in" }).press("End");
  await expect(duck).not.toHaveAttribute("aria-label", before!);
});

test("explains the market, and what buying early and a contract would do", async ({ page }) => {
  await page.goto("/why");
  const parts = page.getByRole("navigation", { name: "What’s explained" });
  await parts.getByRole("link", { name: "The market" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How power’s bought and sold");

  const paid = page.getByRole("img", { name: /^What a supplier would have paid each month/ });
  await page.getByRole("slider", { name: "Bought early" }).press("End");
  // Bought all at the one price, every month costs the same
  await expect(paid).toHaveAccessibleName(/from £(\d+) to £\1\./);

  await page.getByRole("slider", { name: "Agreed price" }).press("Home");
  await expect(page.getByText("Paid back", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Solar: / }).click();
  await expect(page.getByRole("img", { name: /against an agreed price of £65/ })).toBeVisible();
});

test("explains balancing, on the biggest day for it and on what stations ask for", async ({
  page,
}) => {
  await page.goto("/why/balancing");
  await expect(
    page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Why" }),
  ).toHaveAttribute("aria-current", "true");
  await expect(
    page.getByRole("figure").filter({ hasText: "What the grid told them" }).getByRole("img"),
  ).toBeVisible();
  await page.getByRole("button", { name: "To generate more" }).click();
  await expect(
    page.getByRole("img", { name: /^What stations got a MWh to generate more/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /^What gas plants got for generating more/ }),
  ).toBeVisible();
});

test("zooms the map, drags it about, and stays there from day to day", async ({ page }) => {
  await page.goto("/map");
  await page.getByRole("button", { name: "A day", exact: true }).click();
  const map = page.getByRole("img", { name: /^Map of/ });
  const view = async () => (await map.getAttribute("viewBox"))!.split(" ").map(Number);
  const all = await view();
  await expect(page.getByRole("button", { name: "Zoom out" })).toBeDisabled();

  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(async () => (await view())[2]).toBe(all[2] / 2);
  const near = await view();
  const box = (await map.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, Math.max(box.y, 0) + 120];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 60, y + 40, { steps: 4 });
  await page.mouse.up();
  const moved = await view();
  expect(moved[0]).toBeCloseTo(near[0] + (60 * near[2]) / box.width, 0);
  expect(moved[1]).toBeCloseTo(near[1] - (40 * near[2]) / box.width, 0);

  await page.getByRole("button", { name: "The day before" }).click();
  await expect(map).toBeVisible();
  expect(await view()).toEqual(moved);

  await page.getByRole("button", { name: "Show all of it" }).click();
  await expect.poll(view).toEqual(all);
});

test("says the same things about a station for today, a day and the year", async ({ page }) => {
  await page.goto("/map");
  for (const span of ["Today so far", "A day", "The year"]) {
    await page.getByRole("button", { name: span, exact: true }).click();
    await page.getByLabel("Find one").selectOption({ label: farm.name });
    const card = page.getByRole("region", { name: farm.name });
    for (const stat of ["Generated", "Earned (GWA)", "Told to generate less", "Asked for more"]) {
      await expect(
        card.getByRole("term").filter({ hasText: stat }),
        `${stat}, ${span}`,
      ).toHaveCount(1);
    }
    for (const part of ["Roughly what it took in", "What it’s paid to stop"]) {
      await expect(card.getByRole("region", { name: part }), `${part}, ${span}`).toBeVisible();
    }
    await expect(
      card.getByRole("figure").filter({ hasText: "What it generated" }),
      `Its chart, ${span}`,
    ).toBeVisible();
  }
});

test("stays on the station that’s picked, whichever day it is", async ({ page }) => {
  // One that would never be picked for being the biggest
  const small = stations.at(-1)!;
  await page.goto("/map");
  await page.getByLabel("Find one").selectOption({ label: small.name });
  const card = page.getByRole("region", { name: small.name });
  await expect(card).toBeVisible();
  for (const press of ["A day", "The day before", "The year", "Today so far"]) {
    await page.getByRole("button", { name: press, exact: true }).click();
    await expect(card, press).toBeVisible();
  }
});

test("says what was going on at the time the map’s been moved to", async ({ page }) => {
  await page.goto("/map");
  await page.getByRole("button", { name: "A day", exact: true }).click();
  await page.getByRole("slider", { name: "Time of day" }).fill("6");
  await expect(page.getByText(/ at 3am: [\d.]+ GW of wind/)).toBeVisible();
});

test("goes to the end of a chart when a pointer’s off the side of it", async ({ page }) => {
  await page.goto("/charts");
  await page.getByRole("button", { name: "A day", exact: true }).click();
  const chart = page.getByRole("img", { name: /^The price of power/ });
  await chart.scrollIntoViewIfNeeded();
  const box = (await chart.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.move(box.x + box.width + 5, y);
  await expect(page.getByText("GW, 11:30pm").first()).toBeVisible();
});

test("keeps the system price on from day to day", async ({ page }) => {
  await page.goto("/charts");
  const button = page.getByRole("button", { name: "System price too" });
  await button.click();
  await page.getByRole("button", { name: "A day", exact: true }).click();
  await page.getByRole("button", { name: "The day before" }).click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
});

test("fits the screen with the writing at twice the size", async ({ page }) => {
  for (const path of ["/", "/why", "/why/market", "/why/balancing", "/map", "/charts"]) {
    await page.goto(path);
    await page.addStyleTag({ content: "html { font-size: 200% }" });
    for (const span of ["/map", "/charts"].includes(path) ? ["A day", "The year"] : [null]) {
      if (span) await page.getByRole("button", { name: span, exact: true }).click();
      await page.waitForLoadState("networkidle");
      await expect
        .poll(
          () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
          `${path} ${span ?? ""}`,
        )
        .toBeLessThanOrEqual(0);
    }
  }
});

test("hides the time of day when the map’s showing what they earned", async ({ page }) => {
  await page.goto("/map");
  await page.getByRole("button", { name: "A day", exact: true }).click();
  // Everybody gets the same in any one half hour, so there's no moving what they earned through the day
  await expect(page.getByRole("slider", { name: "Time of day" })).toBeVisible();
  await page.getByRole("button", { name: "Earned (GWA)" }).click();
  await expect(page.getByRole("slider", { name: "Time of day" })).toHaveCount(0);
});

test("keeps to the same day from the map to the charts", async ({ page }) => {
  await page.goto("/map");
  await page.getByRole("button", { name: "A day", exact: true }).click();
  await page.getByRole("button", { name: "The day before" }).click();
  const date = await page.getByLabel("Which day").inputValue();
  await page.getByRole("link", { name: "See its charts" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Charts" })).toBeVisible();
  await expect(page.getByLabel("Which day")).toHaveValue(date);
});
