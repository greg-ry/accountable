import { expect, it } from "vitest";
import { activityLabels, stages, statusLabels } from "./labels";

it("lists the stages in board order with their usual chance", () => {
  expect(stages).toEqual([
    { id: "new", label: "New", probability: 10 },
    { id: "qualified", label: "Qualified", probability: 25 },
    { id: "proposal", label: "Proposal", probability: 50 },
    { id: "negotiation", label: "Negotiation", probability: 75 },
    { id: "won", label: "Won", probability: 100 },
    { id: "lost", label: "Lost", probability: 0 },
  ]);
});

it("has words for every status and activity type", () => {
  expect(statusLabels).toEqual({
    lead: "Lead",
    qualified: "Qualified",
    customer: "Customer",
  });
  expect(activityLabels).toEqual({
    note: "Note",
    call: "Call",
    email: "Email",
  });
});
