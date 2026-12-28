import { useLayoutEffect, useRef, useState } from "react";
import { isOverdue, lateDate, useFollowUp } from "../activities/FollowUp";
import type { Activity } from "../api/types";
import { formatShortDate, today } from "../ui/format";
import { LongText } from "../ui/LongText";
import { RecordLink } from "../ui/RecordLink";

/** Everything still to do. */
export function FollowUps({ activities }: { activities: Activity[] }) {
  const { panel, noteFocus } = useKeepFocus(activities);
  const now = today();
  const overdue = activities.filter((activity) => isOverdue(activity, now));
  const upcoming = activities.filter((activity) => !isOverdue(activity, now));
  return (
    <section
      ref={panel}
      className="panel follow-ups"
      aria-labelledby="follow-ups"
      onFocus={noteFocus}
    >
      {/* Takes the keyboard once nothing is left to do. */}
      <h2 id="follow-ups" tabIndex={-1}>
        Follow-ups
      </h2>
      {activities.length === 0 && <p className="soft">No follow-ups to do.</p>}
      <Group title="Overdue" activities={overdue} />
      <Group title="Upcoming" activities={upcoming} />
    </section>
  );
}

/**
 * A follow-up marked done leaves the list, and takes the keyboard with it. This
 * gives the keyboard to the one now in its place, or else to the one before it.
 */
function useKeepFocus(activities: Activity[]) {
  const panel = useRef<HTMLElement>(null);
  const last = useRef<{ control: Element; above: Element[] }>(undefined);
  const rows = () => [...panel.current!.querySelectorAll("li")];

  useLayoutEffect(() => {
    if (!last.current || last.current.control.isConnected) return;
    // Not if the person has already moved on.
    if (document.activeElement === document.body) {
      const left = rows();
      // Others can have left the list at the same time.
      const place = last.current.above.filter((row) => row.isConnected).length;
      const row = left[Math.min(place, left.length - 1)];
      (row ?? panel.current!).querySelector<HTMLElement>("input, h2")!.focus();
    }
    last.current = undefined;
  }, [activities]);

  const noteFocus = ({ target }: { target: Element }) => {
    const place = rows().indexOf(target.closest("li")!);
    const above = rows().slice(0, Math.max(place, 0));
    last.current = { control: target, above };
  };
  return { panel, noteFocus };
}

const SHOWN_AT_FIRST = 5;

function Group({
  title,
  activities,
}: {
  title: string;
  activities: Activity[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const id = `follow-ups-${title}`;
  const count = activities.length;
  const shown = isOpen ? activities : activities.slice(0, SHOWN_AT_FIRST);
  if (count === 0) return null;
  return (
    <>
      <h3 id={id}>{title}</h3>
      <ul className="entries" aria-labelledby={id}>
        {shown.map((activity) => (
          <ToDo key={activity.id} activity={activity} />
        ))}
      </ul>
      {count > SHOWN_AT_FIRST && (
        <button
          type="button"
          className="quiet show-all"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? "Show fewer" : `Show all ${count}`} {title.toLowerCase()}
        </button>
      )}
    </>
  );
}

function ToDo({ activity }: { activity: Activity }) {
  const { current, saving, errorMessage, markDone } = useFollowUp(activity);
  const { description, deal, contact, follow_up_on } = current;
  if (!follow_up_on) return null;
  return (
    <li>
      <input
        type="checkbox"
        aria-label={`Done: ${description.slice(0, 100)}`}
        checked={current.done}
        // Not disabled, which would take the keyboard off it.
        aria-disabled={saving}
        onChange={(event) => markDone(event.target.checked)}
      />
      <LongText label="" text={description} />
      <p>
        <RecordLink
          section={deal ? "deals" : "contacts"}
          record={deal ?? contact}
        />
      </p>
      <DueDate date={follow_up_on} />
      {errorMessage && (
        <p role="alert" className="page-error">
          {errorMessage}
        </p>
      )}
    </li>
  );
}

function DueDate({ date }: { date: string }) {
  const now = today();
  const isLate = date < now;
  const text = date === now ? "Today" : formatShortDate(date, now);
  return (
    <time dateTime={date} className={isLate ? "late" : "soft"}>
      {isLate ? lateDate(date, now) : text}
    </time>
  );
}
