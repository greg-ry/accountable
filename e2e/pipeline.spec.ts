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

// Every test shares one database, so each uses names of its own.
const column = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const card = (page: Page, name: string) =>
  page.getByRole("group", { name, exact: true });
const cardNames = (page: Page, stage: string) =>
  column(page, stage).getByRole("link");
const figure = (page: Page, label: string) =>
  page.locator(".totals div").filter({ hasText: label }).locator("dd");

const dollars = (text: string | null) => Number(text!.replace(/\D/g, ""));

async function openBoard(page: Page) {
  await page.getByRole("link", { name: "Pipeline" }).click();
  await expect(column(page, "New")).toBeVisible();
}

async function addDeal(
  page: Page,
  stage: string,
  name: string,
  closeDate?: string,
) {
  await column(page, stage).getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Value in US dollars").fill("4000");
  if (closeDate) await dialog.getByLabel("Close date").fill(closeDate);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

async function pickUp(page: Page, name: string) {
  const box = (await card(page, name).boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + box.height - 12);
  await page.mouse.down();
  // The first few pixels only show that this isn't a click.
  await page.mouse.move(box.x + 100, box.y + box.height - 24, { steps: 4 });
  await expect(page.locator(".lifted")).toBeVisible();
}

/** Drops the card in hand over the top edge of another one, or of a column's cards. */
async function dropAtTopOf(page: Page, target: Locator) {
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 4, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator(".lifted")).toBeHidden();
}

const firstCard = (page: Page, stage: string) =>
  column(page, stage).getByRole("group").first();

/** Keeps moves from being answered until the function it gives back is called. */
async function holdMoves(page: Page) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/deals/*/move", async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

test("a card dragged to another stage changes the totals at once, and every page agrees", async ({
  page,
}) => {
  await signIn(page);
  await openBoard(page);
  await addDeal(page, "Proposal", "Board Stage Test");
  await expect(cardNames(page, "Proposal").first()).toHaveText(
    "Board Stage Test",
  );
  // Seen before the move, so that a page left with old data would show it.
  await card(page, "Board Stage Test").getByRole("link").click();
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    "Proposal",
  );
  await openBoard(page);

  const expected = figure(page, "Expected revenue");
  const before = dollars(await expected.textContent());
  const release = await holdMoves(page);
  await pickUp(page, "Board Stage Test");
  await dropAtTopOf(page, firstCard(page, "Negotiation"));
  await expect(cardNames(page, "Negotiation").first()).toHaveText(
    "Board Stage Test",
  );
  await expect(card(page, "Board Stage Test")).toContainText("75%");
  // Darker than the stage's own color, so that its text is easy to read.
  await expect(
    page.locator(".stage-head", { hasText: "Negotiation" }),
  ).toHaveCSS("background-color", "rgb(13, 112, 147)");
  // From 50% to 75% of $4,000, before the server has answered.
  expect(dollars(await expected.textContent())).toBe(before + 1000);
  const reloaded = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/deals") &&
      response.request().method() === "GET",
  );
  release();
  await reloaded;

  // The deal's page doesn't show what it had before the move, even for a moment.
  let sendDeal = () => {};
  const mayLoad = new Promise<void>((resolve) => (sendDeal = resolve));
  await page.route(/\/api\/deals\/\d+$/, async (route) => {
    await mayLoad;
    await route.continue();
  });
  await card(page, "Board Stage Test").getByRole("link").click();
  await expect(page.getByText("Loading…").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" })).toBeHidden();
  sendDeal();
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    "Negotiation",
  );
  await expect(page.getByRole("region", { name: "Timeline" })).toContainText(
    "Moved from Proposal to Negotiation",
  );
  await expect(page.getByRole("region", { name: "History" })).toContainText(
    "Chance of closing from 50% to 75%",
  );
  await page.getByRole("link", { name: "Deals", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "Board Stage Test" });
  await expect(row).toContainText("Negotiation");

  await openBoard(page);
  await page.reload();
  await expect(cardNames(page, "Negotiation").first()).toHaveText(
    "Board Stage Test",
  );
});

test("a card dragged higher in its column stays there after a reload, and a late one says so", async ({
  page,
}) => {
  await signIn(page);
  await openBoard(page);
  await addDeal(page, "Qualified", "Board Order Low", "2025-03-03");
  await addDeal(page, "Qualified", "Board Order High");
  const topTwo = async () =>
    (await cardNames(page, "Qualified").allTextContents()).slice(0, 2);
  expect(await topTwo()).toEqual(["Board Order High", "Board Order Low"]);
  await expect(card(page, "Board Order Low")).toContainText(
    "Late, was due Mar 3, 2025",
  );

  const saved = page.waitForResponse("**/move");
  await pickUp(page, "Board Order Low");
  await dropAtTopOf(page, card(page, "Board Order High"));
  await expect.poll(topTwo).toEqual(["Board Order Low", "Board Order High"]);
  await saved;
  await page.reload();
  await expect(cardNames(page, "Qualified").first()).toHaveText(
    "Board Order Low",
  );
  expect(await topTwo()).toEqual(["Board Order Low", "Board Order High"]);
});

