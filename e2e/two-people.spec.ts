import type { Browser, Page } from "@playwright/test";
import { ada, sam } from "./people.ts";
import type { Person } from "./people.ts";
import { expect, signIn, test, watch } from "./sign-in.ts";

/** Signs someone in on a computer of their own, beside the test's own page. */
async function atOwnComputer(browser: Browser, person: Person) {
  const context = await browser.newContext();
  const check = await watch(context, []);
  const page = await context.newPage();
  await signIn(page, person);
  return {
    page,
    leave: async () => {
      check();
      await context.close();
    },
  };
}

async function addNamed(page: Page, button: string, name: string) {
  await page.getByRole("button", { name: button }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

const openSection = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true }).click();

test("two people see each other's contacts after a reload, with who added them", async ({
  browser,
}) => {
  const adas = await atOwnComputer(browser, ada);
  const sams = await atOwnComputer(browser, sam);
  await openSection(adas.page, "Contacts");
  await openSection(sams.page, "Contacts");
  await addNamed(adas.page, "Add contact", "Contact From Ada");
  await addNamed(sams.page, "Add contact", "Contact From Sam");

  for (const { page } of [adas, sams]) {
    await page.reload();
    for (const [contact, addedBy] of [
      ["Contact From Ada", "Ada Example"],
      ["Contact From Sam", "sam@example.com"],
    ]) {
      const row = page.getByRole("row").filter({
        has: page.getByRole("link", { name: contact }),
      });
      await expect(row.getByRole("cell", { name: addedBy })).toBeVisible();
    }
  }
  await adas.leave();
  await sams.leave();
});

test("when two people edit one deal the last save wins, and the history has both", async ({
  browser,
}) => {
  const adas = await atOwnComputer(browser, ada);
  const sams = await atOwnComputer(browser, sam);
  await openSection(adas.page, "Deals");
  await addNamed(adas.page, "Add deal", "Two People Deal");
  await openSection(sams.page, "Deals");

  // Both forms are open before either is saved.
  for (const [{ page }, value] of [
    [adas, "2000"],
    [sams, "3000"],
  ] as const) {
    await page.getByRole("link", { name: "Two People Deal" }).click();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Value in US dollars").fill(value);
  }
  for (const { page } of [adas, sams]) {
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
  }

  for (const { page } of [adas, sams]) {
    await page.reload();
    await expect(page.getByRole("region", { name: "Details" })).toContainText(
      "$3,000",
    );
    const history = page.getByRole("region", { name: "History" });
    // The newest is first.
    await expect(history.getByRole("listitem")).toContainText([
      /sam@example\.com changed the deal.*Value from \$2,000 to \$3,000/,
      /Ada Example changed the deal.*Value from \$0 to \$2,000/,
      "Ada Example added the deal",
    ]);
  }
  await adas.leave();
  await sams.leave();
});
