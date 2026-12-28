import { Link } from "react-router";
import type { Ref } from "../api/types";
import { NONE } from "./none";

/** For a list of details: the name of a linked record, leading to its page. */
export function RecordLink({
  section,
  record,
}: {
  section: "organizations" | "contacts" | "deals";
  record: Ref | null;
}) {
  if (!record) return NONE;
  return <Link to={`/${section}/${record.id}`}>{record.name}</Link>;
}
