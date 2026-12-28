import type { Locator, Page } from "@playwright/test";
import { ada } from "./people.ts";
import {
  chooseTheme,
  expect,
  fillSignIn,
  openUserMenu,
  signIn,
  test,
} from "./sign-in.ts";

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
  // Read out by a screen reader, so there before the first figure is.
  const heard = revenue.getByRole("status");
  const tip = revenue.locator(".chart-tooltip");
  await expect(chart).toBeVisible();
  const rows = await revenue.getByRole("row").allTextContents();
  await expect(heard).toHaveCount(1);
  await expect(heard).toBeEmpty();
  await expect(tip).toHaveAttribute("aria-hidden", "true");
  const firstStatus = (await heard.elementHandle())!;
  const texts = async () =>
    [await tip.textContent(), await firstStatus.textContent()].map((text) =>
      text!.replace(" $", "$"),
    );

  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width - 60, box.y + box.height / 2);
  await expect.poll(texts).toEqual([rows[12], rows[12]]);
  await page.mouse.move(0, 0);
  await expect(tip).toBeHidden();
  await expect(heard).toBeEmpty();

  await chart.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(texts).toEqual([rows[2], rows[2]]);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(texts).toEqual([rows[1], rows[1]]);
});

test("the box with a month's figure is above the bars, and says deals", async ({
  page,
}) => {
  await page.route("**/api/dashboard?*", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    const months = data.months.map((month: object, place: number) => ({
      ...month,
      deals_won: place === 1 ? 2 : 1,
    }));
    await route.fulfill({ response, json: { ...data, months } });
  });
  await signIn(page);
  const deals = part(page, "Deals won by month");
  const tip = deals.locator(".chart-tooltip");
  await deals.getByRole("application").focus();
  await expect(tip).toHaveText(/ 1 deal$/);
  await page.keyboard.press("ArrowRight");
  await expect(tip).toHaveText(/ 2 deals$/);
  const number = deals.locator(".chart svg text", { hasText: /^2$/ });
  const bottomOf = async (box: Locator) => {
    const { y, height } = (await box.boundingBox())!;
    return y + height;
  };
  const top = (await number.boundingBox())!.y;
  await expect.poll(() => bottomOf(tip)).toBeLessThanOrEqual(top);
  // Below the chart's name.
  const name = deals.getByRole("heading");
  expect((await tip.boundingBox())!.y).toBeGreaterThanOrEqual(
    await bottomOf(name),
  );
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
      const seen = { bar: new Set<string>(), line: new Set<string>() };
      Object.assign(window, { seen });
      const look = () => {
        // The last bar, this month's.
        const bar = document.querySelector(".chart g.this-month rect");
        if (bar) seen.bar.add(bar.getAttribute("height")!);
        // How much of the line shows, while it is being drawn.
        const line = document.querySelector(".chart .recharts-area");
        const drawn = line?.querySelector("clipPath rect");
        if (line) seen.line.add(drawn?.getAttribute("width") ?? "all of it");
        requestAnimationFrame(look);
      };
      look();
    });
    // Seen from its first frame, and so not while the first page still loads.
    await signIn(page);
    await expect(part(page, "Deals won by month")).toBeVisible();
    await page.waitForTimeout(600);
    const counts = await page.evaluate(() => {
      const { seen } = window as unknown as {
        seen: { bar: Set<string>; line: Set<string> };
      };
      return [seen.bar.size, seen.line.size];
    });
    for (const count of counts) {
      if (moves) expect(count).toBeGreaterThan(1);
      else expect(count).toBe(1);
    }
  });
}

test("the charts follow the theme at once", async ({ page }) => {
  await signIn(page);
  const styleOf = (mark: Locator, property: "fill" | "stroke") =>
    mark.evaluate((element, name) => getComputedStyle(element)[name], property);
  const revenue = part(page, "Revenue won by month");
  const line = revenue.locator(".recharts-area-curve");
  const amount = revenue.locator(".chart tspan", { hasText: "$0" }).first();
  const bars = part(page, "Deals won by month").locator(".chart rect[rx]");
  const colors = async () => ({
    line: await styleOf(line, "stroke"),
    amount: await styleOf(amount, "fill"),
    earlierBar: await styleOf(bars.first(), "fill"),
  });
  await expect.poll(colors).toEqual({
    line: "rgb(7, 59, 76)",
    amount: "rgb(69, 102, 116)",
    earlierBar: "rgb(111, 139, 150)",
  });
  await openUserMenu(page);
  await chooseTheme(page, "Dark");
  await expect.poll(colors).toEqual({
    line: "rgb(205, 216, 219)",
    amount: "rgb(146, 168, 176)",
    earlierBar: "rgb(104, 130, 140)",
  });
});

