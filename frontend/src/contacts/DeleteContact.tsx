import type { Contact } from "../api/types";
import { DeleteRecord } from "../ui/DeleteRecord";

export function DeleteContact({
  contact: { id, name },
  listPage,
  onClose,
}: {
  contact: Contact;
  /** Where to go afterwards, when this is on the contact's own page. */
  listPage?: string;
  onClose(): void;
}) {
  return (
    <DeleteRecord
      path={`/api/contacts/${id}`}
      name={name}
      consequence={whatHappens}
      listPage={listPage}
      onClose={onClose}
    />
  );
}

type Links = { deals: number; activities: number };

function whatHappens({ deals, activities }: Links): string {
  const sentences = [
    deals &&
      `Their ${deals} ${deals === 1 ? "deal" : "deals"} will stay, without a contact.`,
    activities &&
      `Their ${activities} ${activities === 1 ? "activity" : "activities"} will be deleted.`,
  ].filter(Boolean);
  return sentences.join(" ") || "Nothing else is linked to them.";
}
