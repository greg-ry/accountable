import type { ReactNode } from "react";
import { activityLabels } from "../api/labels";
import type { TimelineItem } from "../api/types";
import { detailsOf } from "../deals/stages";
import { formatDateTime } from "../ui/format";
import { LongText } from "../ui/LongText";
import { RecordLink } from "../ui/RecordLink";
import "./activities.css";
import { FollowUp } from "./FollowUp";

/** One thing that happened, for a list with the class "entries". */
export function TimelineEntry({
  item,
  showRecord = false,
  showFollowUp = true,
  children,
}: {
  item: TimelineItem;
  /** Links to the contact or deal it happened with. */
  showRecord?: boolean;
  showFollowUp?: boolean;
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
        <LongText
          label={`${activityLabels[item.activity.type]}: `}
          text={item.activity.description}
        />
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
        {showFollowUp && activity?.follow_up_on && (
          <>
            {". "}
            <FollowUp activity={activity} />
          </>
        )}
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
