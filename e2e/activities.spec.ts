import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./sign-in.ts";

// Every test shares one database, so each uses a name of its own.
async function openNewDeal(page: Page, name: string) {
  await page.getByRole("link", { name: "Deals" }).click();
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await save(page);
  await page.getByRole("link", { name }).click();
}

async function save(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

const itemsOf = (page: Page, part: "Timeline" | "History") =>
  page.getByRole("region", { name: part }).getByRole("listitem");

test("log a call with a follow-up, edit it, mark it done, move the deal, reload and delete", async ({
  page,
}) => {
  await signIn(page);
  await openNewDeal(page, "Timeline Test Deal");
  const timeline = page.getByRole("region", { name: "Timeline" });
  const entries = itemsOf(page, "Timeline");
  const newest = itemsOf(page, "History").first();
  const dialog = page.getByRole("dialog");
  await expect(timeline).toContainText("Nothing logged yet.");

  await page.getByRole("button", { name: "Log activity" }).click();
  await dialog.getByLabel("Description").fill("An older note");
  await dialog.getByLabel("When it happened").fill("2026-01-05T09:00");
  await save(page);
  await page.getByRole("button", { name: "Log activity" }).click();
  await dialog.getByLabel("Type").selectOption("Call");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByLabel("Description")).toBeFocused();
  await dialog.getByLabel("Description").fill("Agreed the prise");
  await dialog.getByLabel("Follow-up date").fill("2026-01-06");
  await save(page);
  await expect(entries).toHaveCount(2);
  await expect(entries.first()).toContainText("Call: Agreed the prise");
  await expect(entries.first()).toContainText("By Ada Example");
  await expect(entries.first()).toContainText(
    /Follow up Jan 6.*, \d+ days? late/,
  );
  await expect(newest).toContainText("Ada Example added an activity");

  await entries.first().getByRole("button", { name: "Edit call" }).click();
  await dialog.getByLabel("Description").fill("Agreed the price\nand the date");
  await save(page);
  await expect(entries.first()).toContainText("Call: Agreed the price");
  await expect(newest).toContainText("Ada Example changed an activity");
  // Not the time, which the edit didn't touch, nor a line break of another kind.
  await expect(newest).not.toContainText("When it happened");

  const box = entries.first().getByRole("checkbox");
  await box.click();
  await expect(box).toBeChecked();
  await expect(newest).toContainText("Follow-up done from no to yes");

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await dialog.getByLabel("Stage").selectOption("Qualified");
  await save(page);
  await expect(entries).toHaveCount(3);
  // The move is a moment later than the call, which is kept to the minute.
  await expect(entries.first()).toContainText("Moved from New to Qualified");
  await expect(entries.first()).toContainText("By Ada Example");
  await expect(entries.first().getByRole("button")).toHaveCount(0);

  await page.reload();
  await expect(entries).toHaveCount(3);
  await expect(entries.nth(1).getByRole("checkbox")).toBeChecked();

  await entries.nth(1).getByRole("button", { name: "Delete call" }).click();
  await expect(dialog).toContainText(
    "This call will be deleted. The deal Timeline Test Deal will stay.",
  );
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toBeHidden();
  await expect(entries).toHaveCount(2);
  await expect(newest).toContainText("Ada Example deleted an activity");
  await expect(
    page.getByRole("button", { name: "Log activity" }),
  ).toBeFocused();
});

test("very long descriptions wrap, are cut, and leave ordinary text on one line", async ({
  page,
}) => {
  await signIn(page);
  await openNewDeal(page, "Long Text Deal");
  const entries = itemsOf(page, "Timeline");
  const dialog = page.getByRole("dialog");
  for (const text of [
    "a".repeat(10_000),
    `${"b".repeat(300)} ${"word ".repeat(1_900)}`,
    "They want delivery split over two quarters. Finance is happy.",
  ]) {
    await page.getByRole("button", { name: "Log activity" }).click();
    await dialog.getByLabel("Description").fill(text);
    await save(page);
  }
  for (const width of [1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const ordinary = await entries.first().locator("p").boundingBox();
    expect(ordinary!.height).toBeLessThan(30);
    for (const index of [1, 2]) {
      const box = await entries.nth(index).boundingBox();
      expect(box!.height, `entry ${index}`).toBeLessThan(250);
    }
    // The end of the long text is far below its start.
    for (const label of ["Show more", "Show less"]) {
      await entries.nth(1).getByRole("button", { name: label }).click();
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(wide).toBeLessThanOrEqual(width);
      if (label === "Show less")
        await expect(entries.nth(1).locator("p")).toBeInViewport();
    }
  }
});

test("a time can be typed straight through, and a wrong year isn't saved", async ({
  page,
}) => {
  await signIn(page);
  await openNewDeal(page, "Typed Time Deal");
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog");
  const time = dialog.getByLabel("When it happened");
  await dialog.getByLabel("Description").fill("Typed");
  await dialog.getByLabel("Type").focus();
  await page.keyboard.press("Tab");
  // The first of January, as some computers have the day before the month.
  await page.keyboard.type("010120260230PM");
  await expect(time).toHaveValue(/^2026-01-01T(02|14):30$/);

  await time.fill("0026-01-01T10:00");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(time).toBeFocused();
  await expect(dialog).toBeVisible();
  await time.fill("2026-01-01T10:00");
  await save(page);
  await expect(itemsOf(page, "Timeline").first()).toContainText("Jan 1");
});
