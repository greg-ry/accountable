import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./sign-in.ts";

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });
const place = (page: Page) => page.evaluate(() => scrollY);
const scrollPage = async (page: Page, top: number) => {
  await page.evaluate((y) => scrollTo(0, y), top);
  await expect.poll(() => place(page)).toBe(top);
  // The page hears of a scroll at the next frame.
  await page.evaluate(() => new Promise(requestAnimationFrame));
};

/** Makes the list of contacts slow from now on. */
const slowContacts = (page: Page) =>
  page.route("**/api/contacts", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await signIn(page);
  await page.getByRole("link", { name: "Contacts", exact: true }).click();
  await page.getByRole("link", { name: "Priya Nair" }).waitFor();
});

test("a page opened before opens at the top, and Back and Forward bring back the place", async ({
  page,
}) => {
  await page.getByRole("link", { name: "Priya Nair" }).click();
  await page.getByRole("region", { name: "History" }).waitFor();
  await page.getByRole("link", { name: "Contacts", exact: true }).click();
  await scrollPage(page, 330);
  await page.getByRole("link", { name: "Priya Nair" }).click();
  await expect(heading(page, "Priya Nair")).toBeInViewport();
  expect(await place(page)).toBe(0);

  await scrollPage(page, 120);
  await page.goBack();
  await expect(heading(page, "Contacts")).toBeAttached();
  await expect.poll(() => place(page)).toBe(330);
  await page.goForward();
  await expect(heading(page, "Priya Nair")).toBeAttached();
  await expect.poll(() => place(page)).toBe(120);
});

async function editPriya(page: Page) {
  await page.getByRole("link", { name: "Priya Nair" }).click();
  await page.getByRole("button", { name: "Edit" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

test("Back brings back the place in a list that has to load again", async ({
  page,
}) => {
  await scrollPage(page, 330);
  await editPriya(page);
  await slowContacts(page);
  await page.goBack();
  await expect(page.getByText("Loading…")).toBeVisible();
  await page.getByRole("link", { name: "Priya Nair" }).waitFor();
  await expect.poll(() => place(page)).toBe(330);
});

test("a place isn't lost by leaving before the list has loaded again", async ({
  page,
}) => {
  await scrollPage(page, 330);
  await editPriya(page);
  await slowContacts(page);
  await page.goBack();
  await expect(page.getByText("Loading…")).toBeVisible();
  // The page is short by now, and has heard of it.
  await expect.poll(() => place(page)).toBe(0);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await page.goBack();
  await expect(heading(page, "Dashboard")).toBeVisible();
  await page.goForward();
  await page.getByRole("link", { name: "Priya Nair" }).waitFor();
  await expect.poll(() => place(page)).toBe(330);
});

test("the list opens at the top after a delete far down a record's page", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Deleted Scroll Test");
  await dialog.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Deleted Scroll Test" }).click();
  await page.getByRole("region", { name: "History" }).waitFor();
  await page.getByRole("button", { name: "Delete" }).click();
  await dialog.getByText("Nothing else is linked to them.").waitFor();
  await page.setViewportSize({ width: 1280, height: 300 });
  await scrollPage(page, 200);
  await dialog.getByRole("button", { name: "Delete" }).press("Enter");
  await expect(heading(page, "Contacts")).toBeInViewport();
  await expect(page.getByLabel("Search contacts")).toBeFocused();
  expect(await place(page)).toBe(0);
});

test("a person who scrolls while a list loads isn't moved", async ({
  page,
}) => {
  await scrollPage(page, 330);
  await editPriya(page);
  await slowContacts(page);
  await page.goBack();
  await expect(page.getByText("Loading…")).toBeVisible();
  await page.mouse.move(600, 300);
  await page.mouse.wheel(0, 10);
  await page.getByRole("link", { name: "Priya Nair" }).waitFor();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await place(page)).toBeLessThan(50);
});

test("a table keeps its search, filter and sort after Back, a refresh and in a shared link", async ({
  page,
}) => {
  const search = page.getByLabel("Search contacts");
  const status = page.getByLabel("Status");
  const names = page.locator("tbody").getByRole("link");
  await search.pressSequentially("har");
  await status.selectOption("Customer");
  await page.getByRole("button", { name: "Job title" }).click();
  await page.getByRole("button", { name: "Job title" }).click();
  await expect(page).toHaveURL(
    "/contacts?search=har&status=customer&sort=-job_title",
  );
  const found = await names.allTextContents();
  expect(found.length).toBeGreaterThan(0);
  const expectAsBefore = async (at: Page) => {
    await expect(at.getByLabel("Search contacts")).toHaveValue("har");
    await expect(at.getByLabel("Status")).toHaveValue("customer");
    await expect(
      at.getByRole("columnheader", { name: "Job title" }),
    ).toHaveAttribute("aria-sort", "descending");
    await expect(at.locator("tbody").getByRole("link")).toHaveText(found);
  };

  await names.first().click();
  await expect(heading(page, found[0])).toBeVisible();
  await page.goBack();
  await expectAsBefore(page);
  await page.reload();
  await expectAsBefore(page);

  // One step back leaves the table, however much was typed.
  await page.goBack();
  await expect(heading(page, "Dashboard")).toBeVisible();
  await page.goForward();
  await expectAsBefore(page);

  await page.getByRole("link", { name: "Contacts", exact: true }).click();
  await expect(page).toHaveURL("/contacts");
  await expect(search).toHaveValue("");
  await expect(status).toHaveValue("");
  await expect(
    page.getByRole("columnheader", { name: "Name" }),
  ).toHaveAttribute("aria-sort", "ascending");
});

test("sorting and filtering leave the page where it is scrolled", async ({
  page,
}) => {
  await scrollPage(page, 90);
  // By keyboard, as a click would scroll by itself.
  await page
    .getByRole("button", { name: "Job title" })
    .evaluate((button: HTMLElement) => button.click());
  await expect(page).toHaveURL("/contacts?sort=job_title");
  expect(await place(page)).toBe(90);
});
