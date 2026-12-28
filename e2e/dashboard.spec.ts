import type { Page } from "@playwright/test";
import { chooseTheme, expect, openUserMenu, signIn, test } from "./sign-in.ts";

// Every test shares one database, so each uses names of its own.
const part = (page: Page, name: string) => page.getByRole("region", { name });
const dollars = (text: string | null) => Number(text!.replace(/\D/g, ""));

const openPipeline = async (page: Page) =>
  dollars(await part(page, "Open pipeline").locator(".number").textContent());

/** This month's figure, from the table for screen readers. */
const thisMonth = async (page: Page, chart: string) =>
  dollars(await part(page, chart).getByRole("cell").last().textContent());

const openDashboard = (page: Page) =>
  page.getByRole("link", { name: "Dashboard", exact: true }).click();

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const twoDigits = (number: number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
};

async function addDeal(page: Page, name: string, value: string) {
  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Value in US dollars").fill(value);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

/** Moves a card from New to Won with the keyboard. */
async function win(page: Page, name: string) {
  await page.getByRole("link", { name: "Pipeline" }).click();
  await page.getByRole("group", { name, exact: true }).focus();
  await page.keyboard.press("Space");
  const heard = page.locator("[aria-live=assertive]");
  await expect(heard).toHaveText(/^Picked up/);
  for (const stage of ["Qualified", "Proposal", "Negotiation", "Won"]) {
    await page.keyboard.press("ArrowRight");
    await expect(heard).toContainText(`in ${stage}.`);
  }
  await page.keyboard.press("Space");
  await expect(heard).toHaveText(/^Dropped/);
}

test("a deal won on the board leaves the open pipeline and adds to this month", async ({
  page,
}) => {
  await signIn(page);
  await addDeal(page, "Dashboard Won Test", "4321");
  await openDashboard(page);
  await expect(part(page, "Open pipeline")).toBeVisible();
  const open = await openPipeline(page);
  const revenue = await thisMonth(page, "Revenue won by month");
  const deals = await thisMonth(page, "Deals won by month");

  await win(page, "Dashboard Won Test");
  await openDashboard(page);
  await expect.poll(() => openPipeline(page)).toBe(open - 4321);
  expect(await thisMonth(page, "Revenue won by month")).toBe(revenue + 4321);
  expect(await thisMonth(page, "Deals won by month")).toBe(deals + 1);
  await expect(
    part(page, "Recent activity").getByRole("listitem").first(),
  ).toContainText("Moved from New to Won");
});

test("a follow-up for tomorrow is in upcoming until it is marked done", async ({
  page,
}) => {
  await signIn(page);
  await addDeal(page, "Dashboard Task Test", "10");
  await page.getByRole("link", { name: "Dashboard Task Test" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Description").fill("Send the dashboard quote");
  await dialog.getByLabel("Follow-up date").fill(inDays(1));
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();

  await openDashboard(page);
  const followUps = part(page, "Follow-ups");
  const upcoming = followUps.getByRole("list", { name: "Upcoming" });
  // Other follow-ups can be before it.
  const showAll = followUps.getByRole("button", {
    name: /^Show all .*upcoming/,
  });
  await expect(upcoming).toBeVisible();
  if (await showAll.isVisible()) await showAll.click();
  const box = upcoming.getByLabel("Done: Send the dashboard quote");
  await expect(box).toBeVisible();

  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).toBeHidden();
  await expect(followUps.locator(":focus")).toHaveAttribute(
    "aria-label",
    /^Done: /,
  );
  await page.reload();
  await expect(followUps).toBeVisible();
  await expect(followUps).not.toContainText("Send the dashboard quote");
});

test("a chart shows a month's figures by pointing and with the arrow keys", async ({
  page,
}) => {
  await signIn(page);
  const revenue = part(page, "Revenue won by month");
  const chart = revenue.getByRole("application");
  const tip = revenue.getByRole("status");
  await expect(chart).toBeVisible();
  const rows = await revenue.getByRole("row").allTextContents();
  const textOf = async () => (await tip.textContent())!.replace(" $", "$");

  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width - 60, box.y + box.height / 2);
  await expect.poll(textOf).toBe(rows[12]);
  await page.mouse.move(0, 0);
  await expect(tip).toBeHidden();

  await chart.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(textOf).toBe(rows[2]);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(textOf).toBe(rows[1]);
});

for (const [motion, moves] of [
  ["reduce", false],
  ["no-preference", true],
] as const) {
  test(`with motion set to ${motion}, the charts ${moves ? "move" : "don't move"} as they appear`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.addInitScript(() => {
      const seen = new Set<string>();
      Object.assign(window, { heightsSeen: seen });
      const look = () => {
        // The last bar, this month's.
        const bar = document.querySelector(".chart g.this-month rect");
        if (bar) seen.add(bar.getAttribute("height")!);
        requestAnimationFrame(look);
      };
      look();
    });
    // Seen from its first frame, and so not while the first page still loads.
    await signIn(page);
    await expect(part(page, "Deals won by month")).toBeVisible();
    await page.waitForTimeout(600);
    const count = await page.evaluate(
      () =>
        (window as unknown as { heightsSeen: Set<string> }).heightsSeen.size,
    );
    if (moves) expect(count).toBeGreaterThan(1);
    else expect(count).toBe(1);
  });
}

