import { TimelineEntry } from "../activities/TimelineEntry";
import type { TimelineItem } from "../api/types";

export function RecentActivity({ items }: { items: TimelineItem[] }) {
  return (
    <section className="panel" aria-labelledby="recent-activity">
      <h2 id="recent-activity">Recent activity</h2>
      {items.length === 0 && <p className="soft">Nothing has happened yet.</p>}
      <ol className="entries">
        {items.map((item) => (
          <TimelineEntry
            key={`${item.kind} ${item.kind === "stage" ? item.id : item.activity.id}`}
            item={item}
            showRecord
            // They have a list of their own beside this one.
            showFollowUp={false}
          />
        ))}
      </ol>
    </section>
  );
}
