import { api } from "../api/client";
import { useChange, useOrganizations } from "../api/queries";
import { statuses, statusLabels } from "../api/labels";
import type { Contact, ContactInput } from "../api/types";
import { REQUIRED_NAME, SHORT_TEXT } from "../ui/inputProps";
import { RecordDialog } from "../ui/RecordDialog";

/** Adds a contact, or edits the one it is given. */
export function ContactDialog({
  contact,
  organizationId,
  onClose,
}: {
  contact?: Contact;
  /** Chosen to begin with for a new contact. */
  organizationId?: number;
  onClose(): void;
}) {
  const change = useChange((input: ContactInput) =>
    contact
      ? api<Contact>("PUT", `/api/contacts/${contact.id}`, input)
      : api<Contact>("POST", "/api/contacts", input),
  );

  async function save(form: FormData) {
    // Each field is named as the API names it, which also trims and empties the text.
    await change.mutateAsync({
      ...(Object.fromEntries(form) as unknown as ContactInput),
      organization_id: Number(form.get("organization_id")) || null,
    });
  }

  return (
    <RecordDialog
      title={contact ? `Edit ${contact.name}` : "Add contact"}
      onSave={save}
      onClose={onClose}
    >
      <label className="wide">
        Name
        <input {...REQUIRED_NAME} name="name" defaultValue={contact?.name} />
      </label>
      <label>
        Email
        {/* Not type="email": the app says what is wrong with an address. */}
        <input
          {...SHORT_TEXT}
          inputMode="email"
          name="email"
          defaultValue={contact?.email ?? ""}
        />
      </label>
      <label>
        Phone
        <input
          {...SHORT_TEXT}
          inputMode="tel"
          name="phone"
          defaultValue={contact?.phone ?? ""}
        />
      </label>
      <label>
        Job title
        <input
          {...SHORT_TEXT}
          name="job_title"
          defaultValue={contact?.job_title ?? ""}
        />
      </label>
      <label>
        Status
        <select name="status" defaultValue={contact?.status ?? "lead"}>
          {statuses.map((status) => (
            <option key={status} value={status}>
              {statusLabels[status]}
            </option>
          ))}
        </select>
      </label>
      <OrganizationField
        chosen={contact ? contact.organization?.id : organizationId}
      />
    </RecordDialog>
  );
}

function OrganizationField({ chosen }: { chosen?: number }) {
  const { data: organizations, error, isFetching } = useOrganizations();
  // A list loaded earlier can lack the chosen one, and the select would then say none.
  const isMissing =
    chosen !== undefined && !organizations?.some(({ id }) => id === chosen);

  if (!organizations || (isMissing && (isFetching || error)))
    return (
      <div className="wide">
        {/* Saved as it is, as there is no list to choose from. */}
        <input type="hidden" name="organization_id" value={chosen ?? ""} />
        {error ? (
          <p role="alert">
            Organizations can't be loaded, so this contact's organization stays
            as it is.
          </p>
        ) : (
          <p role="status">Loading organizations…</p>
        )}
      </div>
    );

  return (
    <label className="wide">
      Organization
      <select name="organization_id" defaultValue={chosen ?? ""}>
        <option value="">None</option>
        {[...organizations]
          .sort((a, b) => a.name.localeCompare(b.name, "en"))
          .map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
      </select>
    </label>
  );
}
