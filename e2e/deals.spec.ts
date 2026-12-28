import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./sign-in.ts";

// Every test shares one database, so each uses a name of its own.
async function addDeal(page: Page, name: string, value: string) {
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Value in US dollars").fill(value);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

const rowOf = (page: Page, name: string) =>
  page.getByRole("row").filter({ has: page.getByRole("link", { name }) });

const names = (page: Page) => page.locator("tbody").getByRole("link");

test("add, search, sort by value, change stage, reload, history and delete", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Deals" }).click();
  await addDeal(page, "Abel Deal Test", "9000");
  await addDeal(page, "Zelda Deal Test", "124000");
  const zelda = rowOf(page, "Zelda Deal Test");
  await expect(zelda).toContainText("New");
  await expect(zelda).toContainText("$124,000");
  await expect(zelda).toContainText("10%");

  await page.getByLabel("Search deals").fill("deal test");
  await page.getByRole("button", { name: "Value" }).click();
  await expect(names(page)).toHaveText(["Abel Deal Test", "Zelda Deal Test"]);
  await page.getByRole("button", { name: "Value" }).click();
  await expect(names(page)).toHaveText(["Zelda Deal Test", "Abel Deal Test"]);

  await page.getByRole("button", { name: "Edit Zelda Deal Test" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Stage").selectOption("Negotiation");
  await expect(dialog.getByLabel("Chance of closing, %")).toHaveValue("75");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(zelda).toContainText("Negotiation");
  await expect(zelda).toContainText("75%");

  await page.getByRole("link", { name: "Zelda Deal Test" }).click();
  const change = page
    .getByRole("region", { name: "History" })
    .getByRole("listitem")
    .first();
  await expect(change).toContainText("Ada Example changed the deal");
  await expect(change).toContainText("Stage from New to Negotiation");
  await expect(change).toContainText("Chance of closing from 10% to 75%");

  await page.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toContainText("Nothing else is linked to it.");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/deals$/);
  await expect(page.getByLabel("Search deals")).toBeFocused();
  await expect(rowOf(page, "Abel Deal Test")).toBeVisible();
  await expect(zelda).toBeHidden();
});

// The browser of a person in Poland marks decimals with a comma, not thousands.
for (const locale of ["en-US", "pl-PL"])
  test.describe(`in a ${locale} browser`, () => {
    test.use({ locale });

    test("a deal's value and chance are saved as they were typed, or not at all", async ({
      page,
    }) => {
      await signIn(page);
      await page.getByRole("link", { name: "Deals" }).click();
      await page.getByRole("button", { name: "Add deal" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Name").fill(`Typed Value ${locale}`);
      const value = dialog.getByLabel("Value in US dollars");
      const chance = dialog.getByLabel("Chance of closing, %");
      const save = dialog.getByRole("button", { name: "Save" });

      // Typed over the 0, which a click selects.
      await value.click();
      await page.keyboard.type("45.000");
      await expect(value).toHaveValue("45.000");
      await save.click();
      await expect(value).toBeFocused();
      const message = value.evaluate(
        (input: HTMLInputElement) => input.validationMessage,
      );
      expect(await message).toBe("Enter whole dollars, such as 45,000.");

      await value.press("ControlOrMeta+a");
      await page.keyboard.type("45,000");
      await chance.press("ControlOrMeta+a");
      await page.keyboard.type("7,5");
      await save.click();
      await expect(chance).toBeFocused();
      await expect(dialog).toBeVisible();
      await chance.press("ControlOrMeta+a");
      await page.keyboard.type("75");
      await save.click();
      await expect(dialog).toBeHidden();

      const deal = rowOf(page, `Typed Value ${locale}`);
      await expect(deal).toContainText("$45,000");
      await expect(deal).toContainText("75%");
      await deal.getByRole("button", { name: /^Edit/ }).click();
      await expect(value).toHaveValue("45,000");
      await save.click();
      await expect(dialog).toBeHidden();
      await expect(deal).toContainText("$45,000");
    });
  });

test("a deal won in the form is at 100% and can't close in the future", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Deals" }).click();
  await addDeal(page, "Won Form Test", "500");
  await page.getByRole("link", { name: "Won Form Test" }).click();
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Stage").selectOption("Won");
  await expect(dialog.getByLabel("Chance of closing, %")).toBeDisabled();
  const date = dialog.getByLabel("Close date");
  await date.fill("2999-01-01");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(date).toBeFocused();
  await expect(dialog).toBeVisible();
  await date.fill("2026-01-15");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details).toContainText("Won");
  await expect(details).toContainText("100%");
  await expect(details).toContainText("Jan 15, 2026");
  await expect(details).not.toContainText("late");
});

test("very long values wrap, and the deals table fits a 1280 pixel window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const long = (start: string) => `${start} ${"a".repeat(180)}`;
  // Made up here, as nobody in the fake Supabase has a name this long.
  await page.route("**/api/deals", async (route) => {
    const response = await route.fetch();
    const [deal] = await response.json();
    const wide = {
      ...deal,
      name: long("Wide deal"),
      organization: { id: 1, name: long("Wide organization") },
      stage: "negotiation",
      value: 1_000_000_000,
      probability: 100,
      close_date: "2025-09-28",
      added_by: long("Wide person"),
    };
    await route.fulfill({ response, json: [wide] });
  });
  await signIn(page);
  await page.getByRole("link", { name: "Deals" }).click();

  const cells = rowOf(page, long("Wide deal")).getByRole("cell");
  // Name, organization and who added it: each stays wide enough to read.
  for (const index of [0, 1, 6]) {
    const box = await cells.nth(index).boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(120);
  }
  // Stage, value, chance and date: one line each.
  for (const index of [2, 3, 4, 5]) {
    const height = await cells.nth(index).evaluate((cell) => {
      const text = document.createRange();
      text.selectNodeContents(cell);
      return text.getBoundingClientRect().height;
    });
    expect(height, `column ${index}`).toBeLessThan(35);
  }
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(1280);
});
