import type { Contact } from "../api/types";

export const ana: Contact = {
  id: 5,
  name: "Ana Silva",
  email: "ana@acme.com",
  phone: "555 0100",
  job_title: "Buyer",
  organization: { id: 7, name: "Acme" },
  status: "customer",
  added_by: "Bo Example",
  added_at: "2026-03-01T10:00:00Z",
  changed_by: "Cy Example",
  changed_at: "2026-03-02T10:00:00Z",
};

export const ben: Contact = {
  ...ana,
  id: 6,
  name: "Ben Okoro",
  email: null,
  phone: null,
  job_title: null,
  organization: null,
  status: "lead",
};