test("a card moves by keyboard, Escape puts it back, and each step is read out", async ({
  page,
}) => {
  await signIn(page);
  await openBoard(page);
  await addDeal(page, "New", "Board Key Test");
  const heard = page.locator("[aria-live=assertive]");
  const moves: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/move")) moves.push(request.url());
  });

  await card(page, "Board Key Test").focus();
  await page.keyboard.press("Space");
  await expect(heard).toHaveText(
    "Picked up Board Key Test, at place 1 in New.",
  );
  await page.keyboard.press("ArrowRight");
  await expect(heard).toHaveText(
    /^Board Key Test is at place \d+ in Qualified\.$/,
  );
  await page.keyboard.press("Escape");
  await expect(heard).toHaveText("Board Key Test is back at place 1 in New.");
  await expect(cardNames(page, "New").first()).toHaveText("Board Key Test");

  await expect(card(page, "Board Key Test")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(heard).toHaveText(/^Picked up/);
  await page.keyboard.press("Space");
  await expect(heard).toHaveText(/ is back at place 1 in New\.$/);
  // Neither changed anything, so nothing was sent.
  expect(moves).toEqual([]);

  await page.keyboard.press("Space");
  await expect(heard).toHaveText(/^Picked up/);
  await page.keyboard.press("ArrowRight");
  await expect(heard).toHaveText(/ in Qualified\.$/);
  const saved = page.waitForResponse("**/move");
  await page.keyboard.press("Space");
  await expect(heard).toHaveText(
    /^Dropped Board Key Test at place \d+ in Qualified\.$/,
  );
  await expect(card(page, "Board Key Test")).toBeFocused();
  await saved;
  await page.reload();
  await expect(
    column(page, "Qualified").getByRole("group", { name: "Board Key Test" }),
  ).toBeVisible();
});

test("a card picked up from the link inside it has the keyboard after the drop", async ({
  page,
}) => {
  await signIn(page);
  await openBoard(page);
  await addDeal(page, "New", "Board Link Test");
  const heard = page.locator("[aria-live=assertive]");
  await card(page, "Board Link Test").focus();
  await page.keyboard.press("Tab");
  await expect(card(page, "Board Link Test").getByRole("link")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(heard).toHaveText(/^Picked up/);
  await page.keyboard.press("ArrowRight");
  await expect(heard).toHaveText(/ in Qualified\.$/);
  await page.keyboard.press("Space");
  await expect(heard).toHaveText(/^Dropped/);
  await expect(card(page, "Board Link Test")).toBeFocused();
});

test("a move sends the date at the drop, not when the page opened", async ({
  page,
}) => {
  await signIn(page);
  await openBoard(page);
  await addDeal(page, "New", "Board Date Test");
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({ status: 409, json: { detail: "Not today." } }),
  );
  await page.clock.setFixedTime(new Date(2031, 4, 6, 12));
  const sent = page.waitForRequest("**/move");
  await pickUp(page, "Board Date Test");
  await dropAtTopOf(page, firstCard(page, "Qualified"));
  expect((await sent).postDataJSON().today).toBe("2031-05-06");
});

