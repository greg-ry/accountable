import { act, fireEvent, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Activity, TimelineItem } from "../api/types";
import { call, itemOf, move, note } from "../testing/activities";
import { ana } from "../testing/contacts";
import { fleet } from "../testing/deals";
import { comeBack, renderPage, renderPiece } from "../testing/renderPage";
import { TimelineEntry } from "./TimelineEntry";

const TIMELINE = "GET /api/deals/3/timeline";
const HISTORY = "GET /api/deals/3/history";

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date(2026, 2, 10, 12),
    shouldAdvanceTime: true,
  });
});
afterEach(() => vi.useRealTimers());

const timeline = () => within(screen.getByRole("region", { name: "Timeline" }));
const entries = () => timeline().getAllByRole("listitem");
const button = (name: string | RegExp) => screen.getByRole("button", { name });

async function showDeal(items: unknown, answers: Record<string, unknown> = {}) {
  renderPage("/deals/3", {
    "GET /api/deals/3": fleet,
    [HISTORY]: [],
    [TIMELINE]: items,
    ...answers,
  });
  await screen.findByRole("region", { name: "Timeline" });
}

async function showContact(items: TimelineItem[]) {
  renderPage("/contacts/5", {
    "GET /api/contacts/5": ana,
    "GET /api/contacts/5/history": [],
    "GET /api/contacts/5/timeline": items,
    "GET /api/deals": [],
  });
  await screen.findByRole("region", { name: "Timeline" });
  await timeline().findAllByRole("listitem");
}

it("shows a change of stage with who moved it, and nothing to change it with", async () => {
  await showDeal([move]);
  const entry = await timeline().findByRole("listitem");
  expect(
    within(entry).getByText("Moved from Proposal to Negotiation"),
  ).toBeTruthy();
  expect(within(entry).getByText("By Ada Example")).toBeTruthy();
  expect(entry.querySelector("time")!.dateTime).toBe(move.at);
  expect(within(entry).queryByRole("button")).toBeNull();
  expect(within(entry).queryByRole("link")).toBeNull();
});

it("shows an activity with its type, description, time, who added it and its follow-up", async () => {
  await showDeal([itemOf(call)]);
  const entry = await timeline().findByRole("listitem");
  expect(within(entry).getByText("Call: Agreed the price")).toBeTruthy();
  expect(entry.textContent).toContain("By Bo Example");
  expect(entry.querySelector("time")!.dateTime).toBe(call.happened_at);
  expect(entry.querySelector("time")!.textContent).toMatch(/^Mar [34], /);
  expect(
    within(entry).getByLabelText("Follow up Mar 6, 4 days late"),
  ).toBeTruthy();
  expect(within(entry).queryByRole("link")).toBeNull();
});

it("keeps the order given, and shows an activity and a move with the same id", async () => {
  const errors = vi.spyOn(console, "error");
  await showDeal([move, itemOf(call), itemOf(note)]);
  await timeline().findAllByRole("listitem");
  expect(
    entries().map((entry) => entry.querySelector("p")!.textContent),
  ).toEqual([
    "Moved from Proposal to Negotiation",
    "Call: Agreed the price",
    "Note: Prefers email",
  ]);
  expect(errors).not.toHaveBeenCalled();
});

it("links what came from a deal to that deal on a contact's page, and nothing else", async () => {
  await showContact([move, itemOf(call), itemOf(note)]);
  const links = entries().map((entry) => within(entry).queryByRole("link"));
  expect(links.map((link) => link?.textContent)).toEqual([
    "Fleet tracking",
    "Fleet tracking",
    undefined,
  ]);
  expect(links[1]!.getAttribute("href")).toBe("/deals/3");
});

it("links to a contact or a deal wherever it is asked to", () => {
  renderPiece(
    <MemoryRouter>
      <ol>
        <TimelineEntry item={itemOf(note)} showRecord />
        <TimelineEntry item={itemOf(call)} showRecord />
      </ol>
    </MemoryRouter>,
    {},
  );
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual(["/contacts/5", "/deals/3"]);
  expect(screen.queryByRole("button")).toBeNull();
});

it("cuts a long description, and shows all of it when asked", async () => {
  const long = `${"word ".repeat(80)}end`;
  await showDeal([itemOf({ ...call, description: long })]);
  const text = () => entries()[0].querySelector("p")!.textContent!;
  await timeline().findByRole("button", { name: "Show more" });
  expect(text()).toMatch(/^Call: (word )+word…$/);
  expect(text().length).toBeLessThan(320);
  fireEvent.click(button("Show more"));
  expect(text()).toBe(`Call: ${long}`);
  const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
  fireEvent.click(button("Show less"));
  expect(text()).toMatch(/word…$/);
  expect(scrolled).toHaveBeenCalledExactlyOnceWith({ block: "nearest" });
  expect(scrolled.mock.contexts[0]).toBe(entries()[0].querySelector("p"));
});

