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

for (const [theme, panel, border] of [
  ["Light", "rgb(255, 255, 255)", "rgb(111, 139, 150)"],
  ["Dark", "rgb(0, 0, 0)", "rgb(104, 130, 140)"],
] as const)
  test(`a box to tick has the panel's color and a border that shows in ${theme}`, async ({
    page,
  }) => {
    await signIn(page);
    await openUserMenu(page);
    await chooseTheme(page, theme);
    await page.keyboard.press("Escape");
    const boxStyle = (name: RegExp) =>
      page
        .getByRole("checkbox", { name })
        .first()
        .evaluate((box) => {
          const { appearance, backgroundColor, borderTopColor } =
            getComputedStyle(box);
          const { width, height } = box.getBoundingClientRect();
          return { appearance, backgroundColor, borderTopColor, width, height };
        });
    const unticked = {
      // Without this the browser paints its own gray over the color.
      appearance: "none",
      backgroundColor: panel,
      borderTopColor: border,
    };
    // On the dashboard, in a timeline and in a form.
    const done = page.getByRole("checkbox", { name: /^Done: / }).first();
    await done.waitFor();
    expect(await boxStyle(/^Done: /)).toEqual({
      ...unticked,
      width: 18,
      height: 18,
    });
    const record = page.locator(".follow-ups li p a").first();
    await record.click();
    const small = { ...unticked, width: 16, height: 16 };
    await page
      .getByRole("checkbox", { name: /^Follow up/ })
      .first()
      .waitFor();
    expect(await boxStyle(/^Follow up/)).toEqual(small);
    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByLabel("Follow-up date").fill("2026-03-06");
    expect(await boxStyle(/^Follow-up done/)).toEqual(small);
    await page.getByLabel("Follow-up done").check();
    // Ticked, it is the browser's own, with a tick, at the same size.
    expect(await boxStyle(/^Follow-up done/)).toMatchObject({
      appearance: "auto",
      width: 16,
      height: 16,
    });
  });
