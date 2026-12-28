import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fleet, training } from "../testing/deals";
import { renderPiece } from "../testing/renderPage";
import { DealDialog } from "./DealDialog";

const ORGANIZATIONS = "GET /api/organizations";
const CONTACTS = "GET /api/contacts";

const saved = vi.fn(() => fleet);
const onClose = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({
    now: new Date(2026, 2, 1, 12),
    shouldAdvanceTime: true,
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const fill = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const CHANCE = "Chance of closing, %";
const chance = () => field(CHANCE);
const closeDate = () => field("Close date");
const save = () =>
  act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Save" })),
  );

function open(
  props: Partial<Parameters<typeof DealDialog>[0]> = {},
  answers: Record<string, unknown> = {},
) {
  renderPiece(<DealDialog onClose={onClose} {...props} />, {
    [ORGANIZATIONS]: [
      { id: 9, name: "Zenith" },
      { id: 7, name: "Acme" },
    ],
    [CONTACTS]: [
      { id: 6, name: "Ben Okoro", organization: null },
      { id: 5, name: "Ana Silva", organization: { id: 7, name: "Acme" } },
    ],
    "POST /api/deals": saved,
    "PUT /api/deals/3": saved,
    "PUT /api/deals/4": saved,
    ...answers,
  });
}

async function openLoaded(props?: Parameters<typeof open>[0]) {
  open(props);
  await screen.findByRole("option", { name: "Zenith" });
  await screen.findByRole("option", { name: "Ben Okoro" });
}

it("starts a new deal at New, 10%, closing 30 days from today, and saves it", async () => {
  await openLoaded();
  expect(screen.getByRole("dialog", { name: "Add deal" })).toBeTruthy();
  expect(field("Stage").value).toBe("new");
  expect(chance().value).toBe("10");
  expect(closeDate().value).toBe("2026-03-31");
  expect(closeDate().max).toBe("2099-12-31");
  fill("Name", "Fleet tracking");
  fill("Value in US dollars", "124000");
  fill("Organization", "9");
  fill("Contact", "5");
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith({
    name: "Fleet tracking",
    organization_id: 9,
    contact_id: 5,
    stage: "new",
    value: 124000,
    probability: 10,
    close_date: "2026-03-31",
  });
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

it("fills in a stage's usual chance, which can then be typed over", async () => {
  await openLoaded();
  fill("Name", "Fleet tracking");
  fill("Stage", "proposal");
  expect(chance().value).toBe("50");
  expect(closeDate().value).toBe("2026-03-31");
  fill(CHANCE, "60");
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ stage: "proposal", probability: 60 }),
  );
});

it.each([
  ["won", "100"],
  ["lost", "0"],
])(
  "for %s, fixes the chance and closes today at the latest",
  async (stage, usual) => {
    await openLoaded({ deal: fleet });
    fill("Stage", stage);
    expect(chance().value).toBe(usual);
    expect(chance().disabled).toBe(true);
    expect(closeDate().value).toBe("2026-03-01");
    expect(closeDate().max).toBe("2026-03-01");
    fill("Close date", "2026-03-02");
    await save();
    expect(saved).not.toHaveBeenCalled();
    fill("Close date", "2026-02-20");
    await save();
    expect(saved).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        stage,
        probability: Number(usual),
        close_date: "2026-02-20",
      }),
    );
  },
);

it("starts at the stage it is opened with", async () => {
  await openLoaded({ stage: "won" });
  expect(field("Stage").value).toBe("won");
  expect(chance().value).toBe("100");
  expect(chance().disabled).toBe(true);
  expect(closeDate().value).toBe("2026-03-01");
});

it.each(["won", "lost"] as const)(
  "closes a new deal 30 days from today when it goes from %s to an open stage",
  async (stage) => {
    await openLoaded({ stage });
    fill("Stage", "new");
    expect(closing()).toEqual(["10", "2026-03-31"]);
    fill("Stage", stage);
    expect(closeDate().value).toBe("2026-03-01");
    fill("Stage", "proposal");
    expect(closing()).toEqual(["50", "2026-03-31"]);
  },
);

it("keeps the date when a won deal goes back to an open stage", async () => {
  await openLoaded({ deal: training });
  fill("Stage", "negotiation");
  expect(closeDate().value).toBe("2026-02-10");
  expect(closeDate().max).toBe("2099-12-31");
  expect(chance().value).toBe("75");
  expect(chance().disabled).toBe(false);
});

