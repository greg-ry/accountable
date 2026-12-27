import { api } from "../api/client";
import { useChange } from "../api/queries";
import type { Organization, OrganizationInput } from "../api/types";
import { LONG_TEXT, REQUIRED_NAME, SHORT_TEXT } from "../ui/inputProps";
import { RecordDialog } from "../ui/RecordDialog";

/** Adds an organization, or edits the one it is given. */
export function OrganizationDialog({
  organization,
  onClose,
}: {
  organization?: Organization;
  onClose(): void;
}) {
  const change = useChange((input: OrganizationInput) =>
    organization
      ? api<Organization>("PUT", `/api/organizations/${organization.id}`, input)
      : api<Organization>("POST", "/api/organizations", input),
  );

  async function save(form: FormData) {
    // Each field is named as the API names it, which also trims and empties them.
    await change.mutateAsync(Object.fromEntries(form) as OrganizationInput);
  }

  return (
    <RecordDialog
      title={organization ? `Edit ${organization.name}` : "Add organization"}
      onSave={save}
      onClose={onClose}
    >
      <label className="wide">
        Name
        <input
          {...REQUIRED_NAME}
          name="name"
          defaultValue={organization?.name}
        />
      </label>
      <label>
        Website
        <input
          {...SHORT_TEXT}
          name="website"
          defaultValue={organization?.website ?? ""}
        />
      </label>
      <label>
        Industry
        <input
          {...SHORT_TEXT}
          name="industry"
          defaultValue={organization?.industry ?? ""}
        />
      </label>
      <label className="wide">
        Notes
        <textarea
          {...LONG_TEXT}
          name="notes"
          rows={4}
          defaultValue={organization?.notes ?? ""}
        />
      </label>
    </RecordDialog>
  );
}
