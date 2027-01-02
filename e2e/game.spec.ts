import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { NAME } from "../lib/site";
import type { Stations } from "../lib/station";

const { all: stations } = JSON.parse(readFileSync("public/days/stations.json", "utf8")) as Stations;
const farm = stations.find((s) => s.kind === "wind")!;

const LIVE = {
  at: "2026-12-31T12:10:00.000Z",
  date: "2026-12-31",
  price: new Array(25).fill(90),
  wind: 9.1,
  gas: 6.2,
  total: 30,
  all: { 1: { mw: new Array(25).fill(120), about: true } },
};

test.beforeEach(async ({ page }) => {
  // What's really happening changes, so the test has a day of its own
  await page.route("**/now", (r) => r.fulfill({ json: LIVE }));
  await page.goto("/");
});

test("has its name on it, and fits the screen", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  await expect(page).toHaveTitle(NAME);
  await expect(page.getByText("9.1 GW of wind")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});

test("plays a whole week, and remembers the score", async ({ page }) => {
  await page.getByRole("button", { name: "Any old week" }).click();
  for (let night = 1; night <= 7; night++) {
    await expect(page.getByText(`Night ${night} of 7`)).toBeVisible();
    await page.getByRole("button", { name: "Lock it in and go to bed" }).click();
  }
  await expect(page.getByText("Week done")).toBeVisible();
  await page.getByRole("button", { name: "Play another week" }).click();
  await expect(page.getByText("Your best week so far")).toBeVisible();
});

test("shows a past day on the map, station by station", async ({ page }) => {
  await page.getByRole("button", { name: "Pick a day" }).click();
  await page.getByLabel("Find one").selectOption({ label: farm.name });
  await expect(page.getByText(/^Over the year it generated [\d,]+ GWh/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Generated", exact: true })).toBeVisible();
});

test("says so if Elexon can’t be reached", async ({ page }) => {
  await page.route("**/now", (r) => r.fulfill({ status: 503 }));
  await page.reload();
  await expect(page.getByText("Elexon’s not picking up")).toBeVisible();
});

test("gets the days on another try", async ({ page }) => {
  await page.route("**/days.json", (r) => r.abort());
  await page.reload();
  await expect(page.getByText("The days wouldn’t load.")).toBeVisible();
  await page.unroute("**/days.json");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Any old week" })).toBeVisible();
});

test("has an About page", async ({ page }) => {
  await page.getByRole("link", { name: "About" }).click();
  await expect(page.getByRole("heading", { name: "How fresh it is" })).toBeVisible();
});
