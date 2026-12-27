import { api } from "../api/client";
import { useChange } from "../api/queries";
import { statuses, statusLabels } from "../api/labels";
import type { Contact, ContactInput } from "../api/types";
import { REQUIRED_NAME, SHORT_TEXT } from "../ui/inputProps";
import { LinkField, linkIn } from "../ui/LinkField";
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
      organization_id: linkIn(form, "organization"),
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
      <LinkField
        kind="organization"
        owner="contact"
        className="wide"
        chosen={contact ? contact.organization?.id : organizationId}
      />
    </RecordDialog>
  );
}
