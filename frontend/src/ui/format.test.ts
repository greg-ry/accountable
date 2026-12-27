import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addDays,
  formatDate,
  formatDateTime,
  formatDay,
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
  });

  it("takes today from the person's own clock", () => {
    vi.stubEnv("TZ", zone);
    vi.useFakeTimers({ now: new Date(at) });
    expect(today()).toBe(localDate);
  });

  it("shows and edits a time in the person's own time zone", () => {
    vi.stubEnv("TZ", zone);
    expect(formatDateTime(at)).toContain(localDay);
    expect(formatDateTime(at)).toMatch(/\b[57]:05\sPM$/);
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
