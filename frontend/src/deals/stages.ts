import { stages } from "../api/labels";
import type { Deal, Stage } from "../api/types";

/** A stage's label and usual chance of closing. */
export const detailsOf = (stage: Stage) =>
  stages.find(({ id }) => id === stage)!;

export const isOpen = (stage: Stage): boolean =>
  stage !== "won" && stage !== "lost";

export const isLate = (deal: Deal, today: string): boolean =>
  isOpen(deal.stage) && deal.close_date < today;

/** Rounded once, at the end, so that it agrees with the dashboard. */
export function expectedRevenue(deals: Deal[]): number {
  const hundredths = deals.reduce(
    (sum, { value, probability }) => sum + value * probability,
    0,
  );
  return Math.round(hundredths / 100);
}
