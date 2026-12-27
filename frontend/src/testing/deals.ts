import type { Deal } from "../api/types";

export const fleet: Deal = {
  id: 3,
  name: "Fleet tracking",
  organization: { id: 7, name: "Acme" },
  contact: { id: 5, name: "Ana Silva" },
  stage: "proposal",
  value: 124000,
  probability: 50,
  close_date: "2026-03-24",
  position: 0,
  added_by: "Bo Example",
  added_at: "2026-02-01T10:00:00Z",
  changed_by: "Cy Example",
  changed_at: "2026-02-02T10:00:00Z",
};

export const training: Deal = {
  ...fleet,
  id: 4,
  name: "Safety training",
  organization: null,
  contact: null,
  stage: "won",
  value: 27500,
  probability: 100,
  close_date: "2026-02-10",
};