test.describe("when a move fails", () => {
  test.use({ expectedErrors: [/status of 40[49]/] });

  test("its card goes back and a message says why, without moving the board", async ({
    page,
  }) => {
    await signIn(page);
    await openBoard(page);
    await addDeal(page, "New", "Board Fail Test");
    const detail = "Someone else was changing the same records. Try again.";
    await page.route("**/api/deals/*/move", (route) =>
      route.fulfill({ status: 409, json: { detail } }),
    );
    const top = (await column(page, "New").boundingBox())!.y;
    await pickUp(page, "Board Fail Test");
    await dropAtTopOf(page, firstCard(page, "Qualified"));
    await expect(page.getByRole("alert")).toHaveText(
      `Board Fail Test wasn't moved. ${detail}`,
    );
    await expect(cardNames(page, "New").first()).toHaveText("Board Fail Test");
    expect((await column(page, "New").boundingBox())!.y).toBe(top);

    await page.unroute("**/api/deals/*/move");
    await pickUp(page, "Board Fail Test");
    await dropAtTopOf(page, firstCard(page, "Qualified"));
    await expect(page.getByRole("alert")).toBeHidden();
    await expect(cardNames(page, "Qualified").first()).toHaveText(
      "Board Fail Test",
    );
  });

  /** Moves a new card to Qualified by keyboard. The function it gives back refuses the move. */
  async function moveThatWaits(page: Page, name: string) {
    await signIn(page);
    await openBoard(page);
    await addDeal(page, "New", name);
    let refuse = () => {};
    const refused = new Promise<void>((resolve) => (refuse = resolve));
    await page.route("**/api/deals/*/move", async (route) => {
      await refused;
      await route.fulfill({ status: 409, json: { detail: "Try again." } });
    });
    const heard = page.locator("[aria-live=assertive]");
    await card(page, name).focus();
    await page.keyboard.press("Space");
    await expect(heard).toHaveText(/^Picked up/);
    await page.keyboard.press("ArrowRight");
    await expect(heard).toHaveText(/ in Qualified\.$/);
    await page.keyboard.press("Space");
    await expect(
      column(page, "Qualified").getByRole("group", { name }),
    ).toBeFocused();
    // The library gives focus once more in the next frame.
    await page.evaluate(
      () =>
        new Promise((drawn) =>
          requestAnimationFrame(() => requestAnimationFrame(drawn)),
        ),
    );
    return refuse;
  }

  test("the keyboard goes back with the card", async ({ page }) => {
    const refuse = await moveThatWaits(page, "Board Back Test");
    refuse();
    await expect(page.getByRole("alert")).toHaveText(
      "Board Back Test wasn't moved. Try again.",
    );
    await expect(
      column(page, "New").getByRole("group", { name: "Board Back Test" }),
    ).toBeFocused();
  });

  test("the message is in sight down a long column, and hides nothing for good", async ({
    page,
  }) => {
    await signIn(page);
    await openBoard(page);
    await page.route("**/api/deals/*/move", (route) =>
      route.fulfill({ status: 409, json: { detail: "Try again." } }),
    );
    const heard = page.locator("[aria-live=assertive]");
    const cards = column(page, "Won").getByRole("group");
    const moved = cards.nth(-3);
    await moved.focus();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(400);
    await page.keyboard.press("Space");
    await expect(heard).toHaveText(/^Picked up/);
    await page.keyboard.press("ArrowUp");
    await expect(heard).toHaveText(/ is at place/);
    await page.keyboard.press("Space");
    const message = page.getByRole("alert");
    await expect(message).toBeInViewport({ ratio: 1 });

    const overlap = async (part: Locator) => {
      const [box, over] = [
        (await part.boundingBox())!,
        (await message.boundingBox())!,
      ];
      return box.y + box.height - over.y;
    };
    // Each card in turn, down to the last one.
    for (const place of [-6, -5, -4, -3, -2, -1]) {
      await cards.nth(place).focus();
      await expect.poll(() => overlap(cards.nth(place))).toBeLessThan(0);
    }
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect.poll(() => overlap(page.locator(".board"))).toBeLessThan(0);
  });

  test("the message makes room for the card in focus", async ({ page }) => {
    const refuse = await moveThatWaits(page, "Board Cover Test");
    const focused = column(page, "Won").getByRole("group").nth(4);
    await focused.focus();
    // To the bottom edge of the window, where the message will be.
    await focused.evaluate((card) =>
      scrollBy(0, card.getBoundingClientRect().bottom - innerHeight + 5),
    );
    refuse();
    const message = page.getByRole("alert");
    await expect(message).toBeVisible();
    await expect
      .poll(async () => {
        const box = (await focused.boundingBox())!;
        return box.y + box.height - (await message.boundingBox())!.y;
      })
      .toBeLessThan(0);
  });

  test("the title stays whole beside a message in a narrow window", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.route("**/api/deals", (route) =>
      route.fulfill({
        status: 409,
        json: { detail: "Try again. ".repeat(30) },
      }),
    );
    await signIn(page);
    await page.getByRole("link", { name: "Pipeline" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    const title = page.getByRole("heading", { name: "Pipeline" });
    expect((await title.boundingBox())!.height).toBeLessThan(40);
  });

  test("the keyboard goes back with the card after a drag that held it up", async ({
    page,
  }) => {
    const refuse = await moveThatWaits(page, "Board Later Test");
    const dragged = await firstCard(page, "Lost").getAttribute("aria-label");
    await pickUp(page, dragged!);
    refuse();
    await expect(page.getByRole("alert")).toHaveText(
      "Board Later Test wasn't moved. Try again.",
    );
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(
      column(page, "New").getByRole("group", { name: "Board Later Test" }),
    ).toBeFocused();
  });

  test("the keyboard doesn't go back to the card during the next drag", async ({
    page,
  }) => {
    const refuse = await moveThatWaits(page, "Board Mid Drag Test");
    const moved = card(page, "Board Mid Drag Test");
    await page.getByRole("heading", { name: "Pipeline" }).click();
    await expect(moved).not.toBeFocused();
    const dragged = await firstCard(page, "Lost").getAttribute("aria-label");
    await pickUp(page, dragged!);
    await expect(moved).not.toBeFocused();
    refuse();
    await expect(page.getByRole("alert")).toHaveText(
      "Board Mid Drag Test wasn't moved. Try again.",
    );
    await expect(moved).not.toBeFocused();
    await page.keyboard.press("Escape");
    await page.mouse.up();
  });

  test("the keyboard stays where the person has gone since", async ({
    page,
  }) => {
    const refuse = await moveThatWaits(page, "Board Gone On Test");
    const add = column(page, "Lost").getByRole("button", { name: "Add deal" });
    await add.focus();
    refuse();
    await expect(page.getByRole("alert")).toHaveText(
      "Board Gone On Test wasn't moved. Try again.",
    );
    await expect(add).toBeFocused();
  });

  test("the message waits for the person to come back, but not for the next one", async ({
    page,
  }) => {
    const refuse = await moveThatWaits(page, "Board Away Test");
    await page.getByRole("link", { name: "Contacts" }).click();
    await expect(page.getByLabel("Search contacts")).toBeVisible();
    const answered = page.waitForResponse("**/move");
    refuse();
    await answered;
    // The board loads again. That it does is all there is to say until it has.
    let send = () => {};
    const maySend = new Promise<void>((resolve) => (send = resolve));
    await page.route("**/api/deals", async (route) => {
      await maySend;
      await route.continue();
    });
    await page.getByRole("link", { name: "Pipeline" }).click();
    await expect(page.getByText("Loading…")).toBeVisible();
    await expect(page.getByRole("alert")).toBeHidden();
    send();
    await expect(page.getByRole("alert")).toHaveText(
      "Board Away Test wasn't moved. Try again.",
    );

    await openUserMenu(page);
    await signOut(page);
    // In the same page, as a new one would have forgotten it anyway.
    await fillSignIn(page, sam.email, sam.password);
    await expect(card(page, "Board Away Test")).toBeVisible();
    await expect(page.getByRole("alert")).toBeHidden();
  });

  test("a board that can't load after a refused move gives its own reason", async ({
    page,
  }) => {
    const refuse = await moveThatWaits(page, "Board Reload Test");
    await page.getByRole("link", { name: "Contacts" }).click();
    await expect(page.getByLabel("Search contacts")).toBeVisible();
    const answered = page.waitForResponse("**/move");
    refuse();
    await answered;
    await page.route("**/api/deals", (route) =>
      route.fulfill({ status: 409, json: { detail: "No deals today." } }),
    );
    await page.getByRole("link", { name: "Pipeline" }).click();
    await expect(page.getByRole("alert")).toHaveText("No deals today.");
  });

  test("a refused move doesn't scroll to a control the message is clear of", async ({
    page,
  }) => {
    await signIn(page);
    await openBoard(page);
    await page.route("**/api/deals/*/move", (route) =>
      route.fulfill({ status: 409, json: { detail: "Try again." } }),
    );
    const add = column(page, "New").getByRole("button", { name: "Add deal" });
    await add.focus();
    const cards = column(page, "Won").getByRole("group");
    const dragged = (await cards.nth(7).getAttribute("aria-label"))!;
    await card(page, dragged).evaluate((element) =>
      element.scrollIntoView({ block: "center" }),
    );
    const place = await page.evaluate(() => scrollY);
    expect(place).toBeGreaterThan(400);
    await pickUp(page, dragged);
    // Sideways, as the page scrolls by itself during a drag near the window's edge.
    const box = (await card(page, dragged).boundingBox())!;
    const lost = (await column(page, "Lost").boundingBox())!;
    const middle = box.y + box.height / 2;
    await page.mouse.move(lost.x + 100, middle, { steps: 12 });
    await page.mouse.up();
    await expect(page.getByRole("alert")).toHaveText(
      `${dragged} wasn't moved. Try again.`,
    );
    await expect(add).toBeFocused();
    // Long enough for a scroll to have happened.
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => scrollY)).toBe(place);
  });

  test("the card of a deal that a teammate deleted goes away", async ({
    page,
    context,
  }) => {
    await signIn(page);
    await openBoard(page);
    await addDeal(page, "New", "Board Gone Test");
    const link = card(page, "Board Gone Test").getByRole("link");
    const teammate = await context.newPage();
    await teammate.goto((await link.getAttribute("href"))!);
    await teammate.getByRole("button", { name: "Delete" }).click();
    const dialog = teammate.getByRole("dialog");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(teammate).toHaveURL(/\/deals$/);

    await pickUp(page, "Board Gone Test");
    await dropAtTopOf(page, firstCard(page, "Qualified"));
    await expect(page.getByRole("alert")).toHaveText(
      "Board Gone Test wasn't moved. This deal no longer exists.",
    );
    await expect(card(page, "Board Gone Test")).toBeHidden();
  });
});

