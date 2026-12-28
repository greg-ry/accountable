import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Activity, Dashboard } from "../api/types";
import { call, note } from "../testing/activities";
import { noSales, sales } from "../testing/dashboard";
import { fleet } from "../testing/deals";
import { comeBack, renderPage } from "../testing/renderPage";
// The app loads it lazily. Loaded here first, so that no test waits for it.
import "./DashboardPage";

const DASHBOARD = "GET /api/dashboard?today=2026-03-10";
const DONE = "PUT /api/activities/1/done";

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date(2026, 2, 10, 12),
    shouldAdvanceTime: true,
  });
});
afterEach(() => vi.useRealTimers());

async function show(data: unknown, answers: Record<string, unknown> = {}) {
  const page = renderPage("/", { [DASHBOARD]: data, ...answers });
  await part("Follow-ups");
  return page;
}

const part = (name: string) => screen.findByRole("region", { name });
const inPart = (name: string) =>
  within(screen.getByRole("region", { name, hidden: false }));
const followUps = () => inPart("Follow-ups");
const boxes = () => followUps().getAllByRole<HTMLInputElement>("checkbox");
const button = (name: string) => followUps().getByRole("button", { name });

/** The rows of a chart's table, without its headings. */
const figuresOf = (chart: string) =>
  inPart(chart)
    .getAllByRole("row")
    .slice(1)
    .map((row) => [...row.children].map((cell) => cell.textContent));

const toDo = (id: number, changed: Partial<Activity> = {}): Activity => ({
  ...call,
  id,
  description: `Task ${id}`,
  ...changed,
});

const withFollowUps = (follow_ups: Activity[]): Dashboard => ({
  ...sales,
  follow_ups,
});

it("shows the open pipeline and the expected revenue", async () => {
  await show(sales);
  expect((await part("Open pipeline")).textContent).toContain(
    "$584,800in 9 open deals",
  );
  expect((await part("Expected revenue")).textContent).toContain("$280,030");
});

it("counts a single open deal in the singular", async () => {
  await show({ ...sales, open: { deals: 1, value: 5, expected: 1 } });
  expect(screen.getByText("in 1 open deal")).toBeTruthy();
});

it("shows each stage's value and its share of New", async () => {
  await show(sales);
  const stages = inPart("Value reaching each stage").getAllByRole("listitem");
  expect(stages.map((stage) => stage.textContent)).toEqual([
    "New$918,000All deals",
    "Qualified$742,00081% of\u00a0New",
    "Proposal$561,00061% of\u00a0New",
    "Negotiation$338,00037% of\u00a0New",
    "Won$1,000under 1% of\u00a0New",
  ]);
});

it("shows a share of nothing as 0%, when every deal is worth $0", async () => {
  const funnel = sales.funnel.map((stage) => ({ ...stage, value: 0 }));
  await show({ ...sales, funnel });
  const stages = inPart("Value reaching each stage").getAllByRole("listitem");
  expect(stages[1].textContent).toBe("Qualified$00% of\u00a0New");
  expect(stages[4].outerHTML).not.toContain("NaN");
});

it("gives each chart's figures as a table, oldest month first", async () => {
  await show(sales);
  const revenue = figuresOf("Revenue won by month");
  expect(revenue).toHaveLength(12);
  expect(revenue[0]).toEqual(["Apr 2025", "$0"]);
  expect(revenue.slice(-2)).toEqual([
    ["Feb 2026", "$72,000"],
    ["Mar 2026", "$45,900"],
  ]);
  const deals = figuresOf("Deals won by month");
  expect(deals).toHaveLength(12);
  expect(deals.slice(-2)).toEqual([
    ["Feb 2026", "2"],
    ["Mar 2026", "1"],
  ]);
});

it("marks this month in both charts, with its figure", async () => {
  await show(sales);
  const markedIn = (name: string) =>
    [
      ...screen
        .getByRole("region", { name })
        .querySelectorAll(".chart .this-month"),
    ].map((mark) => mark.textContent);
  expect(markedIn("Revenue won by month").sort()).toEqual(["$45,900", "Mar"]);
  expect(markedIn("Deals won by month").sort()).toEqual(["1", "Mar"]);
});

