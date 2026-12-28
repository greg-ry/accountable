// What the API sends and accepts. Times are ISO with an offset, dates are YYYY-MM-DD.

export type Stage =
  "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type Status = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";

export type Ref = { id: number; name: string };

export type Audit = {
  added_by: string;
  added_at: string;
  changed_by: string;
  changed_at: string;
};

export type OrganizationInput = {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
};
export type Organization = { id: number } & OrganizationInput & Audit;

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization: Ref | null;
  status: Status;
} & Audit;
export type ContactInput = {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: Status;
};

export type Deal = {
  id: number;
  name: string;
  organization: Ref | null;
  contact: Ref | null;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string;
  position: number;
} & Audit;
export type DealInput = {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value: number;
  /** Null means the stage's usual one. */
  probability: number | null;
  close_date: string;
};

export type Activity = {
  id: number;
  type: ActivityType;
  contact: Ref | null;
  deal: Ref | null;
  description: string;
  happened_at: string;
  follow_up_on: string | null;
  done: boolean;
} & Audit;
export type ActivityInput = {
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  happened_at: string;
  follow_up_on: string | null;
  /** Without it, a new activity is not done, and a saved one keeps what it has. */
  done?: boolean;
};
export type ActivityChange = Omit<ActivityInput, "contact_id" | "deal_id">;

export type HistoryValue = string | number | boolean | null;
export type HistoryEntry = {
  id: number;
  at: string;
  person: string;
  action: string;
  note: string | null;
  changes: { field: string; old: HistoryValue; new: HistoryValue }[];
};

export type TimelineItem =
  | { kind: "activity"; at: string; activity: Activity }
  | {
      kind: "stage";
      id: number;
      at: string;
      person: string;
      deal: Ref;
      from_stage: Stage;
      to_stage: Stage;
    };

export type Dashboard = {
  /** The last 12 months, such as "2026-01", oldest first. */
  months: { month: string; deals_won: number; revenue_won: number }[];
  open: { deals: number; value: number; expected: number };
  /** The four open stages. */
  stages: { stage: Stage; deals: number; value: number; expected: number }[];
  /** New to Won. */
  funnel: { stage: Stage; deals: number; value: number }[];
  /** The newest 10. */
  recent: TimelineItem[];
  /** All that aren't done, earliest first. */
  follow_ups: Activity[];
};

export type SearchResult = {
  kind: "organization" | "contact" | "deal";
  id: number;
  name: string;
  detail: string | null;
};
