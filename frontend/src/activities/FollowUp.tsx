import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../api/client";
import { useChange } from "../api/queries";
import type { Activity } from "../api/types";
import { daysBetween, formatShortDate, today } from "../ui/format";
import { useSaving } from "../ui/useSaving";
import "./activities.css";

export const isOverdue = (
  { follow_up_on, done }: Activity,
  today: string,
): boolean => !done && follow_up_on !== null && follow_up_on < today;

/** Such as "Mar 6, 4 days late". */
export function lateDate(date: string, now: string): string {
  const days = daysBetween(date, now);
  return `${formatShortDate(date, now)}, ${days} ${days === 1 ? "day" : "days"} late`;
}

/** The activity as its box shows it, which can be ahead of what has loaded. */
export function useFollowUp(activity: Activity) {
  // What to show in place of an activity, until that one has loaded again.
  const [shown, setShown] = useState({ insteadOf: activity, activity });
  const current = shown.insteadOf === activity ? shown.activity : activity;
  const show = (next: Activity) =>
    setShown({ insteadOf: activity, activity: next });

  const queryClient = useQueryClient();
  const change = useChange(async (done: boolean) =>
    // The answer can differ from what was asked, if a teammate removed the date.
    show(
      await api<Activity>("PUT", `/api/activities/${activity.id}/done`, {
        done,
      }),
    ),
  );
  const { saving, errorMessage, save } = useSaving(() => {});

  const markDone = (done: boolean) =>
    save(async () => {
      show({ ...current, done });
      try {
        await change.mutateAsync(done);
      } catch (error) {
        show(current);
        // It may have been saved, with only the answer lost.
        void queryClient.invalidateQueries();
        throw error;
      }
    });

  const isNotSaved = errorMessage && current.done !== change.variables;

  return {
    current,
    saving,
    errorMessage: isNotSaved ? errorMessage : "",
    markDone,
  };
}

/** An activity's follow-up date, with a box to mark it done. Nothing without a date. */
export function FollowUp({ activity }: { activity: Activity }) {
  const { current, saving, errorMessage, markDone } = useFollowUp(activity);
  if (!current.follow_up_on) return null;
  return (
    <>
      <label className="follow-up">
        <input
          type="checkbox"
          checked={current.done}
          // Not disabled, which would take the keyboard off it.
          aria-disabled={saving}
          onChange={(event) => markDone(event.target.checked)}
        />{" "}
        <FollowUpText activity={current} date={current.follow_up_on} />
      </label>
      {errorMessage && (
        <p role="alert" className="page-error">
          {errorMessage}
        </p>
      )}
    </>
  );
}

function FollowUpText({
  activity,
  date,
}: {
  activity: Activity;
  date: string;
}) {
  const now = today();
  const shortDate = formatShortDate(date, now);
  if (activity.done) return <span>Follow-up {shortDate}, done</span>;
  if (date === now) return <span>Follow up today</span>;
  if (!isOverdue(activity, now)) return <span>Follow up {shortDate}</span>;
  return <span className="late">Follow up {lateDate(date, now)}</span>;
}
