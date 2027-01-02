import { expect, test } from "@playwright/test";

import { daysAfter } from "../lib/daily";
import { dayName, weekday } from "../lib/day";
import { NAME } from "../lib/site";
import { aDayOfItsOwn, days, last, today, tomorrow } from "./days";

test.beforeEach(async ({ page }) => {
  await aDayOfItsOwn(page);
});

test("says what it is, and shows what’s happening now", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(NAME);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("How windy will tomorrow be");
  const now = page.getByRole("region", { name: "Britain right now" });
  await expect(now.getByRole("listitem").filter({ hasText: "Wind" })).toContainText("9.1");
  await expect(now.getByRole("listitem").filter({ hasText: "Batteries" })).toContainText(
    "charging",
  );
  await expect(now).toContainText("£90 a MWh");
});

test("takes a guess for tomorrow, keeps it, and lets it be changed", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: dayName(tomorrow) })).toBeVisible();
  await expect(page.getByText("240 GWh of wind is forecast")).toBeVisible();
  await page.getByRole("button", { name: "Wind tomorrow: more" }).click();
  await page.getByRole("button", { name: "Lock it in" }).click();
  const locked = page.getByText(
    `Your score will be here on ${weekday(daysAfter(tomorrow, 1))} morning`,
  );
  // The button's a long way down from it on a phone
  await expect(locked).toBeInViewport();
  await expect(locked).toBeFocused();
  await page.reload();
  await expect(locked).toBeVisible();
  await page.getByRole("button", { name: "Change it" }).click();
  await expect(page.getByRole("button", { name: "Lock it in" })).toBeVisible();
});

test("scores a guess once the day’s figures are in", async ({ page }) => {
  // The day before the last one, with the last one still to come
  await page.clock.setFixedTime(new Date(`${daysAfter(last.date, -1)}T12:10:00Z`));
  await page.route("**/days.json", (r) => r.fulfill({ json: days.slice(0, -2) }));
  await page.goto("/");
  await expect(page.getByText(`Make your guess for`)).toBeVisible();
  await expect(page.getByRole("heading", { name: dayName(last.date) })).toBeVisible();
  await page.getByRole("button", { name: "Lock it in" }).click();
  await expect(page.getByText("Your guess for")).toBeVisible();

  // It's the day itself, and too late to change
  await page.clock.setFixedTime(new Date(`${last.date}T12:10:00Z`));
  await page.reload();
  await expect(page.getByText("Today’s guess")).toBeVisible();

  await page.clock.setFixedTime(new Date(`${today}T12:10:00Z`));
  await page.unroute("**/days.json");
  await page.reload();
  await expect(page.getByText("Your result")).toBeVisible();
  await expect(page.getByRole("heading", { name: dayName(last.date) })).toBeVisible();
  await expect(page.getByText(/^\d+ out of 100$/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your record" })).toBeVisible();
});

test("fetches yesterday itself if the site was built before it was in", async ({ page }) => {
  const built = days.at(-2)!;
  await page.route("**/days.json", (r) => r.fulfill({ json: days.slice(0, -1) }));
  await page.route(`**/since/${built.date}`, (r) =>
    r.fulfill({ json: { days: [last], stations: [{ date: last.date, all: {} }] } }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: new RegExp(`^${weekday(last.date)}:`) }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: new RegExp(`^${weekday(built.date)}:`) }),
  ).toHaveCount(0);
});

test("can still be played without a forecast, or anything from Elexon", async ({ page }) => {
  await page.route("**/forecast/*", (r) => r.fulfill({ status: 503 }));
  await page.route("**/now", (r) => r.fulfill({ status: 503 }));
  await page.goto("/");
  await expect(page.getByText("Can’t reach Elexon")).toBeVisible();
  await expect(page.getByRole("region", { name: dayName(last.date) })).toBeVisible();
  await expect(page.getByText("The forecast didn’t load.")).toBeVisible();
  await page.getByRole("button", { name: "Lock it in" }).click();
  await expect(page.getByText("Your guess for")).toBeVisible();
});

test("gets the days on another try", async ({ page }) => {
  await page.route("**/days.json", (r) => r.abort());
  await page.goto("/");
  await expect(page.getByText("The days didn’t load.")).toBeVisible();
  await page.unroute("**/days.json");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Lock it in" })).toBeVisible();
});

test.describe("in the dark", () => {
  test.use({ colorScheme: "dark" });

  test("has a button that can be read as soon as it can be pressed", async ({ page }) => {
    let arrive = () => {};
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    await page.route("**/forecast/*", async (r) => {
      await arrived;
      await r.fallback();
    });
    await page.goto("/");
    const button = page.getByRole("button", { name: "Lock it in" });
    await expect(button).toBeDisabled();
    const first = button.evaluate(
      (b: HTMLButtonElement) =>
        new Promise<string>((done) => {
          const look = () =>
            b.disabled ? requestAnimationFrame(look) : done(getComputedStyle(b).backgroundColor);
          look();
        }),
    );
    arrive();
    // The colour it starts off is the one it stays
    await expect(button).toHaveCSS("background-color", await first);
    await page.waitForLoadState("networkidle");
    await expect(button).toHaveCSS("background-color", await first);
  });
});
