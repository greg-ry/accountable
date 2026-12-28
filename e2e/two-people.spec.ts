import type { Browser, Page } from "@playwright/test";
import { ada, sam } from "./people.ts";
import type { Person } from "./people.ts";
import { expect, signIn, test, watch } from "./sign-in.ts";

/** Signs someone in on a computer of their own, beside the test's own page. */
async function atOwnComputer(
  browser: Browser,
  person: Person,
  expectedErrors: RegExp[] = [],
) {
  const context = await browser.newContext();
  const check = await watch(context, expectedErrors);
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

test("a form asks for another organization when a teammate has deleted its own", async ({
  browser,
}) => {
  // The page of the deleted organization loads again after a save.
  const adas = await atOwnComputer(browser, ada, [/status of 404/]);
  const sams = await atOwnComputer(browser, sam);
  const { page } = adas;
  await openSection(page, "Organizations");
  await addNamed(page, "Add organization", "Soon Deleted Works");
  await page.getByRole("link", { name: "Soon Deleted Works" }).click();
  await addNamed(page, "Add contact", "Soon Unlinked Contact");
  await page.getByRole("link", { name: "Soon Unlinked Contact" }).click();
  await page.getByRole("link", { name: "Soon Deleted Works" }).click();

  await openSection(sams.page, "Organizations");
  await sams.page
    .getByRole("button", { name: "Delete Soon Deleted Works" })
    .click();
  const confirm = sams.page.getByRole("dialog");
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();

  const dialog = page.getByRole("dialog");
  const organization = dialog.getByLabel("Organization");
  const save = dialog.getByRole("button", { name: "Save" });
  for (const [button, name] of [
    ["Add contact", "Kept Contact"],
    ["Add deal", "Kept Deal"],
  ]) {
    await page.getByRole("button", { name: button }).click();
    await dialog.getByLabel("Name").fill(name);
    await expect(organization.locator("option:checked")).toHaveText(
      "Deleted organization",
    );
    await save.click();
    await expect(organization).toBeFocused();
    const message = organization.evaluate(
      (select: HTMLSelectElement) => select.validationMessage,
    );
    expect(await message).toBe(
      "That organization no longer exists. Choose another.",
    );
    await expect(dialog.getByLabel("Name")).toHaveValue(name);
    await organization.selectOption("Harborline Freight");
    await save.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert").first()).toContainText(
      "This organization no longer exists. Go to organizations",
    );
  }
  for (const [section, name] of [
    ["Contacts", "Kept Contact"],
    ["Deals", "Kept Deal"],
  ]) {
    await openSection(page, section);
    await expect(page.getByRole("row").filter({ hasText: name })).toContainText(
      "Harborline Freight",
    );
  }
  await adas.leave();
  await sams.leave();
});

/**
 * Leaves the window for another one, and gives back the way to return. The page
 * stays in view beside it, so the browser only says that it has the keyboard again.
 */
async function lookAway(page: Page): Promise<() => Promise<void>> {
  // Playwright otherwise has every page believe that it is always in use.
  const browser = await page.context().newCDPSession(page);
  await browser.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  const other = await page.context().newPage();
  await other.bringToFront();
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(false);
  return async () => {
    await other.close();
    await page.bringToFront();
  };
}

async function chooseStage(page: Page, deal: string, stage: string) {
  await page.getByRole("button", { name: `Edit ${deal}` }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Stage").selectOption(stage);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

const rowOf = (page: Page, name: string) =>
  page.getByRole("row").filter({ hasText: name });

test("a list left open shows a teammate's change on return, and an edit there keeps it", async ({
  browser,
}) => {
  const adas = await atOwnComputer(browser, ada);
  const sams = await atOwnComputer(browser, sam);
  const { page } = adas;
  await openSection(page, "Deals");
  await addNamed(page, "Add deal", "Left Open Deal");
  await chooseStage(page, "Left Open Deal", "Proposal");
  const comeBack = await lookAway(page);

  await openSection(sams.page, "Deals");
  await chooseStage(sams.page, "Left Open Deal", "Won");
  await expect(rowOf(page, "Left Open Deal")).toContainText("Proposal");

  // Slow, so that Edit is clicked before the list has loaded again.
  await page.route("**/api/deals", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await comeBack();
  await page.getByRole("button", { name: "Edit Left Open Deal" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Loading…", { exact: true })).toBeVisible();
  await dialog.getByLabel("Name").fill("Left Open Deal, corrected");
  await expect(rowOf(page, "Left Open Deal")).toContainText("Won");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  await sams.page.reload();
  for (const each of [page, sams.page])
    await expect(rowOf(each, "Left Open Deal, corrected")).toContainText("Won");
  await adas.leave();
  await sams.leave();
});

test("coming back keeps what was typed, what was opened and the scroll place", async ({
  browser,
}) => {
  const adas = await atOwnComputer(browser, ada);
  const sams = await atOwnComputer(browser, sam);
  const { page } = adas;
  await page.setViewportSize({ width: 1280, height: 400 });
  await openSection(page, "Deals");
  await addNamed(page, "Add deal", "Long Story Deal");
  await page.getByRole("link", { name: "Long Story Deal" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Description").fill("A line of it\n".repeat(40));
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await openSection(sams.page, "Deals");

  await page.getByRole("button", { name: "Show more" }).click();
  await page.evaluate(() => scrollTo(0, 300));
  let comeBack = await lookAway(page);
  await chooseStage(sams.page, "Long Story Deal", "Qualified");
  await comeBack();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details).toContainText("Qualified");
  await expect(page.getByRole("button", { name: "Show less" })).toBeVisible();
  // The new entry above pushes the text down, and the browser keeps it in place.
  expect(await page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(300);

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await dialog.getByLabel("Name").fill("Typed so far");
  await dialog.getByLabel("Organization").selectOption("Harborline Freight");
  comeBack = await lookAway(page);
  await chooseStage(sams.page, "Long Story Deal", "Won");
  await comeBack();
  await expect(details).toContainText("Won");
  await expect(dialog.getByLabel("Name")).toHaveValue("Typed so far");
  await expect(
    dialog.getByLabel("Organization").locator("option:checked"),
  ).toHaveText("Harborline Freight");
  await expect(dialog.getByLabel("Stage")).toHaveValue("qualified");
  await adas.leave();
  await sams.leave();
});
