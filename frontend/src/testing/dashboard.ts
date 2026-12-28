import type { Dashboard } from "../api/types";
import { call, itemOf, move, note } from "./activities";

const won: Record<string, [deals: number, revenue: number]> = {
  "2025-12": [1, 400],
  "2026-02": [2, 72000],
  "2026-03": [1, 45900],
};

const months = [
  ..."04,05,06,07,08,09,10,11,12".split(",").map((month) => `2025-${month}`),
  ..."01,02,03".split(",").map((month) => `2026-${month}`),
].map((month) => {
  const [deals_won, revenue_won] = won[month] ?? [0, 0];
  return { month, deals_won, revenue_won };
});

/** As of March 10, 2026. */
export const sales: Dashboard = {
  months,
  open: { deals: 9, value: 584800, expected: 280030 },
  stages: [],
  funnel: [
    { stage: "new", deals: 14, value: 918000 },
    { stage: "qualified", deals: 11, value: 742000 },
    { stage: "proposal", deals: 7, value: 561000 },
    { stage: "negotiation", deals: 4, value: 338000 },
    { stage: "won", deals: 2, value: 1000 },
  ],
  recent: [move, itemOf(call), itemOf(note)],
  follow_ups: [call],
};

export const noSales: Dashboard = {
  months: months.map(({ month }) => ({ month, deals_won: 0, revenue_won: 0 })),
  open: { deals: 0, value: 0, expected: 0 },
  stages: [],
  funnel: sales.funnel.map(({ stage }) => ({ stage, deals: 0, value: 0 })),
  recent: [],
  follow_ups: [],
};
