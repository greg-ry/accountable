import type { Audit } from "../api/types";
import { formatDateTimeInText, formatDay } from "./format";

/** Two facts for a record page's list of details. */
export function AddedBy({ record }: { record: Audit }) {
  return (
    <>
      <dt>Added</dt>
      <dd>
        {record.added_by}, {formatDay(record.added_at)}
      </dd>
      <dt>Last changed</dt>
      <dd>
        {record.changed_by},{" "}
        {formatDateTimeInText(record.changed_at, new Date())}
      </dd>
    </>
  );
}
