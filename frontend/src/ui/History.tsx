import { useId } from "react";
import { activityLabels, stages, statusLabels } from "../api/labels";
import { useRecord } from "../api/queries";
import type { ActivityType, HistoryEntry, Status } from "../api/types";
import {
  formatDate,
  formatDateTime,
  formatDateTimeInText,
  formatMoney,
} from "./format";
import { LongText } from "./LongText";
import { PageState } from "./PageState";
import "./ui.css";

export const fieldLabels: Record<string, string> = {
  name: "Name",
  website: "Website",
  industry: "Industry",
  notes: "Notes",
  email: "Email",
  phone: "Phone",
  job_title: "Job title",
  organization: "Organization",
  contact: "Contact",
  status: "Status",
  stage: "Stage",
  value: "Value",
  probability: "Chance of closing",
  close_date: "Close date",
  type: "Type",
  description: "Description",
  happened_at: "When it happened",
  follow_up_on: "Follow-up date",
  done: "Follow-up done",
};

const formats: Record<string, (value: unknown) => string> = {
  value: (value) => formatMoney(value as number),
  probability: (value) => `${value}%`,
  close_date: (value) => formatDate(value as string),
  follow_up_on: (value) => formatDate(value as string),
  happened_at: (value) => formatDateTimeInText(value as string, new Date()),
  stage: (value) => stages.find(({ id }) => id === value)!.label,
  status: (value) => statusLabels[value as Status],
  type: (value) => activityLabels[value as ActivityType],
  done: (value) => (value ? "yes" : "no"),
};

export function formatValue(field: string, value: unknown): string {
  if (value === null || value === "") return "none";
  return formats[field]?.(value) ?? String(value);
}

/** The history of the record at a path such as "/api/organizations/5". */
export function History({ path }: { path: string }) {
  const { data: entries, error } = useRecord<HistoryEntry[]>(`${path}/history`);
  const headingId = useId();
  // "organization", from "/api/organizations/5".
  const kind = path.split("/")[2].slice(0, -1);

  return (
    <section className="panel" aria-labelledby={headingId}>
      <h2 id={headingId}>History</h2>
      {(error || !entries) && (
        <PageState
          error={error}
          missingText={`This ${kind} no longer exists.`}
        />
      )}
      <ol className="entries">
        {entries?.map((entry) => (
          <Entry key={entry.id} entry={entry} kind={kind} />
        ))}
      </ol>
    </section>
  );
}

function Entry({ entry, kind }: { entry: HistoryEntry; kind: string }) {
  const did: Record<string, string> = {
    added: `added the ${kind}`,
    changed: `changed the ${kind}`,
    activity_added: "added an activity",
    activity_changed: "changed an activity",
    activity_deleted: "deleted an activity",
  };
  return (
    <li>
      <p>
        {entry.person} {did[entry.action]}
      </p>
      {entry.note && <p className="soft">{entry.note}</p>}
      {entry.changes.map((change) => (
        <Change key={change.field} {...change} />
      ))}
      <time className="soft" dateTime={entry.at}>
        {formatDateTime(entry.at, new Date())}
      </time>
    </li>
  );
}

// Longer than this, the old and new values run into each other in one sentence.
const LONGEST_IN_A_SENTENCE = 40;

function Change({ field, old, new: next }: HistoryEntry["changes"][number]) {
  const label = fieldLabels[field];
  const from = formatValue(field, old);
  const to = formatValue(field, next);
  const fitsASentence = [from, to].every(
    (value) => value.length <= LONGEST_IN_A_SENTENCE && !value.includes("\n"),
  );
  if (fitsASentence)
    return (
      <p className="soft">
        {label} from {from} to {to}
      </p>
    );
  return (
    <>
      <p className="soft">{label}</p>
      <LongText className="soft" label="From: " text={from} />
      <LongText className="soft" label="To: " text={to} />
    </>
  );
}