test("the charts follow the theme at once", async ({ page }) => {
  await signIn(page);
  const line = part(page, "Revenue won by month").locator(
    ".recharts-area-curve",
  );
  const color = () => line.evaluate((path) => getComputedStyle(path).stroke);
  await expect.poll(color).toBe("rgb(7, 59, 76)");
  await openUserMenu(page);
  await chooseTheme(page, "Dark");
  await expect.poll(color).toBe("rgb(205, 216, 219)");
});

for (const width of [1280, 1920]) {
  test(`very long text and amounts fit a window ${width} pixels wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/api/dashboard?*", async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      const long = {
        ...data.follow_ups[0],
        description: "a".repeat(10_000),
        contact: null,
        deal: { id: 1, name: "b".repeat(200) },
      };
      const billion = { deals: 1, value: 99_000_000_000 };
      await route.fulfill({
        response,
        json: {
          ...data,
          open: { ...billion, expected: 99_000_000_000 },
          funnel: data.funnel.map((stage: object) => ({
            ...stage,
            ...billion,
          })),
          // This month is far below the last, where its figure has the least room.
          months: data.months.map((month: object, place: number) => ({
            ...month,
            deals_won: 1,
            revenue_won: place === 11 ? 990_000_000 : 99_000_000_000,
          })),
          follow_ups: [long],
          recent: [{ kind: "activity", at: long.happened_at, activity: long }],
        },
      });
    });
    await signIn(page);
    await expect(part(page, "Follow-ups")).toContainText("bbb");
    const beyond = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(beyond).toBeLessThanOrEqual(0);
    const revenue = part(page, "Revenue won by month");
    const panel = (await revenue.boundingBox())!;
    const figure = (await revenue
      .locator("svg")
      .getByText("$990,000,000")
      .boundingBox())!;
    expect(figure.x + figure.width).toBeLessThan(panel.x + panel.width);
    const amounts = page.locator(".funnel .number");
    for (const amount of await amounts.all()) {
      const isCut = await amount.evaluate((p) => p.scrollWidth > p.clientWidth);
      expect(isCut).toBe(false);
    }
  });
}

test("ordinary follow-ups stay on one line when there is room", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await signIn(page);
  const texts = part(page, "Follow-ups").locator("li .long-text");
  await expect(texts.first()).toBeVisible();
  for (const text of await texts.all())
    expect((await text.boundingBox())!.height).toBeLessThan(30);
});
