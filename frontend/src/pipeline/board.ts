import type { Deal, Stage } from "../api/types";
import { detailsOf, isOpen } from "../deals/stages";

export const columnOf = (deals: Deal[], stage: Stage): Deal[] =>
  deals
    .filter((deal) => deal.stage === stage)
    .sort((a, b) => a.position - b.position || a.id - b.id);

export const totalValue = (deals: Deal[]): number =>
  deals.reduce((sum, { value }) => sum + value, 0);

/** The card just below a place, or null at the end. The index doesn't count the moved card. */
export function cardBelow(
  deals: Deal[],
  id: number,
  stage: Stage,
  index: number,
): number | null {
  const others = columnOf(deals, stage).filter((deal) => deal.id !== id);
  return others[index]?.id ?? null;
}

/** Gives what the move route in backend/deals.py gives, positions included. */
export function moveCard(
  deals: Deal[],
  id: number,
  stage: Stage,
  beforeId: number | null,
  today: string,
): Deal[] {
  const column = columnOf(deals, stage);
  const place = column.findIndex((deal) => deal.id === beforeId);
  const isEnd = place < 0;
  const fromHereDown = new Set(isEnd ? [] : column.slice(place));
  const neighbor = isEnd ? column.at(-1) : column[place];
  const position = neighbor ? neighbor.position + 1 : 0;

  return deals.map((deal) => {
    if (deal.id === id)
      return { ...deal, ...changeOfStage(deal, stage, today), position };
    return fromHereDown.has(deal)
      ? { ...deal, position: deal.position + 2 }
      : deal;
  });
}

function changeOfStage(deal: Deal, stage: Stage, today: string): Partial<Deal> {
  if (deal.stage === stage) return {};
  const { probability } = detailsOf(stage);
  return isOpen(stage)
    ? { stage, probability }
    : { stage, probability, close_date: today };
}
