import { expect, test } from "@playwright/test";

test("plays a whole week, and remembers the score", async ({ page }) => {
  await page.goto("/week");
  await page.getByRole("button", { name: "Any old week" }).click();
  for (let day = 1; day <= 7; day++) {
    await expect(page.getByText(`Day ${day} of 7`)).toBeVisible();
    await page.getByRole("button", { name: "Lock it in" }).click();
  }
  await expect(page.getByText("Week done")).toBeVisible();
  await page.getByRole("button", { name: "Play another week" }).click();
  await expect(page.getByText("Your best week so far")).toBeVisible();
});

test("offers to carry on with a week that’s part played", async ({ page }) => {
  await page.goto("/week");
  await page.getByRole("button", { name: "Any old week" }).click();
  await page.getByRole("button", { name: "Lock it in" }).click();
  await expect(page.getByText("Day 2 of 7")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("You’ve guessed 1 of the 7 days")).toBeVisible();
  await page.getByRole("link", { name: "Carry on" }).click();
  await expect(page.getByText("Day 2 of 7")).toBeVisible();
});
