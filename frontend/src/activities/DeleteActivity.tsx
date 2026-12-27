import { activityLabels } from "../api/labels";
import type { Activity } from "../api/types";
import { DeleteDialog } from "../ui/DeleteDialog";
import { useDelete } from "../ui/useDelete";

export function DeleteActivity({
  activity,
  onDeleted,
  onClose,
}: {
  activity: Activity;
  /** Places the keyboard. */
  onDeleted(): void;
  onClose(): void;
}) {
  const remove = useDelete(`/api/activities/${activity.id}`);
  return (
    <DeleteDialog
      name="this activity"
      consequence={async () => whatHappens(activity)}
      onDelete={remove}
      onDeleted={onDeleted}
      onClose={onClose}
    />
  );
}

function whatHappens({ type, contact, deal }: Activity): string {
  const stays = deal ? `deal ${deal.name}` : `contact ${contact!.name}`;
  return `This ${activityLabels[type].toLowerCase()} will be deleted. The ${stays} will stay.`;
}
