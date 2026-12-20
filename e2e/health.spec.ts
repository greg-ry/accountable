import { expect, test } from "@playwright/test";

test("the page reaches the backend", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Backend: ok")).toBeVisible();
});
