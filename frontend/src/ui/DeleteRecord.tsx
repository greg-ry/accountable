import { api } from "../api/client";
import { DeleteDialog } from "./DeleteDialog";
import { useDelete } from "./useDelete";

/** Asks first, saying what happens to what is linked to the record at a path. */
export function DeleteRecord<Links>({
  path,
  name,
  consequence,
  listPage,
  onClose,
}: {
  path: string;
  name: string;
  consequence(links: Links): string;
  /** Where to go afterwards, when this is on the record's own page. */
  listPage?: string;
  onClose(): void;
}) {
  const remove = useDelete(path, listPage);
  return (
    <DeleteDialog
      name={name}
      consequence={async () =>
        consequence(await api<Links>("GET", `${path}/links`))
      }
      onDelete={remove}
      onClose={onClose}
    />
  );
}
