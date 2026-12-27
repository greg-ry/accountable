import { useState, type ReactNode } from "react";
import { activityLabels } from "../api/labels";
import type { Activity, TimelineItem } from "../api/types";
import { detailsOf } from "../deals/stages";
import { formatDateTime } from "../ui/format";
import { RecordLink } from "../ui/RecordLink";
import "./activities.css";
import { FollowUp } from "./FollowUp";

/** One thing that happened, for a list with the class "entries". */
export function TimelineEntry({
  item,
  showRecord = false,
  children,
}: {
  item: TimelineItem;
  /** Links to the contact or deal it happened with. */
  showRecord?: boolean;
  /** Buttons to change it with. */
  children?: ReactNode;
}) {
  const activity = item.kind === "activity" ? item.activity : null;
  return (
    <li>
      {item.kind === "stage" ? (
        <p className="move">
          Moved from {detailsOf(item.from_stage).label} to{" "}
          {detailsOf(item.to_stage).label}
        </p>
      ) : (
        <Description activity={item.activity} />
      )}
      <time className="soft" dateTime={item.at}>
        {formatDateTime(item.at, new Date())}
      </time>
      <div className="entry-details soft">
        By {item.kind === "stage" ? item.person : item.activity.added_by}
        {showRecord && (
          <>
            , for <ItemRecord item={item} />
          </>
        )}
        {activity?.follow_up_on && ". "}
        {activity && <FollowUp activity={activity} />}
      </div>
      {children}
    </li>
  );
}

function ItemRecord({ item }: { item: TimelineItem }) {
  const { deal } = item.kind === "stage" ? item : item.activity;
  if (deal) return <RecordLink section="deals" record={deal} />;
  const contact = item.kind === "activity" ? item.activity.contact : null;
  return <RecordLink section="contacts" record={contact} />;
}

function Description({
  activity: { type, description },
}: {
  activity: Activity;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const start = startOf(description);
  const isLong = start !== description;
  return (
    <>
      <p className="lines">
        {activityLabels[type]}: {isLong && !isOpen ? `${start}…` : description}
      </p>
      {isLong && (
        <button
          type="button"
          className="quiet show-more"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? "Show less" : "Show more"}
        </button>
      )}
    </>
  );
}

/** At most 5 lines and 300 characters, cut at a word, or inside a very long one. */
function startOf(text: string): string {
  const lines = text.split("\n").slice(0, 5).join("\n");
  const [start] = /^.{1,300}(?!\S)/su.exec(lines) ?? /^.{0,300}/su.exec(lines)!;
  return start;
}
