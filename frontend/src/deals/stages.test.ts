import { expect, it } from "vitest";
import { fleet } from "../testing/deals";
import { expectedRevenue, isLate, isOpen } from "./stages";

it("counts every stage but Won and Lost as open", () => {
  for (const stage of ["new", "qualified", "proposal", "negotiation"] as const)
    expect(isOpen(stage)).toBe(true);
  expect(isOpen("won")).toBe(false);
  expect(isOpen("lost")).toBe(false);
});

it.each([
  ["an open deal closing yesterday", "negotiation", "2026-02-28", true],
  ["an open deal closing today", "negotiation", "2026-03-01", false],
  ["an open deal closing tomorrow", "new", "2026-03-02", false],
  ["a won deal that closed yesterday", "won", "2026-02-28", false],
  ["a lost deal that closed yesterday", "lost", "2026-02-28", false],
] as const)("for %s", (_case, stage, close_date, late) => {
  expect(isLate({ ...fleet, stage, close_date }, "2026-03-01")).toBe(late);
});

it("adds up expected revenue and rounds once, half up", () => {
  const deals = (...pairs: [value: number, probability: number][]) =>
    pairs.map(([value, probability]) => ({ ...fleet, value, probability }));
  // 33.3 and 83.25, which rounded one by one would give 116.
  expect(expectedRevenue(deals([333, 10], [333, 25]))).toBe(117);
  // Exactly a half, as in test_dashboard.py, so that both round the same way.
  expect(expectedRevenue(deals([1, 50]))).toBe(1);
  expect(expectedRevenue(deals([3, 50]))).toBe(2);
  expect(expectedRevenue(deals([5, 50]))).toBe(3);
  expect(expectedRevenue([])).toBe(0);
});
