import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Activity } from "../api/types";
import { call } from "../testing/activities";
import { renderPiece } from "../testing/renderPage";
import { ActivityDialog } from "./ActivityDialog";

const saved = vi.fn();
const onClose = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({
    now: new Date(2026, 2, 10, 9, 5, 40),
    shouldAdvanceTime: true,
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

type Parent = { activity?: Activity; contactId?: number; dealId?: number };

const open = (props: Parent) =>
  renderPiece(<ActivityDialog {...props} onClose={onClose} />, {
    "POST /api/activities": saved,
    "PUT /api/activities/1": saved,
  });

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const fill = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const done = () => screen.queryByLabelText<HTMLInputElement>("Follow-up done");
/** Presses Save, and waits for it to finish. */
async function save() {
  const button = screen.getByRole("button", { name: "Save" });
  await act(async () => fireEvent.click(button));
  await vi.waitFor(() =>
    expect(button.getAttribute("aria-disabled")).toBe("false"),
  );
}
const message = () => field("Description").validationMessage;

it("logs an activity on a deal, starting with the time now", async () => {
  open({ dealId: 3 });
  expect(screen.getByRole("dialog", { name: "Log activity" })).toBeTruthy();
  expect(field("When it happened").value).toBe("2026-03-10T09:05");
  expect(field("Type").value).toBe("note");
  fill("Type", "call");
  fill("Description", "Agreed the price");
  fill("When it happened", "2026-03-09T16:30");
  fill("Follow-up date", "2026-03-20");
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith({
    type: "call",
    contact_id: null,
    deal_id: 3,
    description: "Agreed the price",
    happened_at: new Date(2026, 2, 9, 16, 30).toISOString(),
    follow_up_on: "2026-03-20",
  });
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

it("logs one on a contact, without a follow-up", async () => {
  open({ contactId: 5 });
  fill("Description", "Prefers email");
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      type: "note",
      contact_id: 5,
      deal_id: null,
      follow_up_on: null,
    }),
  );
});

it("starts an edit with what the activity has, and sends it all but done", async () => {
  open({ activity: { ...call, done: true } });
  expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeTruthy();
  expect(field("Type").value).toBe("call");
  expect(field("Description").value).toBe("Agreed the price");
  expect(field("Follow-up date").value).toBe("2026-03-06");
  expect(done()!.checked).toBe(true);
  fill("Description", "Agreed the date");
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith({
    type: "call",
    description: "Agreed the date",
    happened_at: call.happened_at,
    follow_up_on: "2026-03-06",
  });
});

// 1:30 comes twice that night in Los Angeles. This is the second one.
const SECOND_HALF_PAST_ONE = "2026-11-01T09:30:00Z";

it("sends the same time back when an edit doesn't touch it, or changes it back", async () => {
  vi.stubEnv("TZ", "America/Los_Angeles");
  open({ activity: { ...call, happened_at: SECOND_HALF_PAST_ONE } });
  expect(field("When it happened").value).toBe("2026-11-01T01:30");
  await save();
  fill("When it happened", "2026-11-01T05:00");
  await save();
  fill("When it happened", "2026-11-01T01:30");
  await save();
  expect(saved.mock.calls.map(([sent]) => sent.happened_at)).toEqual([
    SECOND_HALF_PAST_ONE,
    "2026-11-01T13:00:00.000Z",
    SECOND_HALF_PAST_ONE,
  ]);
});

it("logs the time now in the hour that comes twice", async () => {
  vi.stubEnv("TZ", "America/Los_Angeles");
  vi.setSystemTime(new Date(SECOND_HALF_PAST_ONE));
  open({ dealId: 3 });
  fill("Description", "Late call");
  await save();
  expect(saved.mock.calls[0][0].happened_at).toMatch(/^2026-11-01T09:30/);
});

it("offers done only with a follow-up date, and keeps it while the date is retyped", async () => {
  open({ activity: { ...call, done: true } });
  fill("Follow-up date", "");
  expect(done()).toBeNull();
  await save();
  // The server clears done with the date.
  expect(saved).toHaveBeenLastCalledWith(
    expect.objectContaining({ follow_up_on: null }),
  );
  fill("Follow-up date", "2026-03-12");
  expect(done()!.checked).toBe(true);
  await save();
  // The server keeps the one it has.
  expect(saved).toHaveBeenLastCalledWith(
    expect.objectContaining({ follow_up_on: "2026-03-12" }),
  );
  expect(saved.mock.calls.some(([sent]) => "done" in sent)).toBe(false);
});

it("offers done in a new activity once it has a date", async () => {
  open({ dealId: 3 });
  expect(done()).toBeNull();
  fill("Follow-up date", "2026-03-12");
  expect(done()!.checked).toBe(false);
  fireEvent.click(done()!);
  fill("Description", "Already dealt with");
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ done: true }),
  );
});

it.each([true, false])(
  "sends done %s when it is changed in the form",
  async (wanted) => {
    open({ activity: { ...call, done: !wanted } });
    fireEvent.click(done()!);
    await save();
    expect(saved).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ done: wanted }),
    );
  },
);

it("says to enter a description when it is empty or only spaces", async () => {
  open({ dealId: 3 });
  for (const wrong of ["", "   ", "\n "]) {
    fill("Description", wrong);
    await save();
    expect(message(), JSON.stringify(wrong)).toBe("Enter a description.");
  }
  expect(saved).not.toHaveBeenCalled();
  fill("Description", "Agreed the price");
  expect(message()).toBe("");
  // Emptied again after it was right.
  fill("Description", "");
  await save();
  expect(message()).toBe("Enter a description.");
  fill("Description", "Agreed the price");
  await save();
  expect(saved).toHaveBeenCalledOnce();
});

it.each([
  ["When it happened", "1999-12-31T23:59", "2000-01-01T00:00"],
  ["When it happened", "2100-01-01T00:00", "2099-12-31T23:59"],
  ["Follow-up date", "1999-12-31", "2000-01-01"],
  ["Follow-up date", "2100-01-01", "2099-12-31"],
])("refuses a %s of %s, and takes %s", async (name, wrong, right) => {
  open({ activity: call });
  fill(name, wrong);
  await save();
  expect(field(name).validity.valid).toBe(false);
  expect(saved).not.toHaveBeenCalled();
  fill(name, right);
  await save();
  expect(saved).toHaveBeenCalledOnce();
});

it("needs a time", async () => {
  open({ activity: call });
  fill("When it happened", "");
  await save();
  expect(field("When it happened").validity.valid).toBe(false);
  // The browser says why, so the app has nothing to say.
  expect(screen.queryByRole("alert")).toBeNull();
  expect(saved).not.toHaveBeenCalled();
});

it("stays open with the message when it can't be saved", async () => {
  saved.mockReturnValue(
    Response.json({ detail: "This deal no longer exists." }, { status: 422 }),
  );
  open({ dealId: 3 });
  fill("Description", "Agreed the price");
  await save();
  expect(screen.getByRole("alert").textContent).toBe(
    "This deal no longer exists.",
  );
  expect(field("Description").value).toBe("Agreed the price");
  expect(onClose).not.toHaveBeenCalled();
});