it.each([
  [0, ["$0", "$1", "$2", "$3"]],
  [1, ["$0", "$1", "$2", "$3"]],
  [400, ["$0", "$200", "$400", "$600"]],
  [72_000, ["$0", "$25k", "$50k", "$75k"]],
  [128_000, ["$0", "$50k", "$100k", "$150k"]],
  [999_999, ["$0", "$500k", "$1M", "$1.5M"]],
  [1_000_000_000, ["$0", "$500M", "$1B", "$1.5B"]],
])("has round amounts beside a highest month of %d", async (highest, shown) => {
  const months = sales.months.map((month, place) => ({
    ...month,
    revenue_won: place === 5 ? highest : 0,
  }));
  await show({ ...sales, months });
  const texts = screen
    .getByRole("region", { name: "Revenue won by month" })
    .querySelectorAll(".chart text:not(.this-month *)");
  const amounts = [...texts].map((text) => text.textContent);
  expect(amounts.filter((text) => text.startsWith("$"))).toEqual(shown);
});

it("splits follow-ups into overdue and upcoming, with today's in upcoming", async () => {
  await show(
    withFollowUps([
      toDo(1, { follow_up_on: "2026-03-06" }),
      toDo(2, {
        follow_up_on: "2026-03-09",
        deal: null,
        contact: note.contact,
      }),
      toDo(3, { follow_up_on: "2026-03-10" }),
      toDo(4, { follow_up_on: "2026-03-13" }),
    ]),
  );
  const rowsOf = (name: string) =>
    within(followUps().getByRole("list", { name }))
      .getAllByRole("listitem")
      .map((row) => row.textContent);
  expect(rowsOf("Overdue")).toEqual([
    "Task 1Fleet trackingMar 6, 4 days late",
    "Task 2Ana SilvaMar 9, 1 day late",
  ]);
  expect(rowsOf("Upcoming")).toEqual([
    "Task 3Fleet trackingToday",
    "Task 4Fleet trackingMar 13",
  ]);
  const links = followUps().getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/deals/3",
    "/contacts/5",
    "/deals/3",
    "/deals/3",
  ]);
  expect(boxes()[1].getAttribute("aria-label")).toBe("Done: Task 2");
});

it("leaves out a heading with nothing under it", async () => {
  await show(sales);
  expect(followUps().getByRole("heading", { name: "Overdue" })).toBeTruthy();
  expect(followUps().queryByRole("heading", { name: "Upcoming" })).toBeNull();
});

it("shows the first 5 overdue until asked for all, so that the upcoming ones stay near", async () => {
  const late = Array.from({ length: 60 }, (_, i) => toDo(i + 1));
  const soon = [toDo(99, { follow_up_on: "2026-03-13" })];
  await show(withFollowUps([...late, ...soon]));
  expect(boxes()).toHaveLength(6);
  fireEvent.click(button("Show all 60 overdue"));
  expect(boxes()).toHaveLength(61);
  fireEvent.click(button("Show fewer overdue"));
  expect(boxes()).toHaveLength(6);
});

it("has no button to show more with 5 in a list", async () => {
  await show(withFollowUps([1, 2, 3, 4, 5].map((id) => toDo(id))));
  expect(boxes()).toHaveLength(5);
  expect(followUps().queryByRole("button")).toBeNull();
});

it("cuts a very long description", async () => {
  await show(withFollowUps([toDo(1, { description: "word ".repeat(2000) })]));
  expect(followUps().getByRole("listitem").textContent!.length).toBeLessThan(
    400,
  );
  expect(boxes()[0].getAttribute("aria-label")!.length).toBeLessThan(120);
  expect(button("Show more")).toBeTruthy();
});

