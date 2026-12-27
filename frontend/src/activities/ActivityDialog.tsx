import { useState } from "react";
import { api } from "../api/client";
import { activityLabels } from "../api/labels";
import { useChange } from "../api/queries";
import type { Activity, ActivityChange, ActivityType } from "../api/types";
import { fromLocalInput, toLocalInput } from "../ui/format";
import { REQUIRED_DESCRIPTION } from "../ui/inputProps";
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
  // Until it is chosen here, what the activity has, which may still be loading.
  const [chosenDone, setChosenDone] = useState<boolean>();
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
      done: done && followUpOn !== "",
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
