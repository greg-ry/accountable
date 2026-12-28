import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import { sections } from "../frontend/src/sections.ts";
import { expect, openUserMenu, signIn, test } from "./sign-in.ts";
import { expectPage } from "./theme.ts";

type SignedInState = Awaited<ReturnType<BrowserContext["storageState"]>>;

// Signs in once for all the tests, as doing it again for each takes longer.
const signedInTest = test.extend<object, { signedInState: SignedInState }>({
  signedInState: [
    async ({ browser }, provide, { project }) => {
      const page = await browser.newPage({ baseURL: project.use.baseURL });
      await signIn(page);
      const state = await page.context().storageState();
      await page.close();
      await provide(state);
    },
    { scope: "worker" },
  ],
  storageState: ({ signedInState }, provide) => provide(signedInState),
});

type Screen = [name: string, open: (page: Page) => Promise<void>];

// From the sample data. The deal is still open and has a timeline.
const records = [
  { kind: "organization", name: "Harborline Freight" },
  { kind: "contact", name: "Priya Nair" },
  { kind: "deal", name: "Fleet tracking, south depot" },
];

async function openRecord(page: Page, kind: string, name: string) {
  await page.goto(`/${kind}s`);
  await page.getByRole("link", { name, exact: true }).click();
  await page.getByRole("heading", { level: 1, name }).waitFor();
}

async function openDialog(page: Page, button: string, title: string) {
  await page.getByRole("button", { name: button, exact: true }).click();
  await page.getByRole("dialog", { name: title }).waitFor();
}

const signedInScreens: Screen[] = [
  ...sections.map(({ path, label }): Screen => [
    label,
    async (page) => {
      await page.goto(path);
      // Every section links to its records once it has them.
      const links = page.getByRole("main").getByRole("link");
      await links.first().waitFor();
    },
  ]),
  ...records.flatMap(({ kind, name }): Screen[] => [
    [`a page of one ${kind}`, (page) => openRecord(page, kind, name)],
    [
      `the dialog Add ${kind}`,
      async (page) => {
        await page.goto(`/${kind}s`);
        await openDialog(page, `Add ${kind}`, `Add ${kind}`);
      },
    ],
    [
      `the dialog to delete one ${kind}`,
      async (page) => {
        await page.goto(`/${kind}s`);
        await openDialog(page, `Delete ${name}`, `Delete ${name}?`);
      },
    ],
  ]),
  [
    "the dialog Log activity",
    async (page) => {
      await openRecord(page, "deal", "Fleet tracking, south depot");
      await openDialog(page, "Log activity", "Log activity");
    },
  ],
  [
    "the search results",
    async (page) => {
      // Over the colors of the board. "ar" is in names of all three kinds.
      await page.goto("/pipeline");
      await page.locator(".board").waitFor();
      await page.getByRole("searchbox", { name: "Search" }).fill("ar");
      const results = page.getByRole("search").getByRole("link");
      await results.first().waitFor();
    },
  ],
  [
    "the user menu",
    async (page) => {
      await page.goto("/contacts");
      await openUserMenu(page);
      await page.getByRole("button", { name: "Sign out" }).waitFor();
    },
  ],
];

/** Waits for the data and fonts, and until nothing has moved for a moment. */
async function settle(page: Page) {
  const loading = page.locator("[role=status]", { hasText: /^Loading/ });
  await loading.first().waitFor({ state: "hidden" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(document.getAnimations().map(({ finished }) => finished));
    // The charts are animated by script, which changes the page at every frame.
    await new Promise<void>((resolve) => {
      let quiet = setTimeout(resolve, 100);
      new MutationObserver(() => {
        clearTimeout(quiet);
        quiet = setTimeout(resolve, 100);
      }).observe(document, {
        attributes: true,
        characterData: true,
        childList: true,
        subtree: true,
      });
    });
  });
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const problems = violations.flatMap(({ id, nodes }) =>
    nodes.map(({ target, failureSummary }) => ({ id, target, failureSummary })),
  );
  expect(problems).toEqual([]);
}

/** How far the page, or a dialog, which has a scroll of its own, is too wide. */
const sidewaysScroll = (page: Page) =>
  page.evaluate(() =>
    Math.max(
      ...[...document.querySelectorAll("html, dialog")].map(
        ({ scrollWidth, clientWidth }) => scrollWidth - clientWidth,
      ),
    ),
  );

function checkInBothThemes(run: typeof test, [name, open]: Screen) {
  for (const theme of ["light", "dark"] as const)
    run(`${name}, in ${theme}`, async ({ page }) => {
      await page.addInitScript(
        (choice) => localStorage.setItem("accountable-theme", choice),
        theme,
      );
      await page.setViewportSize({ width: 1280, height: 720 });
      await open(page);
      await settle(page);
      await expectPage(page, theme);
      await expectAccessible(page);
      expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    });
}

// Both kinds of test also fail for an error in the console.
checkInBothThemes(test, [
  "the sign-in screen",
  async (page) => {
    await page.goto("/");
    await page.getByRole("heading", { name: "Sign in" }).waitFor();
  },
]);
for (const screen of signedInScreens) checkInBothThemes(signedInTest, screen);