/** Follow-ups that go once they are marked done, as on the server. */
async function showToDo(ids: number[]) {
  let left = ids.map((id) => toDo(id));
  const finish = (id: number) => () => {
    left = left.filter((activity) => activity.id !== id);
    return toDo(id, { done: true });
  };
  await show(
    () => withFollowUps(left),
    Object.fromEntries(
      ids.map((id) => [`PUT /api/activities/${id}/done`, finish(id)]),
    ),
  );
}

const names = () => boxes().map((box) => box.getAttribute("aria-label"));

async function tick(index: number) {
  const box = boxes()[index];
  box.focus();
  await act(async () => fireEvent.click(box));
  await vi.waitFor(() => expect(box.isConnected).toBe(false));
}

it("removes a follow-up marked done, and moves the keyboard to the next one", async () => {
  await showToDo([1, 2, 3]);
  await tick(1);
  expect(names()).toEqual(["Done: Task 1", "Done: Task 3"]);
  expect(document.activeElement).toBe(boxes()[1]);
});

it("doesn't skip a follow-up when an earlier one leaves at the same time", async () => {
  let left = [1, 2, 3, 4].map((id) => toDo(id));
  await show(() => withFollowUps(left), {
    "PUT /api/activities/2/done": () => {
      // A teammate has finished the first meanwhile.
      left = left.slice(2);
      return toDo(2, { done: true });
    },
  });
  await tick(1);
  expect(names()).toEqual(["Done: Task 3", "Done: Task 4"]);
  expect(document.activeElement).toBe(boxes()[0]);
});

it("keeps the keyboard's place when a teammate finished that follow-up while the person was away", async () => {
  let left = [1, 2, 3].map((id) => toDo(id));
  await show(() => withFollowUps(left));
  boxes()[1].focus();
  left = [left[0], left[2]];
  await comeBack();
  await vi.waitFor(() =>
    expect(names()).toEqual(["Done: Task 1", "Done: Task 3"]),
  );
  expect(document.activeElement).toBe(boxes()[1]);
});

it("moves the keyboard to the one before when the last is marked done", async () => {
  await showToDo([1, 2]);
  await tick(1);
  expect(document.activeElement).toBe(boxes()[0]);
});

it("moves the keyboard to the heading when nothing is left to do", async () => {
  await showToDo([1]);
  await tick(0);
  expect(followUps().getByText("No follow-ups to do.")).toBeTruthy();
  expect(document.activeElement).toBe(
    followUps().getByRole("heading", { name: "Follow-ups" }),
  );
});

it("leaves the keyboard where the person has moved it meanwhile", async () => {
  await showToDo([1, 2]);
  const box = boxes()[0];
  box.focus();
  fireEvent.click(box);
  const elsewhere = screen.getByRole("link", { name: "Deals" });
  elsewhere.focus();
  await vi.waitFor(() => expect(box.isConnected).toBe(false));
  expect(document.activeElement).toBe(elsewhere);
});

it("doesn't bring back the keyboard to a box the person left", async () => {
  await showToDo([1, 2]);
  const [first, second] = boxes();
  second.focus();
  second.blur();
  fireEvent.click(first);
  await vi.waitFor(() => expect(first.isConnected).toBe(false));
  expect(document.activeElement).toBe(document.body);
});

it("shows a tick at once, before it is saved", async () => {
  await show(sales, { [DONE]: () => new Promise(() => {}) });
  fireEvent.click(boxes()[0]);
  expect(boxes()[0].checked).toBe(true);
});

it("puts the box back and says why when it can't be marked done", async () => {
  await show(sales, { [DONE]: new Response("{}", { status: 500 }) });
  boxes()[0].focus();
  fireEvent.click(boxes()[0]);
  expect((await followUps().findByRole("alert")).textContent).toBe(
    "Something went wrong. Try again.",
  );
  expect(boxes()[0].checked).toBe(false);
  expect(document.activeElement).toBe(boxes()[0]);
});

