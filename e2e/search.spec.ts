import type { Locator, Page } from "@playwright/test";
import { sam } from "./people.ts";
import {
  expect,
  fillSignIn,
  openUserMenu,
  signIn,
  signOut,
  test,
} from "./sign-in.ts";

const search = (page: Page) => page.getByRole("search");
const box = (page: Page) =>
  page.getByRole("searchbox", { name: "Search", exact: true });
const list = (page: Page) => page.locator(".search-results");

/** Whether the middle of a part of the page can be seen, with nothing over it. */
const isOnTop = (part: Locator) =>
  part.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const top = document.elementFromPoint(x + width / 2, y + height / 2);
    return element.contains(top);
  });

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const long = "Long ".repeat(12) + "x".repeat(140);

/** Answers every search with six long names of each kind. */
const findLongNames = (page: Page) =>
  page.route("**/api/search?*", (route) =>
    route.fulfill({
      json: ["organization", "contact", "deal"].flatMap((kind) =>
        [1, 2, 3, 4, 5, 6].map((id) => ({
          kind,
          id,
          name: long,
          detail: long,
        })),
      ),
    }),
  );

test("a sample organization, contact and deal are found from the pipeline, in any case", async ({
  page,
}) => {
  await signIn(page);
  for (const [typed, name] of [
    ["hARBORLINE", "Harborline Freight"],
    ["yA nAI", "Priya Nair"],
    ["TRACKING, NORTH", "Fleet tracking, north depot"],
  ]) {
    await page.getByRole("link", { name: "Pipeline" }).click();
    await box(page).fill(typed);
    await search(page).getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(box(page)).toHaveValue("");
    await expect(list(page)).toBeHidden();
  }
});

