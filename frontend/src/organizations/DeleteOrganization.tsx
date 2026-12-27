import { api } from "../api/client";
import type { Organization } from "../api/types";
import { DeleteDialog } from "../ui/DeleteDialog";
import { useDelete } from "../ui/useDelete";

export function DeleteOrganization({
  organization: { id, name },
  listPage,
  onClose,
}: {
  organization: Organization;
  /** Where to go afterwards, when this is on the organization's own page. */
  listPage?: string;
  onClose(): void;
}) {
  const path = `/api/organizations/${id}`;
  const remove = useDelete(path, listPage);
  return (
    <DeleteDialog
      name={name}
      consequence={async () =>
        whatStays(await api<Links>("GET", `${path}/links`))
      }
      onDelete={remove}
      onClose={onClose}
    />
  );
}

type Links = { contacts: number; deals: number };

function whatStays({ contacts, deals }: Links): string {
  const linked = [
    contacts && `${contacts} ${contacts === 1 ? "contact" : "contacts"}`,
    deals && `${deals} ${deals === 1 ? "deal" : "deals"}`,
  ].filter(Boolean);
  if (linked.length === 0) return "Nothing else is linked to it.";
  return `Its ${linked.join(" and ")} will stay, without an organization.`;
}
