import { expect, signIn, test } from "./sign-in.ts";

const lightPage = "rgb(240, 244, 245)";
const darkPage = "rgb(4, 35, 46)";

const pageColor = (page: import("@playwright/test").Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test("starts in light mode", async ({ page }) => {
  await signIn(page);
  expect(await pageColor(page)).toBe(lightPage);
});

test("the toggle switches the mode and it is remembered after a reload", async ({
  page,
}) => {
  await signIn(page);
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

test("dark is set before the page body is drawn", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("accountable-theme", "dark"),
  );
  await page.addInitScript(() => {
    const seen = window as unknown as { themeAtBody?: string };
    new MutationObserver((_changes, observer) => {
      if (!document.body) return;
      seen.themeAtBody = document.documentElement.dataset.theme;
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  const themeAtBody = await page.evaluate(
    () => (window as unknown as { themeAtBody?: string }).themeAtBody,
  );
  expect(themeAtBody).toBe("dark");
});
