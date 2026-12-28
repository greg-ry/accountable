import type { ReactNode } from "react";
import type { Deal } from "../api/types";
import { formatDate, today } from "../ui/format";
import "./deals.css";
import { isLate } from "./stages";

/** Not a component, so that a table's search finds its text. */
export function closeDate(deal: Deal): ReactNode {
  const date = formatDate(deal.close_date);
  const late = isLate(deal, today());
  return (
    <span className={late ? "close-date late" : "close-date"}>
      {date}
      {late && ", late"}
    </span>
  );
}