it("names today without a capital in the hidden names of Edit and Delete", async () => {
  const now = new Date().toISOString();
  await showDeal([itemOf({ ...call, happened_at: now })]);
  await timeline().findByRole("button", { name: /^Edit call, today, / });
  expect(button(/^Delete call, today, /)).toBeTruthy();
});

it.each([
  ["one very long word", "a".repeat(301), "a".repeat(300)],
  [
    "a very long word after a short one",
    `See ${"a".repeat(400)}`,
    `See ${"a".repeat(296)}`,
  ],
  [
    "at a word from 150 characters on",
    `${"a".repeat(150)} ${"b".repeat(400)}`,
    "a".repeat(150),
  ],
  [
    "inside a word that starts before that",
    `${"a".repeat(149)} ${"b".repeat(400)}`,
    `${"a".repeat(149)} ${"b".repeat(150)}`,
  ],
  ["many lines", "1\n2\n3\n4\n5\n6", "1\n2\n3\n4\n5"],
])("cuts %s", async (_case, description, start) => {
  await showDeal([itemOf({ ...call, description })]);
  expect(await timeline().findByText(/^Call/)).toHaveProperty(
    "textContent",
    `Call: ${start}…`,
  );
});

it.each([
  ["300 characters", "a".repeat(300)],
  ["five lines", "1\n2\n3\n4\n5"],
])("shows all of %s", async (_case, description) => {
  await showDeal([itemOf({ ...call, description })]);
  expect(await timeline().findByText(/^Call/)).toHaveProperty(
    "textContent",
    `Call: ${description}`,
  );
  expect(timeline().queryByRole("button", { name: "Show more" })).toBeNull();
});

it("says when nothing is logged, and not before it has loaded", async () => {
  let load!: (items: TimelineItem[]) => void;
  const items = new Promise((resolve) => (load = resolve));
  await showDeal(() => items);
  expect(timeline().getByRole("status").textContent).toBe("Loading…");
  expect(timeline().queryByText("Nothing logged yet.")).toBeNull();
  await act(async () => load([]));
  expect(await timeline().findByText("Nothing logged yet.")).toBeTruthy();
  expect(timeline().queryByRole("status")).toBeNull();
});

it("says why it can't load, and leaves the rest of the page", async () => {
  await showDeal(new Response("{}", { status: 403 }));
  expect((await timeline().findByRole("alert")).textContent).toBe(
    "Something went wrong. Try again.",
  );
  expect(timeline().queryByText("Nothing logged yet.")).toBeNull();
  expect(screen.getByRole("heading", { name: "Fleet tracking" })).toBeTruthy();
  expect(screen.getByRole("region", { name: "History" })).toBeTruthy();
});

it("logs an activity on the deal, then shows it with the new history", async () => {
  let isLogged = false;
  const added = {
    id: 1,
    at: call.added_at,
    person: "Ada Example",
    action: "activity_added",
    note: "Call: Agreed the price",
    changes: [],
  };
  const post = vi.fn(() => {
    isLogged = true;
    return call;
  });
  await showDeal(() => (isLogged ? [itemOf(call)] : []), {
    [HISTORY]: () => (isLogged ? [added] : []),
    "POST /api/activities": post,
  });
  button("Log activity").focus();
  fireEvent.click(button("Log activity"));
  fireEvent.change(screen.getByLabelText("Description"), {
    target: { value: "Agreed the price" },
  });
  fireEvent.click(button("Save"));
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(post).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ deal_id: 3, contact_id: null }),
  );
  expect(entries()).toHaveLength(1);
  expect(screen.getByText("Ada Example added an activity")).toBeTruthy();
  expect(document.activeElement).toBe(button("Log activity"));
});

it("logs an activity on the contact from a contact's page", async () => {
  const post = vi.fn(() => note);
  renderPage("/contacts/5", {
    "GET /api/contacts/5": ana,
    "GET /api/contacts/5/history": [],
    "GET /api/contacts/5/timeline": [],
    "GET /api/deals": [],
    "POST /api/activities": post,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Log activity" }));
  fireEvent.change(screen.getByLabelText("Description"), {
    target: { value: "Prefers email" },
  });
  fireEvent.click(button("Save"));
  await vi.waitFor(() =>
    expect(post).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ contact_id: 5, deal_id: null }),
    ),
  );
});

