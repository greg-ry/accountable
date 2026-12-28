import { act, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useDeals } from "../api/queries";
import type { Deal, Stage } from "../api/types";
import { expectedRevenue } from "../deals/stages";
import { fleet } from "../testing/deals";
import { renderPiece } from "../testing/renderPage";
import { columnOf, moveCard } from "./board";
import { useMoveDeal } from "./useMoveDeal";

const TODAY = "2026-03-01";
const GONE = "This deal no longer exists.";
const BUSY = "Someone else was changing the same records. Try again.";

const start: Deal[] = [
  { ...fleet, id: 1, name: "A", stage: "new", value: 100, probability: 10 },
  { ...fleet, id: 2, name: "B", stage: "new", value: 200, probability: 10 },
];

/** Answers when told to, so that a test can look at the board before that. */
const server = {
  deals: start,
  loads: 0,
  sent: [] as unknown[],
  answers: [] as ((answer: unknown) => void)[],
};

let board: ReturnType<typeof useMoveDeal>;
function Board() {
  const current = useMoveDeal(useDeals().data);
  useEffect(() => {
    board = current;
  });
  return <p>{current.deals ? "Loaded" : "Loading"}</p>;
}

let setIsOpen: (isOpen: boolean) => void;
function Visits() {
  const [isOpen, setOpen] = useState(true);
  useEffect(() => {
    setIsOpen = setOpen;
  }, []);
  return isOpen ? <Board /> : <p>Elsewhere</p>;
}

const moveRoute = (id: number) => (body: object) => {
  server.sent.push({ id, ...body });
  return new Promise((resolve) => server.answers.push(resolve));
};

beforeEach(async () => {
  Object.assign(server, { deals: start, loads: 0, sent: [], answers: [] });
  renderPiece(<Visits />, {
    "GET /api/deals": () => {
      server.loads += 1;
      return server.deals;
    },
    "POST /api/deals/1/move": moveRoute(1),
    "POST /api/deals/2/move": moveRoute(2),
  });
  await screen.findByText("Loaded");
});

afterEach(() => {
  vi.useRealTimers();
});

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });

async function move(id: number, stage: Stage, beforeId: number | null = null) {
  board.move({ id, name: `Deal ${id}`, stage, beforeId, today: TODAY });
  await settle();
}

/** The server does the move, then says so. */
async function succeed(index: number, id: number, stage: Stage) {
  server.deals = moveCard(server.deals, id, stage, null, TODAY);
  server.answers[index](server.deals.find((deal) => deal.id === id));
  await settle();
}

async function refuse(index: number, status: number, detail: string) {
  server.answers[index](Response.json({ detail }, { status }));
  await settle();
}

const names = (stage: Stage) =>
  columnOf(board.deals!, stage).map(({ name }) => name);

it("moves the card before the server answers, and sends where and on what day", async () => {
  await move(1, "new", null);
  expect(names("new")).toEqual(["B", "A"]);
  expect(server.sent).toEqual([
    { id: 1, stage: "new", before_id: null, today: TODAY },
  ]);
  await succeed(0, 1, "new");
  await move(1, "new", 2);
  expect(names("new")).toEqual(["A", "B"]);
  expect(server.sent[1]).toMatchObject({ before_id: 2 });
});

it("sends two quick moves in turn, and the first answer keeps the second", async () => {
  await move(1, "proposal");
  await move(2, "negotiation");
  expect(server.sent).toHaveLength(1);

  await succeed(0, 1, "proposal");
  expect(server.sent).toHaveLength(2);
  // Not reloaded yet, as the second move is still waiting.
  expect(server.loads).toBe(1);
  expect([names("proposal"), names("negotiation")]).toEqual([["A"], ["B"]]);

  await succeed(1, 2, "negotiation");
  expect(server.loads).toBe(2);
  expect([names("proposal"), names("negotiation")]).toEqual([["A"], ["B"]]);
  expect(board.failed).toBeUndefined();
});

