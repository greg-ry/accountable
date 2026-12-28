import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./sign-in.ts";

// Every test shares one database, so each uses a name of its own.
async function openOrganizations(page: Page) {
  await signIn(page);
  await page.getByRole("link", { name: "Organizations" }).click();
}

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
  await openOrganizations(page);
  await addOrganization(page, "Zebra Table Test", "Alpha industry");
  await addOrganization(page, "Aardvark Table Test", "Beta industry");
  const zebra = rowOf(page, "Zebra Table Test");
  await expect(zebra).toContainText("table-test.example");
  await expect(zebra).not.toContainText("https://");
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

async function openOrganization(page: Page, name: string) {
  await openOrganizations(page);
  await addOrganization(page, name, "Alpha industry");
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

test("open, edit, see the history and reload", async ({ page }) => {
  await openOrganization(page, "Heron Page Test");
  const history = page.getByRole("region", { name: "History" });
  const entries = history.getByRole("listitem");
  await expect(entries).toHaveText([/Ada Example added the organization/]);

  const edit = page.getByRole("button", { name: "Edit" });
  await edit.click();
  await page.getByLabel("Industry").fill("Delta industry");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(edit).toBeFocused();
  await expect(entries).toHaveCount(2);
  await expect(entries.first()).toContainText(
    "Ada Example changed the organization",
  );
  await expect(entries.first()).toContainText(
    "Industry from Alpha industry to Delta industry",
  );

  await edit.click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  // A reload shows what the server has, not what was on screen before.
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Heron Page Test", level: 1 }),
  ).toBeVisible();
  await expect(entries).toHaveCount(2);
});

test("delete from its own page", async ({ page }) => {
  await openOrganization(page, "Ibis Page Test");
  // Loaded again, so that the list has never been asked for.
  await page.reload();
  await page.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete Ibis Page Test?" });
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(page.getByLabel("Search organizations")).toBeFocused();
  await expect(rowOf(page, "Harborline Freight")).toBeVisible();
  await expect(rowOf(page, "Ibis Page Test")).toBeHidden();
});

test.describe("a record deleted by a teammate", () => {
  test.use({ expectedErrors: [/404/] });

  test("says so and keeps the dialog open", async ({ page }) => {
    let authorization = "";
    page.on("request", (request) => {
      authorization = request.headers().authorization ?? authorization;
    });
    await openOrganization(page, "Jay Page Test");
    await page.getByRole("button", { name: "Edit" }).click();
    const path = new URL(page.url()).pathname;
    const deleted = await page.request.delete(`/api${path}`, {
      headers: { authorization },
    });
    expect(deleted.status()).toBe(204);
    const dialog = page.getByRole("dialog", { name: "Edit Jay Page Test" });
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByRole("alert")).toHaveText(
      "This organization no longer exists.",
    );
    await expect(dialog).toBeVisible();
  });
});

const widthOf = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth);

test("a very long name wraps without squeezing the other columns", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openOrganizations(page);
  const name = `Kite ${"a".repeat(195)}`;
  await addOrganization(page, name, "Kite industry");
  const nameBox = await page.getByRole("link", { name }).boundingBox();
  expect(nameBox!.width).toBeLessThanOrEqual(320);
  // One line each, so no word of theirs is broken.
  const row = rowOf(page, "Bluestem Dental Partners");
  for (const text of ["bluestemdental.example.com", "Healthcare"]) {
    const box = await row.getByText(text, { exact: true }).boundingBox();
    expect(box!.height).toBeLessThan(30);
  }
  expect(await widthOf(page)).toBeLessThanOrEqual(1280);
});

test("the content is as wide as the top bar on a large screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await openOrganizations(page);
  const panel = await page.locator(".panel").boundingBox();
  const userMenu = await page
    .getByRole("button", { name: /^User menu/ })
    .boundingBox();
  expect(panel!.x + panel!.width).toBe(userMenu!.x + userMenu!.width);
});