it("edits the activity it is asked to", async () => {
  const put = vi.fn(() => note);
  await showDeal([itemOf(call), itemOf(note)], {
    "PUT /api/activities/2": put,
  });
  await timeline().findAllByRole("listitem");
  fireEvent.click(button(/^Edit note, Mar [34], /));
  const description = screen.getByLabelText<HTMLInputElement>("Description");
  expect(description.value).toBe("Prefers email");
  fireEvent.click(button("Save"));
  await vi.waitFor(() => expect(put).toHaveBeenCalledOnce());
});

it("waits with the form for a reload that has begun, so that it edits the latest", async () => {
  let reload = false;
  let finishReload: (items: object[]) => void;
  await showDeal(() =>
    reload
      ? new Promise((resolve) => (finishReload = resolve))
      : [itemOf(note)],
  );
  await timeline().findAllByRole("listitem");
  reload = true;
  await comeBack();
  fireEvent.click(button(/^Edit note/));
  expect(screen.queryByLabelText("Description")).toBeNull();
  await act(async () =>
    finishReload([itemOf({ ...note, description: "New" })]),
  );
  const description =
    await screen.findByLabelText<HTMLInputElement>("Description");
  expect(description.value).toBe("New");
});

/** A deal with a call whose tick is being saved, and its edit form open. */
async function tickThenEdit(timelineAnswer: (saved: Activity) => unknown) {
  let saved = call;
  let answer: (() => void) | undefined;
  const put = vi.fn(() => saved);
  await showDeal(() => timelineAnswer(saved), {
    "PUT /api/activities/1/done": () =>
      new Promise((resolve) => {
        answer = () => resolve((saved = { ...call, done: true }));
      }),
    "PUT /api/activities/1": put,
  });
  fireEvent.click(await timeline().findByRole("checkbox"));
  fireEvent.click(button(/^Edit call/));
  await vi.waitFor(() => expect(answer).toBeDefined());
  return { answer: answer!, put };
}

it("doesn't undo a tick that is still being saved when the form is saved", async () => {
  const { put } = await tickThenEdit((saved) => [itemOf(saved)]);
  fireEvent.click(button("Save"));
  await vi.waitFor(() => expect(put).toHaveBeenCalledOnce());
  expect(put).toHaveBeenCalledWith(
    expect.not.objectContaining({ done: expect.anything() }),
  );
});

it("doesn't undo a saved tick when the timeline couldn't be reloaded", async () => {
  const { answer, put } = await tickThenEdit((saved) =>
    saved.done ? new Response("{}", { status: 403 }) : [itemOf(saved)],
  );
  await act(async () => answer());
  await timeline().findByRole("alert");
  fireEvent.click(button("Save"));
  await vi.waitFor(() => expect(put).toHaveBeenCalledOnce());
  expect(put).toHaveBeenCalledWith(
    expect.not.objectContaining({ done: expect.anything() }),
  );
});

it("shows a tick in the open form once it has loaded", async () => {
  const { answer } = await tickThenEdit((saved) => [itemOf(saved)]);
  const dialog = within(screen.getByRole("dialog"));
  const box = () => dialog.getByRole<HTMLInputElement>("checkbox");
  expect(box().checked).toBe(false);
  await act(async () => answer());
  await vi.waitFor(() => expect(box().checked).toBe(true));
});

it.each([
  [call, "This call will be deleted. The deal Fleet tracking will stay."],
  [note, "This note will be deleted. The contact Ana Silva will stay."],
])("asks before it deletes, and says what stays", async (activity, text) => {
  let isDeleted = false;
  await showDeal(() => (isDeleted ? [] : [itemOf(activity)]), {
    [`DELETE /api/activities/${activity.id}`]: () => {
      isDeleted = true;
    },
  });
  fireEvent.click(await timeline().findByRole("button", { name: /^Delete/ }));
  const dialog = screen.getByRole("dialog", { name: "Delete this activity?" });
  await within(dialog).findByText(text);
  expect(isDeleted).toBe(false);
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(timeline().getByText("Nothing logged yet.")).toBeTruthy();
  expect(window.location.pathname).toBe("/deals/3");
  expect(document.activeElement).toBe(button("Log activity"));
});

it("closes an open form when the page moves to another record", async () => {
  await showDeal([itemOf(call)], {
    "GET /api/deals/4": { ...fleet, id: 4, name: "Safety training" },
    "GET /api/deals/4/history": [],
    "GET /api/deals/4/timeline": [],
  });
  fireEvent.click(await timeline().findByRole("button", { name: /^Edit/ }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  act(() => {
    window.history.pushState(null, "", "/deals/4");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await screen.findByRole("heading", { name: "Safety training" });
  expect(screen.queryByRole("dialog")).toBeNull();
});