test("a search works by keyboard alone, and goes on from the page it opens", async ({
  page,
}) => {
  await signIn(page);
  await box(page).focus();
  await page.keyboard.type("harborline");
  const links = search(page).getByRole("link");
  await expect(links.first()).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(links.first()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(box(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(list(page)).toBeHidden();
  await expect(box(page)).toHaveValue("harborline");

  // Tab past the last one closes it.
  await page.keyboard.press("ArrowDown");
  await links.last().focus();
  await page.keyboard.press("Tab");
  await expect(list(page)).toBeHidden();
  await expect(page.getByRole("button", { name: /^User menu/ })).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("ArrowDown");
  await expect(links.first()).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(links.first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { level: 1, name: "Harborline Freight" }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Edit" }).first(),
  ).toBeFocused();
});

test("results follow a record that is added, renamed and deleted", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Organizations" }).click();
  await box(page).fill("search fresh");
  await expect(page.getByText("Nothing found.")).toBeVisible();

  await page.getByRole("button", { name: "Add organization" }).click();
  await expect(list(page)).toBeHidden();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Search Fresh Old");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await box(page).click();
  await search(page).getByRole("link", { name: "Search Fresh Old" }).click();

  await page.getByRole("button", { name: "Edit" }).click();
  await dialog.getByLabel("Name").fill("Search Fresh New");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await box(page).fill("search fresh");
  await expect(search(page).getByRole("link")).toHaveText(["Search Fresh New"]);
  // The page it is already on.
  await page.keyboard.press("Enter");
  await expect(box(page)).toHaveValue("");

  await page.getByRole("button", { name: "Delete" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await box(page).fill("search fresh");
  await expect(page.getByText("Nothing found.")).toBeVisible();
});

test("the list and the keyboard's place are still there after going to another tab", async ({
  page,
  context,
}) => {
  await signIn(page);
  await box(page).fill("harborline");
  const first = search(page).getByRole("link").first();
  await expect(first).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(first).toBeFocused();
  // Playwright pretends that every page has focus.
  const browser = await context.newCDPSession(page);
  await browser.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  const other = await context.newPage();
  await other.goto("/favicon.svg");
  await other.bringToFront();
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(false);
  await page.bringToFront();
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true);
  await expect(first).toBeFocused();
});

test("a result opened in a new tab leaves the search as it is", async ({
  page,
  context,
}) => {
  await signIn(page);
  await box(page).fill("harborline");
  const first = search(page).getByRole("link").first();
  const opened = context.waitForEvent("page");
  await first.click({ modifiers: ["ControlOrMeta"] });
  await expect(await opened).toHaveURL(/\/organizations\/\d+$/);
  await expect(box(page)).toHaveValue("harborline");
  await expect(first).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("the next person finds the box empty and closed", async ({ page }) => {
  await signIn(page);
  await box(page).fill("harborline");
  await expect(search(page).getByRole("link").first()).toBeVisible();
  await openUserMenu(page);
  await expect(list(page)).toBeHidden();
  await signOut(page);
  await expect(box(page)).toBeHidden();
  await fillSignIn(page, sam.email, sam.password);
  await expect(box(page)).toHaveValue("");
  await expect(list(page)).toBeHidden();
});

test("the user menu closes when the keyboard goes back to the box", async ({
  page,
}) => {
  await signIn(page);
  await openUserMenu(page);
  const signOutButton = page.getByRole("button", { name: "Sign out" });
  await expect(signOutButton).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  await expect(box(page)).toBeFocused();
  await expect(signOutButton).toBeHidden();
});

test.describe("over the board", () => {
  test.use({ expectedErrors: [/status of 409/] });

  test("the list covers the headings and the message while it is open", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await findLongNames(page);
    await page.route("**/api/deals/*/move", (route) =>
      route.fulfill({
        status: 409,
        json: { detail: "Try again. ".repeat(20) },
      }),
    );
    await signIn(page);
    await page.getByRole("link", { name: "Pipeline" }).click();
    const card = page
      .getByRole("region", { name: "New", exact: true })
      .getByRole("group")
      .first();
    await card.focus();
    await page.keyboard.press("Space");
    await expect(page.locator(".lifted")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
    const message = page.getByRole("alert");
    await expect(message).toBeVisible();

    await box(page).fill("long");
    await expect(search(page).getByRole("link").first()).toBeVisible();
    // Clicks go through the message, and then the check below doesn't see it.
    await page.addStyleTag({
      content: ".board-message { pointer-events: auto }",
    });
    // Over the headings of the last columns, down to near the window's edge.
    const { x, y, width, height } = (await list(page).boundingBox())!;
    const onTopAt = (atX: number, atY: number) =>
      page.evaluate(
        ([left, top]) =>
          !!document.elementFromPoint(left, top)?.closest(".search-results"),
        [atX, atY],
      );
    for (let step = 1; step < 20; step++)
      expect(
        await onTopAt(x + width / 2, y + (height * step) / 20),
        `${step}`,
      ).toBe(true);
    await page.keyboard.press("Escape");
    expect(await isOnTop(page.locator(".stage-head").last())).toBe(true);
    await expect(message).toBeVisible();
  });
});

for (const width of [1280, 1024, 800])
  test(`the top bar and the longest names fit a window ${width} pixels wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 600 });
    await findLongNames(page);
    await signIn(page);
    await page.getByRole("link", { name: "Contacts" }).click();
    await expect(page.getByRole("table")).toBeVisible();
    const parts = page.locator(
      ".product-name, nav a, .search input, .menu-button",
    );
    await expect(parts).toHaveCount(8);
    const boxes = await parts.evaluateAll((all) =>
      all.map((part) => part.getBoundingClientRect().toJSON()),
    );
    for (const [index, one] of boxes.entries()) {
      expect(one.left).toBeGreaterThanOrEqual(0);
      expect(one.right).toBeLessThanOrEqual(width);
      for (const other of boxes.slice(index + 1))
        expect(
          one.right <= other.left || one.bottom <= other.top,
          `${index} is clear of what follows it`,
        ).toBe(true);
    }
    // On one line, unless there is no room.
    const isOneLine = boxes[7].top < boxes[0].bottom;
    expect(isOneLine).toBe(width >= 1024);
    expect(boxes[7].left - boxes[6].right).toBe(24);
    const barEnd = (await page.getByRole("banner").boundingBox())!.height;

    const before = await sidewaysScroll(page);
    if (width === 1280) expect(before).toBe(0);
    await box(page).fill("long");
    const last = search(page).getByRole("link").last();
    await expect(last).toBeVisible();
    expect(await sidewaysScroll(page)).toBe(before);
    const area = (await list(page).boundingBox())!;
    expect(area.y).toBeGreaterThan(barEnd);
    expect(area.x).toBeGreaterThanOrEqual(0);
    expect(area.x + area.width).toBeLessThanOrEqual(width);
    expect(area.y + area.height).toBeLessThanOrEqual(600);
    expect(
      await list(page).evaluate((part) => part.scrollWidth - part.clientWidth),
    ).toBe(0);
    await last.focus();
    expect(await isOnTop(last.locator("span").last())).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(0);

    await openUserMenu(page);
    const menu = (await page.locator(".user-menu").boundingBox())!;
    expect(menu.y).toBeGreaterThan(barEnd);
  });