test("a reload that takes a card away waits for the end of a drag", async ({
  page,
}) => {
  await signIn(page);
  await openBoard(page);
  await addDeal(page, "New", "Board Held Other");
  await addDeal(page, "New", "Board Held Test");
  const release = await holdMoves(page);
  await pickUp(page, "Board Held Test");
  await dropAtTopOf(page, firstCard(page, "Qualified"));

  await expect(cardNames(page, "Qualified").first()).toHaveText(
    "Board Held Test",
  );

  // The next load is without a card, as if a teammate had just deleted it.
  await page.route("**/api/deals", async (route) => {
    const response = await route.fetch();
    const deals: { name: string }[] = await response.json();
    await route.fulfill({
      response,
      json: deals.filter(({ name }) => name !== "Board Held Other"),
    });
  });
  await pickUp(page, "Board Held Test");
  const reloaded = page.waitForResponse("**/api/deals");
  release();
  await (await reloaded).finished();
  // Long enough for the list to have been drawn.
  await page.waitForTimeout(200);
  await expect(card(page, "Board Held Other")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(card(page, "Board Held Other")).toBeHidden();
  await expect(card(page, "Board Held Test")).toBeVisible();
});

test("the longest text and amounts wrap, and all six columns fit a 1280 pixel window", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const long = (start: string) => `${start} ${"a".repeat(180)}`;
  await page.route("**/api/deals", async (route) => {
    const response = await route.fetch();
    const [deal] = await response.json();
    const stages = ["new", "qualified", "proposal", "negotiation", "won"];
    const wide = stages.map((stage, id) => ({
      ...deal,
      id: id + 1,
      name: long(`Wide ${stage}`),
      organization: { id: 1, name: long("Wide organization") },
      stage,
      value: 1_000_000_000,
      probability: 100,
      close_date: "2025-09-28",
    }));
    await route.fulfill({ response, json: wide });
  });
  await signIn(page);
  await openBoard(page);
  await expect(card(page, long("Wide won"))).toBeVisible();
  for (const part of await page.locator(".stage-head, .card").all())
    expect(
      await part.evaluate((box) => box.scrollWidth - box.clientWidth),
    ).toBe(0);
  // The value and the chance stay on one line.
  for (const line of await page.locator(".card-money").all())
    expect((await line.boundingBox())!.height).toBeLessThan(25);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(1280);
});

