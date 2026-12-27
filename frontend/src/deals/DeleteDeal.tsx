import type { Deal } from "../api/types";
import { DeleteRecord } from "../ui/DeleteRecord";

export function DeleteDeal({
  deal: { id, name },
  listPage,
  onClose,
}: {
  deal: Deal;
  /** Where to go afterwards, when this is on the deal's own page. */
  listPage?: string;
  onClose(): void;
}) {
  return (
    <DeleteRecord
      path={`/api/deals/${id}`}
      name={name}
      consequence={whatHappens}
      listPage={listPage}
      onClose={onClose}
    />
  );
}

function whatHappens({ activities }: { activities: number }): string {
  if (activities === 0) return "Nothing else is linked to it.";
  return `Its ${activities} ${activities === 1 ? "activity" : "activities"} will be deleted.`;
}
