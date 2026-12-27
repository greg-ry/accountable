import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./sign-in.ts";

// Every test shares one database, so each uses a name of its own.
async function addLead(page: Page, name: string, jobTitle: string) {
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Job title").fill(jobTitle);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

const names = (page: Page) => page.locator("tbody").getByRole("link");

test("add a lead, filter, search, sort, edit, reload, history and delete", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Contacts" }).click();
  await addLead(page, "Zelda Contact Test", "Alpha buyer");
  await addLead(page, "Abel Contact Test", "Beta buyer");
  const zelda = page
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: "Zelda Contact Test" }) });
  await expect(zelda).toContainText("Lead");

  const filter = page.getByLabel("Status");
  await filter.selectOption("Lead");
  await page.getByLabel("Search contacts").fill("contact test");
  await expect(names(page)).toHaveText([
    "Abel Contact Test",
    "Zelda Contact Test",
  ]);
  await page.getByRole("button", { name: "Job title" }).click();
  await expect(names(page)).toHaveText([
    "Zelda Contact Test",
    "Abel Contact Test",
  ]);

  await page.getByRole("link", { name: "Zelda Contact Test" }).click();
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Status").selectOption("Customer");
  await dialog
    .getByLabel("Organization")
    .selectOption("Bluestem Dental Partners");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details).toContainText("Customer");
  await expect(
    details.getByRole("link", { name: "Bluestem Dental Partners" }),
  ).toBeVisible();
  const change = page
    .getByRole("region", { name: "History" })
    .getByRole("listitem")
    .first();
  await expect(change).toContainText("Ada Example changed the contact");
  await expect(change).toContainText("Status from Lead to Customer");
  await expect(change).toContainText(
    "Organization from none to Bluestem Dental Partners",
  );

  await page.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toContainText("Nothing else is linked to them.");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(page.getByLabel("Search contacts")).toBeFocused();
  await expect(
    page.getByRole("link", { name: "Abel Contact Test" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Zelda Contact Test" }),
  ).toBeHidden();
});

test("very long values wrap, and the table fits a 1280 pixel window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page);
  await page.getByRole("link", { name: "Organizations" }).click();
  const long = (start: string) => `${start}${"a".repeat(190)}`;
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(long("Wide "));
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("link", { name: "Contacts" }).click();
  await page.getByRole("button", { name: "Add contact" }).click();
  await dialog.getByLabel("Name").fill(long("Wide "));
  await dialog
    .getByLabel("Email")
    .fill(`${long("wide")}@example.com`.slice(-200));
  await dialog.getByLabel("Job title").fill(long("Job "));
  await dialog.getByLabel("Status").selectOption("Qualified");
  await dialog.getByLabel("Organization").selectOption(long("Wide "));
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: long("Wide ") }) });
  const cells = row.getByRole("cell");
  // Name to Added by: each stays wide enough to read.
  for (const [index, narrowest] of [150, 120, 120, 120, 60, 60].entries()) {
    const box = await cells.nth(index).boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(narrowest);
  }
  // One line each, so no word of theirs is broken.
  for (const text of ["Qualified", "Ada Example"]) {
    const box = await row.getByText(text, { exact: true }).boundingBox();
    expect(box!.height).toBeLessThan(30);
  }
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(1280);
});
