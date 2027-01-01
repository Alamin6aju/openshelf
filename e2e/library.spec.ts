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
  await expect(page.getByText("Public file access is not enabled")).toBeVisible();
});

test("mobile menu remains reachable at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Explore" })).toBeVisible();
});

test("homepage responses include baseline security headers", async ({ page }) => {
  const response = await page.goto("/");
  expect(response).not.toBeNull();
  if (!response) throw new Error("Homepage did not return an HTTP response.");
  const headers = response.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["strict-transport-security"]).toContain("max-age=31536000");
});
