import { expect, test } from "@playwright/test";

test("mock discovery filters, switches viewers, and respects location sharing", async ({ page }) => {
  await page.goto("/dev/location-discovery");
  await expect(page.getByRole("heading", { name: "Nearby creatives" })).toBeVisible({ timeout: 10_000 });
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(8);
  await expect(cards.nth(0)).toContainText("Amara Ellis");
  await expect(cards.nth(0)).toContainText("Approximately 1.0 miles away");
  await expect(cards.nth(7)).toContainText("Alex Monroe");
  await expect(cards.nth(7)).not.toContainText("miles away");

  await page.getByRole("combobox", { name: "Distance", exact: true }).selectOption("5");
  await expect(cards).toHaveCount(2);
  await page.getByRole("combobox", { name: "Browsing as" }).selectOption("mock-musician");
  await expect(cards.nth(0)).toContainText("Amara Ellis");
  await expect(cards.nth(1)).toContainText("Jordan Brooks");
  await page.getByLabel("Share this mock user's location").uncheck();
  await expect(cards).toHaveCount(0);
  await expect(page.getByText("Location sharing is off for this viewer, so distance results are unavailable.")).toBeVisible();
  await page.getByRole("combobox", { name: "Distance", exact: true }).selectOption("");
  await expect(cards).toHaveCount(8);
  await expect(page.getByText(/miles away/)).toHaveCount(0);
});
