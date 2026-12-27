import { useState } from "react";
import { api } from "../api/client";
import { activityLabels } from "../api/labels";
import { useChange } from "../api/queries";
import type { Activity, ActivityChange, ActivityType } from "../api/types";
import { fromLocalInput, toLocalInput } from "../ui/format";
import { DATE_RANGE, REQUIRED_DESCRIPTION, TIME_RANGE } from "../ui/inputProps";
import { RecordDialog } from "../ui/RecordDialog";

/** Logs an activity on a contact or a deal, or edits the one it is given. */
export function ActivityDialog({
  activity,
  contactId = null,
  dealId = null,
  onClose,
}: {
  activity?: Activity;
  contactId?: number | null;
  dealId?: number | null;
  onClose(): void;
}) {
  const [firstTime] = useState(
    () => activity?.happened_at ?? new Date().toISOString(),
  );
  const [followUpOn, setFollowUpOn] = useState(activity?.follow_up_on ?? "");
  const [chosenDone, setChosenDone] = useState<boolean>();
  // Shows what the activity has, which may still be loading, until it is chosen.
  const done = chosenDone ?? activity?.done ?? false;

  const change = useChange((input: ActivityChange) =>
    activity
      ? api<Activity>("PUT", `/api/activities/${activity.id}`, input)
      : api<Activity>("POST", "/api/activities", {
          ...input,
          contact_id: contactId,
          deal_id: dealId,
        }),
  );

  async function save(form: FormData) {
    const time = String(form.get("happened_at"));
    await change.mutateAsync({
      type: form.get("type") as ActivityType,
      description: String(form.get("description")),
      // Not worked out again if it's the same: in autumn an hour comes twice.
      happened_at:
        time === toLocalInput(firstTime) ? firstTime : fromLocalInput(time),
      follow_up_on: followUpOn || null,
      // Only if it was chosen here, or an older one could undo a tick on the page.
      done: chosenDone,
    });
  }

  return (
    <RecordDialog
      title={activity ? "Edit activity" : "Log activity"}
      onSave={save}
      onClose={onClose}
    >
      <label>
        Type
        <select name="type" defaultValue={activity?.type}>
          {Object.entries(activityLabels).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        When it happened
        <input
          {...TIME_RANGE}
          type="datetime-local"
          className="number"
          name="happened_at"
          required
          defaultValue={toLocalInput(firstTime)}
        />
      </label>
      <label className="wide">
        Description
        <textarea
          {...REQUIRED_DESCRIPTION}
          name="description"
          rows={4}
          defaultValue={activity?.description}
        />
      </label>
      <label>
        Follow-up date
        <input
          {...DATE_RANGE}
          type="date"
          className="number"
          value={followUpOn}
          onChange={(event) => setFollowUpOn(event.target.value)}
        />
      </label>
      {followUpOn && (
        <label className="check">
          <input
            type="checkbox"
            checked={done}
            onChange={(event) => setChosenDone(event.target.checked)}
          />
          Follow-up done
        </label>
      )}
    </RecordDialog>
  );
}
