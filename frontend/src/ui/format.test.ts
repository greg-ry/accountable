import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addDays,
  formatDate,
  formatDateTime,
  formatDay,
  formatDateTimeInText,
  formatMonth,
  formatShortMoney,
  formatShortDate,
  formatWebsite,
  formatMoney,
  fromLocalInput,
  toLocalInput,
  today,
} from "./format";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe.each([
  ["America/Los_Angeles", "2026-02-28", "2026-02-28T19:05", "Feb 28, 2026"],
  ["Pacific/Kiritimati", "2026-03-01", "2026-03-01T17:05", "Mar 1, 2026"],
])("in %s", (zone, localDate, localInput, localDay) => {
  const at = "2026-03-01T03:05:00Z";

  it("shows a date as written", () => {
    vi.stubEnv("TZ", zone);
    expect(formatDate("2026-03-01")).toBe("Mar 1, 2026");
    expect(formatMonth("2026-03")).toBe("Mar 2026");
  });

  it("takes today from the person's own clock", () => {
    vi.stubEnv("TZ", zone);
    vi.useFakeTimers({ now: new Date(at) });
    expect(today()).toBe(localDate);
  });

  it("shows and edits a time in the person's own time zone", () => {
    vi.stubEnv("TZ", zone);
    const shown = formatDateTime(at, new Date("2027-06-01T12:00:00Z"));
    expect(shown).toContain(localDay);
    expect(shown).toMatch(/\b[57]:05\sPM$/);
    expect(toLocalInput(at)).toBe(localInput);
    expect(fromLocalInput(localInput)).toBe("2026-03-01T03:05:00.000Z");
  });
});

it("adds days across the end of a month, in a leap year and backwards", () => {
  expect(addDays("2028-02-28", 2)).toBe("2028-03-01");
  expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
});

it("adds a day when the clocks change", () => {
  vi.stubEnv("TZ", "America/Los_Angeles");
  expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
  expect(addDays("2026-11-01", 1)).toBe("2026-11-02");
});

it("shows money in whole dollars with its currency", () => {
  expect(formatMoney(0)).toBe("$0");
  expect(formatMoney(12500)).toBe("$12,500");
});

it("shows the day a time falls on where the reader is", () => {
  vi.stubEnv("TZ", "America/Los_Angeles");
  expect(formatDay("2026-03-01T02:00:00Z")).toBe("Feb 28, 2026");
});

it.each([
  ["https://acme.com", "acme.com"],
  ["HTTPS://acme.com/a?b=https://c.com", "acme.com/a?b=https://c.com"],
  ["http://acme.com", "http://acme.com"],
])("shows the web address %s as %s", (address, shown) => {
  expect(formatWebsite(address)).toBe(shown);
});

it.each([
  ["earlier today", "2026-03-10T17:42:00Z", "Today, 10:42 AM"],
  ["later today", "2026-03-11T06:59:00Z", "Today, 11:59 PM"],
  ["yesterday", "2026-03-10T06:59:00Z", "Mar 9, 11:59 PM"],
  ["tomorrow", "2026-03-11T07:00:00Z", "Mar 11, 12:00 AM"],
  ["the same day last year", "2025-03-10T17:42:00Z", "Mar 10, 2025, 10:42 AM"],
  ["the start of this year", "2026-01-01T08:00:00Z", "Jan 1, 12:00 AM"],
  ["the end of last year", "2026-01-01T07:59:00Z", "Dec 31, 2025, 11:59 PM"],
])("shows a time %s by the reader's own day", (_case, at, shown) => {
  vi.stubEnv("TZ", "America/Los_Angeles");
  const now = new Date("2026-03-11T01:00:00Z");
  expect(formatDateTime(at, now).replace(/\s/g, " ")).toBe(shown);
});

it("never breaks a time before AM or PM", () => {
  const noon = new Date(2026, 2, 10, 12);
  expect(formatDateTime(noon.toISOString(), noon)).toBe("Today, 12:00\u00a0PM");
});

it("writes today without a capital inside a sentence", () => {
  const now = new Date(2026, 2, 10, 12);
  expect(formatDateTimeInText(now.toISOString(), now)).toMatch(/^today, 12:00/);
  const before = new Date(2026, 2, 9, 12).toISOString();
  expect(formatDateTimeInText(before, now)).toMatch(/^Mar 9, 12:00/);
});

it("leaves out the current year of a date", () => {
  expect(formatShortDate("2026-03-06", "2026-12-31")).toBe("Mar 6");
  expect(formatShortDate("2025-12-31", "2026-01-01")).toBe("Dec 31, 2025");
  expect(formatShortDate("2027-01-01", "2026-12-31")).toBe("Jan 1, 2027");
});

it("can show a year typed with two digits, so that it can be put right", () => {
  const at = fromLocalInput("0026-03-01T10:00");
  expect(toLocalInput(at)).toBe("0026-03-01T10:00");
  expect(formatDateTime(at, new Date())).toMatch(/^Mar 1, 26, 10:00/);
});

it.each([
  [0, "$0"],
  [400, "$400"],
  [1250, "$1.25k"],
  [75_000, "$75k"],
  [1_200_000, "$1.2M"],
  [3_000_000_000, "$3B"],
])("shortens %d dollars to %s", (dollars, shown) => {
  expect(formatShortMoney(dollars)).toBe(shown);
});
