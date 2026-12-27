import { expect, it } from "vitest";
import type { Deal, Stage } from "../api/types";
import { fleet } from "../testing/deals";
import { cardBelow, columnOf, moveCard } from "./board";

const TODAY = "2026-03-01";

const at = (stage: Stage, cards: [id: number, position: number][]): Deal[] =>
  cards.map(([id, position]) => ({ ...fleet, id, position, stage }));

const order = (deals: Deal[], stage: Stage) =>
  columnOf(deals, stage).map(({ id }) => id);

const ABC = at("new", [
  [1, 0],
  [2, 1],
  [3, 2],
]);
const NINE = at("proposal", [[9, 0]]);

it("puts a column in order of position, then id", () => {
  const tied = at("new", [
    [4, 0],
    [2, 0],
    [3, -1],
  ]);
  expect(order([...tied, ...NINE], "new")).toEqual([3, 2, 4]);
});

it("finds the card below a place without counting the moved card", () => {
  // Down within its column: 1 dropped at the second place has 3 below it.
  expect(cardBelow(ABC, 1, "new", 0)).toBe(2);
  expect(cardBelow(ABC, 1, "new", 1)).toBe(3);
  expect(cardBelow(ABC, 1, "new", 2)).toBeNull();
  // From another column.
  expect(cardBelow([...ABC, ...NINE], 9, "new", 1)).toBe(2);
  expect(cardBelow([...ABC, ...NINE], 9, "new", 3)).toBeNull();
});

it.each([
  [3, 1, [3, 1, 2]],
  [3, 2, [1, 3, 2]],
  [1, null, [2, 3, 1]],
  [1, 3, [2, 1, 3]],
  // Dropped on itself, as the server has it.
  [2, 2, [1, 2, 3]],
])("in one column, moves %i above %s", (id, beforeId, expected) => {
  const after = moveCard(ABC, id, "new", beforeId, TODAY);
  expect(order(after, "new")).toEqual(expected);
});

it.each([
  [1, [9, 1, 2, 3]],
  [2, [1, 9, 2, 3]],
  [null, [1, 2, 3, 9]],
  // Deleted, or moved to another column.
  [77, [1, 2, 3, 9]],
])("from another column, moves a card above %s", (beforeId, expected) => {
  const after = moveCard([...ABC, ...NINE], 9, "new", beforeId, TODAY);
  expect(order(after, "new")).toEqual(expected);
  expect(order(after, "proposal")).toEqual([]);
});

it("keeps the order of cards that share a position", () => {
  const tied = at("new", [
    [1, 0],
    [2, 0],
    [3, 0],
  ]);
  const after = moveCard([...tied, ...NINE], 9, "new", 2, TODAY);
  expect(order(after, "new")).toEqual([1, 9, 2, 3]);
});

it("gives the positions that the server gives", () => {
  const positions = (stage: Stage, beforeId: number | null) =>
    moveCard(ABC, 3, stage, beforeId, TODAY).map(({ position }) => position);
  expect(positions("new", 2)).toEqual([0, 3, 2]);
  // At the end the moved card counts too, and an empty column starts at 0.
  expect(positions("new", null)).toEqual([0, 1, 3]);
  expect(positions("lost", null)).toEqual([0, 1, 0]);
});

const byHand: Deal = { ...fleet, probability: 60 };
const won: Deal = { ...fleet, stage: "won", probability: 100 };

it.each([
  ["Proposal", byHand, "proposal", 60, "2026-03-24"],
  ["Won", won, "won", 100, "2026-03-24"],
] as const)(
  "keeps the chance and date of a card that stays in %s",
  (_name, deal, stage, probability, close_date) => {
    const [moved] = moveCard([deal], deal.id, stage, null, TODAY);
    expect(moved).toMatchObject({ stage, probability, close_date });
  },
);

it.each([
  ["Proposal to Negotiation", byHand, "negotiation", 75, "2026-03-24"],
  ["Proposal to Won", byHand, "won", 100, TODAY],
  ["Proposal to Lost", byHand, "lost", 0, TODAY],
  ["Won to Lost", won, "lost", 0, TODAY],
  ["Won back to Proposal", won, "proposal", 50, "2026-03-24"],
] as const)(
  "gives the stage's usual chance, and today only for Won and Lost: %s",
  (_name, deal, stage, probability, close_date) => {
    const [moved] = moveCard([deal], deal.id, stage, null, TODAY);
    expect(moved).toMatchObject({ stage, probability, close_date });
  },
);