for (const [name, from] of [
  ["Pipeline", "/contacts"],
  ["Pipeline", "/"],
  ["Dashboard", "/contacts"],
  ["Dashboard", "/pipeline"],
]) {
  test(`${name} says it is loading as soon as it is chosen from ${from}`, async ({
    page,
  }) => {
    let send = () => {};
    const maySend = new Promise<void>((resolve) => (send = resolve));
    await page.route(`**/assets/${name}Page-*.js`, async (route) => {
      await maySend;
      await route.continue();
    });
    await page.goto(from);
    await fillSignIn(page, ada.email, ada.password);
    const main = page.getByRole("main");
    const heading = main.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    const link = page.getByRole("link", { name, exact: true });
    await link.click();
    await expect(main.getByText("Loading…")).toBeVisible();
    await expect(heading).toBeHidden();
    await expect(link).toHaveAttribute("aria-current", "page");
    send();
    await expect(main.getByRole("heading", { name, level: 1 })).toBeVisible();
  });
}

for (const width of [1024, 1280, 1920]) {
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
      const billion = { deals: 1, value: 1_234_567_890_123 };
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
    // An amount never breaks inside, however long.
    for (const amount of await page.locator(".sales .number").all()) {
      const { lines, isCut } = await amount.evaluate((p) => {
        const text = document.createRange();
        text.selectNodeContents(p);
        return {
          lines: text.getClientRects().length,
          isCut: p.scrollWidth > p.clientWidth,
        };
      });
      expect(lines).toBe(1);
      expect(isCut).toBe(false);
    }
    // The two figures leave the funnel its room, and the open pipeline is the larger.
    const figures = (await page.locator(".figures").boundingBox())!;
    expect(figures.width).toBeLessThanOrEqual(width * 0.3);
    const [open, expected] = await page
      .locator(".figures .number")
      .evaluateAll((all) =>
        all.map((figure) => parseFloat(getComputedStyle(figure).fontSize)),
      );
    expect(open).toBeGreaterThan(expected);
    const revenue = part(page, "Revenue won by month");
    const panel = (await revenue.boundingBox())!;
    const figure = (await revenue
      .locator("svg")
      .getByText("$990,000,000")
      .boundingBox())!;
    expect(figure.x + figure.width).toBeLessThan(panel.x + panel.width);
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

/** Where the text of each is drawn, and on how many lines. */
const drawn = (texts: Locator) =>
  texts.evaluateAll((all) =>
    all.map((part) => {
      const text = document.createRange();
      text.selectNodeContents(part);
      const { left, right } = text.getBoundingClientRect();
      return { left, right, lines: text.getClientRects().length };
    }),
  );

const gaps = (texts: { left: number; right: number }[]) =>
  texts.slice(1).map(({ left }, place) => left - texts[place].right);

test("the names and shares of the stages stay whole and apart in a narrow window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await signIn(page);
  const names = page.locator(".funnel h3");
  await expect(names).toHaveCount(5);
  const drawnNames = await drawn(names);
  expect(drawnNames.map(({ lines }) => lines)).toEqual([1, 1, 1, 1, 1]);
  expect(Math.min(...gaps(drawnNames))).toBeGreaterThan(4);

  const shares = page.locator(".funnel p.soft");
  await expect(shares.last()).toHaveText(/%/);
  for (const share of ["81%", "100%", "under 1%"]) {
    await shares.evaluateAll((all, text) => {
      for (const part of all)
        part.textContent = part.textContent!.replace(/^.*%/, text);
    }, share);
    const [, ...drawnShares] = await drawn(shares);
    // The share, then "of New".
    expect(drawnShares.map(({ lines }) => lines)).toEqual([2, 2, 2, 2]);
    expect(Math.min(...gaps(drawnShares))).toBeGreaterThan(8);
  }
});