const closing = () => [chance().value, closeDate().value];

it("brings back the date and a chance set by hand after Won was chosen by mistake", async () => {
  await openLoaded({ deal: { ...fleet, probability: 65 } });
  fill("Stage", "won");
  expect(closing()).toEqual(["100", "2026-03-01"]);
  fill("Stage", "proposal");
  expect(closing()).toEqual(["65", "2026-03-24"]);
});

it("brings back what was typed, not what was saved", async () => {
  await openLoaded({ deal: fleet });
  fill(CHANCE, "70");
  fill("Close date", "2026-04-15");
  fill("Stage", "lost");
  fill("Stage", "proposal");
  expect(closing()).toEqual(["70", "2026-04-15"]);
});

it("keeps one date for all the open stages", async () => {
  await openLoaded({ deal: fleet });
  fill("Stage", "negotiation");
  fill("Close date", "2026-04-15");
  fill("Stage", "proposal");
  expect(closing()).toEqual(["50", "2026-04-15"]);
});

it("brings back the day a won deal closed after Lost was chosen by mistake", async () => {
  await openLoaded({ deal: training });
  fill("Stage", "lost");
  expect(closing()).toEqual(["0", "2026-03-01"]);
  fill("Stage", "won");
  expect(closing()).toEqual(["100", "2026-02-10"]);
});

it("keeps the date of a lost deal that is reopened by way of Won", async () => {
  await openLoaded({ deal: { ...training, stage: "lost", probability: 0 } });
  fill("Stage", "won");
  expect(closing()).toEqual(["100", "2026-03-01"]);
  fill("Stage", "negotiation");
  expect(closing()).toEqual(["75", "2026-02-10"]);
});

it("keeps a date typed on a won deal, or since it was reopened", async () => {
  await openLoaded({ deal: training });
  fill("Close date", "2026-02-05");
  fill("Stage", "negotiation");
  expect(closing()).toEqual(["75", "2026-02-05"]);
  fill("Close date", "2026-05-01");
  fill("Stage", "proposal");
  expect(closing()).toEqual(["50", "2026-05-01"]);
  fill("Stage", "won");
  fill("Stage", "proposal");
  expect(closing()).toEqual(["50", "2026-05-01"]);
});

it.each([
  ["in the past", "2026-02-10"],
  // A teammate further east can close a deal on what is tomorrow here.
  ["on the next day", "2026-03-02"],
])(
  "keeps the date of a won deal that closed %s when only its name changes",
  async (_case, close_date) => {
    await openLoaded({ deal: { ...training, close_date } });
    fill("Name", "Safety training, year 2");
    await save();
    expect(saved).toHaveBeenCalledExactlyOnceWith({
      name: "Safety training, year 2",
      organization_id: null,
      contact_id: null,
      stage: "won",
      value: 27500,
      probability: 100,
      close_date,
    });
  },
);

it("keeps a chance set by hand when something else changes", async () => {
  await openLoaded({ deal: { ...fleet, probability: 65 } });
  fill("Value in US dollars", "130000");
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ value: 130000, probability: 65 }),
  );
});

// 03:05 on March 1 in UTC is still February 28 in Los Angeles.
it.each([
  ["America/Los_Angeles", "2026-02-28", "2026-03-30"],
  ["Pacific/Kiritimati", "2026-03-01", "2026-03-31"],
])("goes by the person's own date in %s", async (zone, today, thirtyDaysOn) => {
  vi.stubEnv("TZ", zone);
  vi.setSystemTime(new Date("2026-03-01T03:05:00Z"));
  await openLoaded();
  expect(closeDate().value).toBe(thirtyDaysOn);
  fill("Stage", "won");
  expect(closeDate().value).toBe(today);
  expect(closeDate().max).toBe(today);
});

const VALUE = "Value in US dollars";
const NOT_DOLLARS = "Enter whole dollars, such as 45,000.";
const NOT_A_CHANCE = "Enter a whole number from 0 to 100.";

it.each([
  ["45000", 45000],
  ["45,000", 45000],
  ["$45,000", 45000],
  ["45 000", 45000],
])("saves a value typed as %s as %i", async (typed, value) => {
  await openLoaded({ deal: fleet });
  fill(VALUE, typed);
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ value }),
  );
});

it("shows a saved value as 124,000, and saves it unchanged", async () => {
  await openLoaded({ deal: fleet });
  expect(field(VALUE).value).toBe("124,000");
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ value: 124000 }),
  );
});

