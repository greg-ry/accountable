import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./sign-in.ts";

// Every test shares one database, so each uses a name of its own.
async function addOrganization(page: Page, name: string, industry: string) {
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Website").fill("table-test.example");
  await page.getByLabel("Industry").fill(industry);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

const rowOf = (page: Page, name: string) =>
  page.getByRole("row").filter({ has: page.getByRole("link", { name }) });

const names = (page: Page) => page.locator("tbody").getByRole("link");

test("add, find, sort, edit, reload and delete", async ({ page }) => {
  await signIn(page);
  await addOrganization(page, "Zebra Table Test", "Alpha industry");
  await addOrganization(page, "Aardvark Table Test", "Beta industry");
  const zebra = rowOf(page, "Zebra Table Test");
  await expect(zebra).toContainText("https://table-test.example");
  await expect(zebra).toContainText("Ada Example");
  await expect(rowOf(page, "Harborline Freight")).toContainText("Sample data");

  const search = page.getByLabel("Search organizations");
  await search.fill("table test");
  await expect(names(page)).toHaveText([
    "Aardvark Table Test",
    "Zebra Table Test",
  ]);
  await page.getByRole("button", { name: "Industry" }).click();
  await expect(names(page)).toHaveText([
    "Zebra Table Test",
    "Aardvark Table Test",
  ]);

  await page.getByRole("button", { name: "Edit Zebra Table Test" }).click();
  await page.getByLabel("Industry").fill("Gamma industry");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(zebra).toContainText("Gamma industry");
  await page.reload();
  await expect(zebra).toContainText("Gamma industry");

  await search.fill("table test");
  const openDelete = page.getByRole("button", {
    name: "Delete Zebra Table Test",
  });
  await openDelete.click();
  const dialog = page.getByRole("dialog", { name: "Delete Zebra Table Test?" });
  await expect(dialog).toContainText("Nothing else is linked to it.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(openDelete).toBeFocused();
  await expect(zebra).toBeVisible();

  await openDelete.click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toBeHidden();
  await expect(zebra).toBeHidden();
  await expect(search).toBeFocused();
  await page.reload();
  await expect(rowOf(page, "Aardvark Table Test")).toBeVisible();
  await expect(zebra).toBeHidden();
});
