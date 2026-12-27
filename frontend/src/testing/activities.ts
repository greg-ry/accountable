import type { Activity, TimelineItem } from "../api/types";

/** On a deal, with a follow-up to do. */
export const call: Activity = {
  id: 1,
  type: "call",
  contact: null,
  deal: { id: 3, name: "Fleet tracking" },
  description: "Agreed the price",
  happened_at: "2026-03-03T15:10:00Z",
  follow_up_on: "2026-03-06",
  done: false,
  added_by: "Bo Example",
  added_at: "2026-03-03T15:12:00Z",
  changed_by: "Cy Example",
  changed_at: "2026-03-04T10:00:00Z",
};

/** On a contact, with no follow-up. */
export const note: Activity = {
  ...call,
  id: 2,
  type: "note",
  contact: { id: 5, name: "Ana Silva" },
  deal: null,
  description: "Prefers email",
  follow_up_on: null,
};

export const itemOf = (activity: Activity): TimelineItem => ({
  kind: "activity",
  at: activity.happened_at,
  activity,
});

/** With the same id as the call, as the two are numbered apart. */
export const move: TimelineItem = {
  kind: "stage",
  id: 1,
  at: "2026-03-05T09:00:00Z",
  person: "Ada Example",
  deal: { id: 3, name: "Fleet tracking" },
  from_stage: "proposal",
  to_stage: "negotiation",
};