it("lists what happened recently, in the order given, each linked to its record", async () => {
  await show(sales);
  const recent = inPart("Recent activity");
  const entries = recent.getAllByRole("listitem");
  expect(entries.map((entry) => entry.querySelector("p")!.textContent)).toEqual(
    [
      "Moved from Proposal to Negotiation",
      "Call: Agreed the price",
      "Note: Prefers email",
    ],
  );
  const links = recent.getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/deals/3",
    "/deals/3",
    "/contacts/5",
  ]);
  // It stands in Follow-ups.
  expect(recent.queryByRole("checkbox")).toBeNull();
  expect(entries[1].textContent).toMatch(/By Bo Example, for Fleet tracking$/);
});

it("says in words that every part is empty", async () => {
  const errors = vi.spyOn(console, "error");
  await show(noSales);
  const textOf = (name: string) =>
    screen.getByRole("region", { name }).textContent;
  expect(textOf("Open pipeline")).toContain("$0in 0 open deals");
  expect(textOf("Value reaching each stage")).toContain("No deals yet.");
  const noneWon = "No deals won in the last 12 months.";
  expect(textOf("Revenue won by month")).toContain(noneWon);
  expect(textOf("Deals won by month")).toContain(noneWon);
  expect(textOf("Follow-ups")).toContain("No follow-ups to do.");
  expect(textOf("Recent activity")).toContain("Nothing has happened yet.");
  expect(errors).not.toHaveBeenCalled();
});

it("shows the charts when the only deals won were worth $0", async () => {
  const months = noSales.months.map((month) => ({ ...month, deals_won: 1 }));
  await show({ ...noSales, months });
  expect(figuresOf("Revenue won by month")).toHaveLength(12);
});

it("shows the funnel when no deal is open", async () => {
  await show({ ...sales, open: noSales.open });
  expect(screen.queryByText("No deals yet.")).toBeNull();
});

it("says so in place of the figures when the computer's date is wrong", async () => {
  const detail =
    "Your computer's date looks wrong. Correct it, then try again.";
  renderPage("/", { [DASHBOARD]: Response.json({ detail }, { status: 422 }) });
  expect((await screen.findByRole("alert")).textContent).toBe(detail);
  expect(screen.getByRole("heading", { name: "Dashboard" })).toBeTruthy();
  expect(screen.queryByRole("region")).toBeNull();
});

it("keeps what it shows when it can't load again, with the reason above", async () => {
  let isDown = false;
  await show(() => (isDown ? new Response("{}", { status: 403 }) : sales), {
    [DONE]: () => {
      isDown = true;
      return { ...call, done: true };
    },
  });
  fireEvent.click(boxes()[0]);
  await vi.waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe(
      "Something went wrong. Try again.",
    ),
  );
  expect(screen.getByText("$584,800")).toBeTruthy();
  expect(boxes()[0].checked).toBe(true);
});

it("asks with the new date when it loads again after midnight", async () => {
  await show(sales, {
    [DONE]: { ...call, done: true },
    "GET /api/dashboard?today=2026-03-11": noSales,
  });
  vi.setSystemTime(new Date(2026, 2, 11, 0, 5));
  fireEvent.click(boxes()[0]);
  expect(await screen.findByText("No follow-ups to do.")).toBeTruthy();
});

it("never shows old figures after a change on another page", async () => {
  let isChanged = false;
  await show(() => (isChanged ? new Promise(() => {}) : sales), {
    "GET /api/deals/3": fleet,
    "GET /api/deals/3/history": [],
    "GET /api/deals/3/timeline": () => sales.recent.slice(1, 2),
    [DONE]: () => {
      isChanged = true;
      return { ...call, done: true };
    },
  });
  fireEvent.click(followUps().getByRole("link", { name: "Fleet tracking" }));
  const box = await screen.findByRole("checkbox");
  await act(async () => fireEvent.click(box));
  await vi.waitFor(() =>
    expect(box.getAttribute("aria-disabled")).toBe("false"),
  );
  fireEvent.click(screen.getByRole("link", { name: "Dashboard" }));
  expect(await screen.findByText("Loading…")).toBeTruthy();
  expect(screen.queryByText("$584,800")).toBeNull();
});