test("the headings stay in sight down a long column", async ({ page }) => {
  await signIn(page);
  await openBoard(page);
  await cardNames(page, "Won").last().scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(400);
  for (const stage of ["New", "Won"])
    await expect(
      page.getByRole("heading", { name: stage, exact: true }),
    ).toBeInViewport();
});

test("the focus ring of Add deal shows whole, also when the page is scrolled", async ({
  page,
}) => {
  await signIn(page);
  await openBoard(page);
  const add = column(page, "Won").getByRole("button", { name: "Add deal" });
  const heading = column(page, "Won").locator(".stage-top");
  for (const scrolled of [0, 600]) {
    await page.evaluate((y) => scrollTo(0, y), scrolled);
    await page.keyboard.press("Tab");
    await add.focus();
    await expect(add).toHaveCSS("outline-width", "2px");
    const covered = (await heading.boundingBox())!;
    // The ring is 2 pixels wide, 2 pixels away.
    const ringTop = (await add.boundingBox())!.y - 4;
    expect(ringTop).toBeGreaterThanOrEqual(covered.y + covered.height);
    await add.blur();
  }
});

test.describe("with no connection", () => {
  test.use({ expectedErrors: [/ERR_FAILED/] });

  test("a page that can't be loaded says so, and the rest of the app stays", async ({
    page,
  }) => {
    await signIn(page);
    await page.route("**/assets/PipelinePage-*", (route) => route.abort());
    await page.getByRole("link", { name: "Pipeline" }).click();
    await expect(page.getByRole("alert")).toHaveText(
      "This page can't be loaded. Check your connection, then refresh.",
    );
    await page.getByRole("link", { name: "Contacts" }).click();
    await expect(page.getByLabel("Search contacts")).toBeVisible();
  });
});
