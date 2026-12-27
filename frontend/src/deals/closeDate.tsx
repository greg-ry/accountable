import type { ReactNode } from "react";
import type { Deal } from "../api/types";
import { formatDate, today } from "../ui/format";
import "./deals.css";
import { isLate } from "./stages";

/** Not a component, so that a table's search finds its text. */
export function closeDate(deal: Deal): ReactNode {
  const date = formatDate(deal.close_date);
  return isLate(deal, today()) ? (
    <span className="late">{date}, late</span>
  ) : (
    date
  );
}
