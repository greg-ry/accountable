import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Activity } from "../api/types";
import { useRecord } from "../api/queries";
import { call } from "../testing/activities";
import { renderPiece } from "../testing/renderPage";
import { FollowUp, isOverdue } from "./FollowUp";

const LIST = "GET /api/activity";
const DONE = "PUT /api/activities/1/done";
const sent = vi.fn();

beforeEach(() => {
  sent.mockReset();
  vi.useFakeTimers({
    now: new Date(2026, 2, 10, 12),
    shouldAdvanceTime: true,
  });
});
afterEach(() => vi.useRealTimers());

it.each([
  ["yesterday and not done", { follow_up_on: "2026-03-09" }, true],
  ["today", { follow_up_on: "2026-03-10" }, false],
  ["tomorrow", { follow_up_on: "2026-03-11" }, false],
  ["yesterday and done", { follow_up_on: "2026-03-09", done: true }, false],
  ["never", { follow_up_on: null }, false],
])("is overdue: %s", (_case, changed, overdue) => {
  expect(isOverdue({ ...call, ...changed }, "2026-03-10")).toBe(overdue);
});

/** Shows the follow-up of an activity that reloads after a change, as on a page. */
function Loaded() {
  const { data } = useRecord<Activity>("/api/activity");
  return data ? <FollowUp activity={data} /> : null;
}

const box = () => screen.getByRole<HTMLInputElement>("checkbox");

async function show(answers: Record<string, unknown>) {
  renderPiece(<Loaded />, answers);
  await screen.findByRole("checkbox");
}

/** An answer that waits until it is given. */
function later() {
  let give!: (answer: unknown) => void;
  const answer = new Promise((resolve) => (give = resolve));
  return { answer: () => answer, give };
}

it.each([
  ["2026-03-06", false, "Follow up Mar 6, 4 days late", "late"],
  ["2026-03-09", false, "Follow up Mar 9, 1 day late", "late"],
  ["2025-12-31", false, "Follow up Dec 31, 2025, 69 days late", "late"],
  ["2026-03-10", false, "Follow up today", ""],
  ["2026-03-10", true, "Follow-up Mar 10, done", ""],
  ["2026-03-11", false, "Follow up Mar 11", ""],
  ["2027-01-02", false, "Follow up Jan 2, 2027", ""],
  ["2026-03-06", true, "Follow-up Mar 6, done", ""],
])(
  "for %s with done %s, says %s",
  async (follow_up_on, done, text, className) => {
    await show({ [LIST]: { ...call, follow_up_on, done } });
    expect(box().labels![0].textContent!.trim()).toBe(text);
    expect(screen.getByText(text).className).toBe(className);
    expect(box().checked).toBe(done);
  },
);

it("shows nothing without a date", () => {
  const { container } = renderPiece(
    <FollowUp activity={{ ...call, follow_up_on: null }} />,
    {},
  );
  expect(container.textContent).toBe("");
});

it("marks done, and then not done again", async () => {
  let saved: Activity = call;
  await show({
    [LIST]: () => saved,
    [DONE]: (body: { done: boolean }) => {
      sent(body);
      return (saved = { ...saved, ...body });
    },
  });
  await act(async () => fireEvent.click(box()));
  await screen.findByText("Follow-up Mar 6, done");
  await vi.waitFor(() =>
    expect(box().getAttribute("aria-disabled")).toBe("false"),
  );
  await act(async () => fireEvent.click(box()));
  await screen.findByText("Follow up Mar 6, 4 days late");
  expect(sent.mock.calls).toEqual([[{ done: true }], [{ done: false }]]);
});

it("sends one change for two quick clicks, and shows what was saved", async () => {
  const { answer, give } = later();
  let saved: Activity = call;
  await show({
    [LIST]: () => saved,
    [DONE]: (body: unknown) => {
      sent(body);
      return answer();
    },
  });
  fireEvent.click(box());
  fireEvent.click(box());
  expect(box().checked).toBe(true);
  expect(box().getAttribute("aria-disabled")).toBe("true");
  saved = { ...call, done: true };
  await act(async () => give(saved));
  expect(sent).toHaveBeenCalledExactlyOnceWith({ done: true });
  await vi.waitFor(() =>
    expect(box().getAttribute("aria-disabled")).toBe("false"),
  );
  expect(box().checked).toBe(true);
});

it.each([
  ["ticked", false],
  ["unticked", true],
])(
  "puts the box back and says why when it can't be %s",
  async (_case, done) => {
    let isWorking = false;
    await show({
      [LIST]: { ...call, done },
      [DONE]: () =>
        isWorking
          ? { ...call, done: !done }
          : Response.json(
              { detail: "This activity no longer exists." },
              { status: 404 },
            ),
    });
    fireEvent.click(box());
    expect(box().checked).toBe(!done);
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This activity no longer exists.",
    );
    expect(box().checked).toBe(done);

    isWorking = true;
    await act(async () => fireEvent.click(box()));
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

it("shows a tick that was saved though its answer was lost, without a message", async () => {
  let saved: Activity = call;
  await show({
    [LIST]: () => saved,
    [DONE]: () => {
      saved = { ...call, done: true };
      throw new TypeError("Failed to fetch");
    },
  });
  fireEvent.click(box());
  await screen.findByText("Follow-up Mar 6, done");
  await vi.waitFor(() =>
    expect(box().getAttribute("aria-disabled")).toBe("false"),
  );
  expect(box().checked).toBe(true);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("goes by the answer when a teammate has removed the date, even if nothing reloads", async () => {
  let loads = 0;
  await show({
    [LIST]: () => (loads++ ? new Response("{}", { status: 403 }) : call),
    [DONE]: { ...call, follow_up_on: null, done: false },
  });
  fireEvent.click(box());
  await vi.waitFor(() => expect(screen.queryByRole("checkbox")).toBeNull());
});

it("shows a teammate's later change once it has loaded", async () => {
  let loaded: Activity = call;
  await show({
    [LIST]: () => loaded,
    [DONE]: () => {
      // Moved between the answer and the reload.
      loaded = { ...call, follow_up_on: "2026-03-20" };
      return { ...call, done: true };
    },
  });
  fireEvent.click(box());
  await screen.findByText("Follow up Mar 20");
  expect(box().checked).toBe(false);
});
