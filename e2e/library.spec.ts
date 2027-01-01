import { expect, test } from "@playwright/test";

test("home search opens matching catalog results", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Search books and authors").fill("Jane Austen");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/explore\?q=Jane\+Austen/);
  await expect(page.getByRole("heading", { name: "Pride and Prejudice" })).toBeVisible();
});

test("catalog filters and book detail disclose file availability", async ({ page }) => {
  await page.goto("/explore");
  await page.getByLabel("Subject", { exact: true }).selectOption("Science fiction");
  await expect(page.getByRole("heading", { name: "The Time Machine" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pride and Prejudice" })).toHaveCount(0);
  await page.getByRole("link", { name: /View The Time Machine by H\. G\. Wells/ }).click();
  await expect(page.getByRole("heading", { name: "The Time Machine" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reading file not available" })).toBeDisabled();
  await expect(page.getByText("Catalog record, not a file")).toBeVisible();
});

test("mobile menu remains reachable at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Explore" })).toBeVisible();
});
