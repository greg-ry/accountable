// The words shown for the API's values. These are the only copies.
import type { ActivityType, Stage, Status } from "./types";

/** In board order, each with its usual chance of closing. */
export const stages: { id: Stage; label: string; probability: number }[] = [
  { id: "new", label: "New", probability: 10 },
  { id: "qualified", label: "Qualified", probability: 25 },
  { id: "proposal", label: "Proposal", probability: 50 },
  { id: "negotiation", label: "Negotiation", probability: 75 },
  { id: "won", label: "Won", probability: 100 },
  { id: "lost", label: "Lost", probability: 0 },
];

export const statusLabels: Record<Status, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export const statuses = Object.keys(statusLabels) as Status[];

export const activityLabels: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
};
