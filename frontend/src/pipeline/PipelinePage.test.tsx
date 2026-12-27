import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Deal } from "../api/types";
import { fleet, training } from "../testing/deals";
import { renderPage } from "../testing/renderPage";

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date(2026, 2, 1, 12),
    shouldAdvanceTime: true,
  });
});
afterEach(() => {
  vi.useRealTimers();
});

const column = (name: string) => screen.getByRole("region", { name });
const card = (name: string) => screen.getByRole("group", { name });

async function showBoard(deals: Deal[]) {
  renderPage("/pipeline", {
    "GET /api/deals": deals,
    "GET /api/organizations": [],
    "GET /api/contacts": [],
  });
  await screen.findByRole("region", { name: "New" });
}

const figure = (label: string) =>
  screen.getByText(label).nextElementSibling!.textContent;

it("counts only open deals at the top, and every deal in its own column", async () => {
  await showBoard([
    fleet,
    { ...fleet, id: 5, stage: "new", value: 1000, probability: 10 },
    training,
    { ...training, id: 6, stage: "lost", value: 500, probability: 0 },
  ]);
  expect(figure("Open deals")).toBe("2");
  expect(figure("Value")).toBe("$125,000");
  expect(figure("Expected revenue")).toBe("$62,100");
  const headings = {
    New: "New1$1,000$100 expected",
    Qualified: "Qualified0$0$0 expected",
    Proposal: "Proposal1$124,000$62,000 expected",
    Won: "Won1$27,500$27,500 expected",
    Lost: "Lost1$500$0 expected",
  };
  for (const [name, text] of Object.entries(headings))
    expect(column(name).firstElementChild!.textContent).toBe(text);
});

it("shows a deal's name, organization, value, chance and close date", async () => {
  await showBoard([fleet, training]);
  expect(card("Fleet tracking").textContent).toBe(
    "Fleet trackingAcme$124,00050%Closes Mar 24",
  );
  const link = within(card("Fleet tracking")).getByRole("link");
  expect(link.getAttribute("href")).toBe("/deals/3");
  // This one has no organization.
  expect(card("Safety training").textContent).toBe(
    "Safety training$27,500100%Closed Feb 10",
  );
});

it("says that an open deal is late, with the year if it isn't this one", async () => {
  await showBoard([
    { ...fleet, close_date: "2026-02-28" },
    { ...fleet, id: 5, name: "Old deal", close_date: "2025-12-03" },
  ]);
  const late = within(card("Fleet tracking")).getByText("Late, was due Feb 28");
  expect(late.className).toBe("late");
  expect(card("Old deal").textContent).toContain("Late, was due Dec 3, 2025");
});

it("adds a deal at the stage of its column", async () => {
  await showBoard([]);
  for (const name of ["Proposal", "Won"]) {
    const add = within(column(name)).getByRole("button", { name: "Add deal" });
    fireEvent.click(add);
    const stage = screen.getByLabelText<HTMLSelectElement>("Stage");
    expect(stage.selectedOptions[0].textContent).toBe(name);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  }
});

it("says why when the deals can't be loaded", async () => {
  renderPage("/pipeline", {
    "GET /api/deals": new Response("", { status: 403 }),
  });
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("Something went wrong. Try again.");
  expect(screen.queryByRole("region")).toBeNull();
});
