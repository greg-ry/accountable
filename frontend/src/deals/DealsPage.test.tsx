import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Stage } from "../api/types";
import { fleet, training } from "../testing/deals";
import { renderPage } from "../testing/renderPage";

const LIST = "GET /api/deals";

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date(2026, 2, 1, 12),
    shouldAdvanceTime: true,
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const search = (value: string) =>
  fireEvent.change(screen.getByLabelText("Search deals"), {
    target: { value },
  });
const names = () =>
  screen
    .queryAllByRole("table")
    .flatMap((table) => within(table).getAllByRole("link"))
    .map((link) => link.textContent);

async function showDeals(answers: Record<string, unknown> = {}) {
  renderPage("/deals", { [LIST]: [fleet, training], ...answers });
  await screen.findByText("Fleet tracking");
}

it("shows name, organization, stage, value, chance, close date and who added it", async () => {
  await showDeals();
  const headings = screen.getAllByRole("columnheader");
  expect(headings.map((heading) => heading.textContent)).toEqual([
    "Name ↑",
    "Organization",
    "Stage",
    "Value",
    "Chance",
    "Close date",
    "Added by",
  ]);
  const cells = within(screen.getAllByRole("row")[1]).getAllByRole("cell");
  expect(cells.slice(0, 7).map((cell) => cell.textContent)).toEqual([
    "Fleet tracking",
    "Acme",
    "Proposal",
    "$124,000",
    "50%",
    "Mar 24, 2026",
    "Bo Example",
  ]);
  const name = screen.getByRole("link", { name: "Fleet tracking" });
  expect(name.getAttribute("href")).toBe("/deals/3");
});

it("says when there are none", async () => {
  renderPage("/deals", { [LIST]: [] });
  expect(
    await screen.findByText("No deals yet. Add the first one."),
  ).toBeTruthy();
});

it("says in words that an open deal is late, and never a won one", async () => {
  await showDeals({
    [LIST]: [{ ...fleet, close_date: "2026-02-26" }, training],
  });
  const late = screen.getByText("Feb 26, 2026, late");
  expect(late.classList).toContain("late");
  expect(screen.getByText("Feb 10, 2026")).toBeTruthy();
  search("late");
  expect(names()).toEqual(["Fleet tracking"]);
});

// 03:05 on March 1 in UTC is still February 28 in Los Angeles.
it.each([
  ["America/Los_Angeles", "Feb 28, 2026"],
  ["Pacific/Kiritimati", "Feb 28, 2026, late"],
])("goes by the person's own date in %s", async (zone, shown) => {
  vi.stubEnv("TZ", zone);
  vi.setSystemTime(new Date("2026-03-01T03:05:00Z"));
  await showDeals({ [LIST]: [{ ...fleet, close_date: "2026-02-28" }] });
  expect(screen.getByText(/^Feb 28/).textContent).toBe(shown);
});

it("sorts by stage in board order, and finds a stage by its name", async () => {
  const at = (stage: Stage, id: number) => ({
    ...fleet,
    id,
    name: `At ${stage}`,
    stage,
  });
  await showDeals({
    [LIST]: [
      fleet,
      at("lost", 11),
      at("won", 12),
      at("negotiation", 13),
      at("qualified", 14),
      at("new", 15),
    ],
  });
  click("Stage");
  const inOrder = [
    "At new",
    "At qualified",
    "Fleet tracking",
    "At negotiation",
    "At won",
    "At lost",
  ];
  expect(names()).toEqual(inOrder);
  click("Stage");
  expect(names()).toEqual(inOrder.reverse());
  search("propos");
  expect(names()).toEqual(["Fleet tracking"]);
});

it("opens the form to add a deal, and to edit the one in a row", async () => {
  await showDeals({ "GET /api/organizations": [], "GET /api/contacts": [] });
  click("Add deal");
  expect(screen.getByRole("dialog", { name: "Add deal" })).toBeTruthy();
  click("Cancel");
  click("Edit Fleet tracking");
  expect(
    screen.getByRole("dialog", { name: "Edit Fleet tracking" }),
  ).toBeTruthy();
});

it.each([
  [2, "Its 2 activities will be deleted."],
  [1, "Its 1 activity will be deleted."],
  [0, "Nothing else is linked to it."],
])("says what a delete does with %i activities", async (activities, text) => {
  await showDeals({ "GET /api/deals/3/links": { activities } });
  click("Delete Fleet tracking");
  expect(await screen.findByText(text)).toBeTruthy();
});

it("deletes a deal, then takes its row away", async () => {
  const answers: Record<string, unknown> = {
    "GET /api/deals/3/links": { activities: 0 },
    [LIST]: [fleet, training],
    "DELETE /api/deals/3": () => {
      answers[LIST] = [training];
    },
  };
  renderPage("/deals", answers);
  await screen.findByText("Fleet tracking");
  click("Delete Fleet tracking");
  await screen.findByText("Nothing else is linked to it.");
  await act(async () => click("Delete"));
  await vi.waitFor(() => expect(names()).toEqual(["Safety training"]));
});
