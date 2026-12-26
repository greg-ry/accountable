import type { Page } from "@playwright/test";
import {
  chooseTheme,
  expect,
  fillSignIn,
  openUserMenu,
  signIn,
  signOut,
  test,
} from "./sign-in.ts";
import { ada } from "./people.ts";
import { expectPage } from "./theme.ts";

// Saves a choice once, as an earlier visit would have: reloads keep later ones.
const saveChoice = (page: Page, choice: string) =>
  page.addInitScript((value) => {
    if (sessionStorage.getItem("saved-choice")) return;
    sessionStorage.setItem("saved-choice", "yes");
    localStorage.setItem("accountable-theme", value);
  }, choice);

async function themeWhenBodyAppears(page: Page) {
  await page.addInitScript(() => {
    const seen = window as unknown as { themeAtBody?: string };
    new MutationObserver((_changes, observer) => {
      if (!document.body) return;
      seen.themeAtBody = document.documentElement.dataset.theme;
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  return page.evaluate(
    () => (window as unknown as { themeAtBody?: string }).themeAtBody,
  );
}

test("starts in light mode, even on a dark device", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expectPage(page, "light");
  await signIn(page);
  await expectPage(page, "light");
});

test("dark is remembered after a reload and after signing out", async ({
  page,
}) => {
  await signIn(page);
  await openUserMenu(page);
  await chooseTheme(page, "Dark");
  await expectPage(page, "dark");

  await page.reload();
  await expectPage(page, "dark");

  await openUserMenu(page);
  await signOut(page);
  await expectPage(page, "dark");
  await page.reload();
  await expectPage(page, "dark");

  await fillSignIn(page, ada.email, ada.password);
  await openUserMenu(page);
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await chooseTheme(page, "Light");
  await page.reload();
  await expectPage(page, "light");
});

test("a choice saved before the menu existed is kept", async ({ page }) => {
  await saveChoice(page, "dark");
  await signIn(page);
  await expectPage(page, "dark");
  await openUserMenu(page);
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
});

test("a saved dark is set before the page body is drawn", async ({ page }) => {
  await saveChoice(page, "dark");
  expect(await themeWhenBodyAppears(page)).toBe("dark");
});

test("system on a dark device is dark before the body is drawn", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await saveChoice(page, "system");
  expect(await themeWhenBodyAppears(page)).toBe("dark");
});
