import { expect, test } from "@playwright/test";

const lightPage = "rgb(240, 244, 245)";
const darkPage = "rgb(4, 35, 46)";

const pageColor = (page: import("@playwright/test").Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test("starts in light mode", async ({ page }) => {
  await page.goto("/");
  expect(await pageColor(page)).toBe(lightPage);
});

test("the toggle switches the mode and it is remembered after a reload", async ({
  page,
}) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Dark mode" });

  await toggle.click();
  expect(await pageColor(page)).toBe(darkPage);

  await page.reload();
  expect(await pageColor(page)).toBe(darkPage);
  await expect(toggle).toHaveAttribute("aria-pressed", "true");

  await toggle.click();
  await page.reload();
  expect(await pageColor(page)).toBe(lightPage);
});

test("dark is set before the app code runs", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("accountable-theme", "dark"),
  );
  await page.addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      (window as unknown as { early: string | undefined }).early =
        document.documentElement.dataset.theme;
    }),
  );
  await page.goto("/");
  expect(
    await page.evaluate(() => (window as unknown as { early: string }).early),
  ).toBe("dark");
});
