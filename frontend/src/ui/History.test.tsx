import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import type { HistoryEntry } from "../api/types";
import { renderPage } from "../testing/renderPage";
import { formatDateTime } from "./format";
import { fieldLabels, formatValue } from "./History";

const entry = (changed: Partial<HistoryEntry>): HistoryEntry => ({
  id: 1,
  at: "2026-03-01T10:00:00Z",
  person: "Ada Example",
  action: "changed",
  note: null,
  changes: [],
  ...changed,
});

async function showHistory(entries: HistoryEntry[]) {
  renderPage("/organizations/7", {
    "GET /api/organizations/7": {
      id: 7,
      name: "Acme",
      website: null,
      industry: null,
      notes: null,
      added_by: "Bo Example",
      added_at: "2026-03-01T10:00:00Z",
      changed_by: "Bo Example",
      changed_at: "2026-03-01T10:00:00Z",
    },
    "GET /api/organizations/7/history": entries,
  });
  const history = await screen.findByRole("region", { name: "History" });
  await within(history).findAllByRole("listitem");
  return history;
}

const linesOf = (item: HTMLElement) =>
  [...item.querySelectorAll("p")].map((line) => line.textContent);

it("says who did what, in the order given, with the time", async () => {
  const history = await showHistory([
    entry({
      id: 3,
      changes: [{ field: "industry", old: null, new: "Tools" }],
    }),
    entry({
      id: 2,
      person: "Sam Rowe",
      action: "activity_added",
      note: "Call: Agreed the price",
    }),
    entry({ id: 1, person: "Sample data", action: "added" }),
  ]);
  const items = within(history).getAllByRole("listitem");
  expect(items.map(linesOf)).toEqual([
    ["Ada Example changed the organization", "Industry from none to Tools"],
    ["Sam Rowe added an activity", "Call: Agreed the price"],
    ["Sample data added the organization"],
  ]);
  expect(items[0].querySelector("time")?.textContent).toBe(
    formatDateTime("2026-03-01T10:00:00Z", new Date()),
  );
});

it("puts long values, and ones with line breaks, on lines of their own", async () => {
  const long = "Regional carrier with sixty trucks and two depots";
  const history = await showHistory([
    entry({
      changes: [
        { field: "industry", old: "Retail", new: "Energy" },
        { field: "notes", old: "Met in May\nLikes blue", new: "Short" },
        { field: "name", old: "Acme", new: long },
      ],
    }),
  ]);
  expect(linesOf(within(history).getByRole("listitem"))).toEqual([
    "Ada Example changed the organization",
    "Industry from Retail to Energy",
    "Notes",
    "From: Met in May\nLikes blue",
    "To: Short",
    "Name",
    "From: Acme",
    `To: ${long}`,
  ]);
});

it("writes today without a capital inside a change, and with one on its own", async () => {
  const before = new Date(2020, 2, 1, 12).toISOString();
  const now = new Date().toISOString();
  const history = await showHistory([
    entry({
      at: now,
      changes: [{ field: "happened_at", old: before, new: now }],
    }),
  ]);
  const item = within(history).getByRole("listitem");
  expect(linesOf(item)[1]).toMatch(
    /^When it happened from Mar 1, .* to today, /,
  );
  expect(item.querySelector("time")!.textContent).toMatch(/^Today, /);
});

it("cuts a long old and new value, each with its own Show more", async () => {
  const [old, next] = ["a".repeat(301), "b".repeat(301)];
  const history = await showHistory([
    entry({ changes: [{ field: "notes", old, new: next }] }),
  ]);
  const lines = () => linesOf(within(history).getByRole("listitem")).slice(2);
  const cut = [`From: ${"a".repeat(300)}…`, `To: ${"b".repeat(300)}…`];
  expect(lines()).toEqual(cut);
  const [, more] = within(history).getAllByRole("button", {
    name: "Show more",
  });
  fireEvent.click(more);
  expect(lines()).toEqual([cut[0], `To: ${next}`]);
  fireEvent.click(within(history).getByRole("button", { name: "Show less" }));
  expect(lines()).toEqual(cut);
});

it("can only be read", async () => {
  const history = await showHistory([entry({ action: "added" })]);
  expect(within(history).queryByRole("button")).toBeNull();
});

it.each([
  ["value", 12500, "$12,500"],
  ["value", 0, "$0"],
  ["probability", 75, "75%"],
  ["close_date", "2026-02-26", "Feb 26, 2026"],
  ["follow_up_on", "2026-03-06", "Mar 6, 2026"],
  [
    "happened_at",
    "2026-03-03T15:10:00+00:00",
    formatDateTime("2026-03-03T15:10:00+00:00", new Date()),
  ],
  ["stage", "negotiation", "Negotiation"],
  ["status", "lead", "Lead"],
  ["type", "call", "Call"],
  ["done", true, "yes"],
  ["done", false, "no"],
  ["website", null, "none"],
  ["notes", "", "none"],
  ["organization", "Acme", "Acme"],
])("shows a %s of %s as %s", (field, value, shown) => {
  expect(formatValue(field, value)).toBe(shown);
});

it("has words for every field a history can name", () => {
  expect(fieldLabels).toEqual({
    name: "Name",
    website: "Website",
    industry: "Industry",
    notes: "Notes",
    email: "Email",
    phone: "Phone",
    job_title: "Job title",
    organization: "Organization",
    contact: "Contact",
    status: "Status",
    stage: "Stage",
    value: "Value",
    probability: "Chance of closing",
    close_date: "Close date",
    type: "Type",
    description: "Description",
    happened_at: "When it happened",
    follow_up_on: "Follow-up date",
    done: "Follow-up done",
  });
});
