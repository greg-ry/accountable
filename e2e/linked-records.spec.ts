import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./sign-in.ts";

// Every test shares one database, so each uses a name of its own.
const region = (page: Page, name: string) => page.getByRole("region", { name });

async function addNamed(page: Page, button: string, name: string) {
  await page.getByRole("button", { name: button }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

test("a deleted organization leaves its contact and deal, and their histories say so", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Organizations" }).click();
  await addNamed(page, "Add organization", "Linked Test Works");
  await page.getByRole("link", { name: "Linked Test Works" }).click();
  await addNamed(page, "Add contact", "Lin Linked Test");
  await region(page, "Contacts")
    .getByRole("link", { name: "Lin Linked Test" })
    .click();

  // From the contact's page, the deal gets both links.
  await addNamed(page, "Add deal", "Linked Test Deal");
  await region(page, "Deals")
    .getByRole("link", { name: "Linked Test Deal" })
    .click();
  const details = region(page, "Details");
  await expect(
    details.getByRole("link", { name: "Lin Linked Test" }),
  ).toBeVisible();
  await details.getByRole("link", { name: "Linked Test Works" }).click();
  await expect(
    region(page, "Deals").getByRole("link", { name: "Linked Test Deal" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Delete Linked Test Works?",
  });
  await expect(dialog).toContainText(
    "Its 1 contact and 1 deal will stay, without an organization.",
  );
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/organizations$/);

  for (const [section, name, kind] of [
    ["Contacts", "Lin Linked Test", "contact"],
    ["Deals", "Linked Test Deal", "deal"],
  ]) {
    await page.getByRole("link", { name: section, exact: true }).click();
    await page.getByRole("link", { name }).click();
    await expect(
      details.locator("dt", { hasText: "Organization" }).locator("+ dd"),
    ).toHaveText("none");
    const change = region(page, "History").getByRole("listitem").first();
    await expect(change).toContainText(`Ada Example changed the ${kind}`);
    await expect(change).toContainText(
      "Organization from Linked Test Works to none",
    );
  }
});