it("puts back only the card whose move failed while another waits, and says why", async () => {
  await move(1, "proposal");
  await move(2, "negotiation");
  await refuse(0, 409, BUSY);
  expect(server.loads).toBe(1);
  expect([names("new"), names("negotiation")]).toEqual([["A"], ["B"]]);
  expect(expectedRevenue(board.deals!)).toBe(160);
  expect(board.failed?.error.message).toBe(BUSY);

  await succeed(1, 2, "negotiation");
  expect([names("new"), names("negotiation")]).toEqual([["A"], ["B"]]);
  expect(board.failed?.error.message).toBe(BUSY);
});

it("names the deal of the latest move that failed", async () => {
  await move(1, "proposal");
  await move(2, "negotiation");
  await refuse(0, 409, BUSY);
  expect(board.failed?.name).toBe("Deal 1");
  await refuse(1, 404, GONE);
  expect(board.failed?.name).toBe("Deal 2");
  expect(board.failed?.error.message).toBe(GONE);
});

it("keeps a saved move when the next one fails, before the reload has come", async () => {
  await move(1, "proposal");
  await move(2, "negotiation");
  await succeed(0, 1, "proposal");
  server.deals = new Promise(() => {}) as never;
  await refuse(1, 409, BUSY);
  expect(server.loads).toBe(2);
  expect([names("proposal"), names("new")]).toEqual([["A"], ["B"]]);
});

it("sends a move made during a reload at once, and drops that reload's old list", async () => {
  await move(1, "proposal");
  let finishLoad!: (deals: Deal[]) => void;
  const afterFirst = moveCard(start, 1, "proposal", null, TODAY);
  server.deals = new Promise((resolve) => (finishLoad = resolve)) as never;
  server.answers[0](afterFirst[0]);
  await settle();
  expect(server.loads).toBe(2);

  await move(2, "negotiation");
  expect(server.sent).toHaveLength(2);
  // Another waits, so nothing has been reloaded since when the old list arrives.
  await move(1, "qualified");
  server.answers[1](start[1]);
  await settle();
  finishLoad(afterFirst);
  await settle();
  expect(server.loads).toBe(2);
  expect([names("qualified"), names("negotiation")]).toEqual([["A"], ["B"]]);
});

it("reloads after a failed move, so a deleted deal's card goes away", async () => {
  await move(1, "proposal");
  server.deals = [start[1]];
  await refuse(0, 404, GONE);
  expect(board.deals!.map(({ name }) => name)).toEqual(["B"]);
  expect(board.failed?.error.message).toBe(GONE);
});

it("takes the message away at the next move", async () => {
  await move(1, "proposal");
  await refuse(0, 409, BUSY);
  expect(board.failed).toBeTruthy();
  await move(1, "proposal");
  expect(board.failed).toBeUndefined();
});

it("shows what a teammate changed once the last move is saved", async () => {
  await move(1, "proposal");
  server.deals = start.map((deal) => ({ ...deal, name: `${deal.name} 2` }));
  await succeed(0, 1, "proposal");
  await vi.waitFor(() => expect(names("proposal")).toEqual(["A 2"]));
  expect(names("new")).toEqual(["B 2"]);
});

async function leave() {
  act(() => setIsOpen(false));
  await screen.findByText("Elsewhere");
}

async function comeBack() {
  act(() => setIsOpen(true));
  await screen.findByText("Loaded");
}

it("says on the way back that a move failed while the person was elsewhere", async () => {
  await move(1, "proposal");
  await leave();
  await refuse(0, 409, BUSY);
  await comeBack();
  expect(names("new")).toEqual(["A", "B"]);
  expect(board.failed?.error.message).toBe(BUSY);
});

it("says so however long the person was elsewhere", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await move(1, "proposal");
  await leave();
  await refuse(0, 409, BUSY);
  await act(() => vi.advanceTimersByTimeAsync(60 * 60 * 1000));
  await comeBack();
  expect(board.failed?.error.message).toBe(BUSY);
});

it("says so when the move fails after the person has come back", async () => {
  await move(1, "proposal");
  await leave();
  await comeBack();
  expect(names("proposal")).toEqual(["A"]);
  expect(board.failed).toBeUndefined();
  await refuse(0, 409, BUSY);
  expect(names("new")).toEqual(["A", "B"]);
  expect(board.failed?.error.message).toBe(BUSY);
});