it.each([
  [VALUE, "", NOT_DOLLARS],
  [VALUE, "45.000", NOT_DOLLARS],
  [VALUE, "-5", NOT_DOLLARS],
  [VALUE, "1,000,000,001", "Enter $1,000,000,000 at most."],
  [CHANCE, "", NOT_A_CHANCE],
  [CHANCE, "7,5", NOT_A_CHANCE],
  [CHANCE, "101", NOT_A_CHANCE],
])("says what is wrong with a %s of %j", async (name, typed, message) => {
  await openLoaded({ deal: fleet });
  fill(name, typed);
  await save();
  expect(field(name).validationMessage).toBe(message);
  expect(saved).not.toHaveBeenCalled();
  fill(name, "50");
  await save();
  expect(saved).toHaveBeenCalledOnce();
});

it("forgets a wrong chance when a stage fills in another, and brings it back with its stage", async () => {
  await openLoaded({ deal: fleet });
  fill(CHANCE, "7,5");
  expect(chance().validationMessage).toBe(NOT_A_CHANCE);
  fill("Stage", "negotiation");
  expect(chance().value).toBe("75");
  expect(chance().validationMessage).toBe("");
  fill("Stage", "proposal");
  expect(chance().value).toBe("7,5");
  expect(chance().validationMessage).toBe(NOT_A_CHANCE);
});

it("selects a new deal's 0 when its field gets the keyboard, but not a value", async () => {
  await openLoaded();
  const input = field(VALUE);
  const selected = () =>
    input.value.slice(input.selectionStart!, input.selectionEnd!);
  act(() => input.focus());
  expect(input.value).toBe("0");
  expect(selected()).toBe("0");
  act(() => input.blur());
  fill(VALUE, "45,000");
  input.setSelectionRange(2, 2);
  act(() => input.focus());
  expect(selected()).toBe("");
});

it.each([
  [VALUE, ["", "-1", "10.5", "1000000001"]],
  [CHANCE, ["", "-1", "10.5", "101"]],
  ["Close date", ["", "1999-12-31", "2100-01-01"]],
])("doesn't save a wrong %s", async (name, wrongValues) => {
  await openLoaded({ deal: fleet });
  for (const wrong of wrongValues) {
    fill(name, wrong);
    await save();
    expect(field(name).validity.valid, wrong).toBe(false);
  }
  expect(saved).not.toHaveBeenCalled();
});

it.each([
  ["Value in US dollars", ["0", "1000000000"]],
  [CHANCE, ["0", "100"]],
  ["Close date", ["2000-01-01", "2099-12-31"]],
])("accepts the lowest and highest %s", async (name, values) => {
  await openLoaded({ deal: fleet });
  for (const value of values) {
    fill(name, value);
    expect(field(name).validity.valid, value).toBe(true);
  }
});

it("starts with the organization and contact it is opened with", async () => {
  await openLoaded({ organizationId: 7, contactId: 5 });
  expect(field("Organization").value).toBe("7");
  expect(field("Contact").value).toBe("5");
});

it("offers every contact by name, and keeps the chosen one, whatever the organization", async () => {
  await openLoaded({ deal: fleet });
  fill("Organization", "9");
  const contact = screen.getByLabelText<HTMLSelectElement>("Contact");
  expect(contact.value).toBe("5");
  const options = [...contact.options].map((option) => option.textContent);
  expect(options).toEqual(["None", "Ana Silva", "Ben Okoro"]);
});

const refused = () => new Response("", { status: 403 });
const never = () => new Promise(() => {});

it.each([
  ["organizations are loading", ORGANIZATIONS, never, "Loading organizations…"],
  ["contacts are loading", CONTACTS, never, "Loading contacts…"],
  [
    "organizations can't be loaded",
    ORGANIZATIONS,
    refused,
    "Organizations can't be loaded, so this deal's organization stays as it is.",
  ],
  [
    "contacts can't be loaded",
    CONTACTS,
    refused,
    "Contacts can't be loaded, so this deal's contact stays as it is.",
  ],
])("keeps its links while %s", async (_case, list, answer, message) => {
  open({ deal: fleet }, { [list]: answer });
  expect(await screen.findByText(message)).toBeTruthy();
  await save();
  expect(saved).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ organization_id: 7, contact_id: 5 }),
  );
});
