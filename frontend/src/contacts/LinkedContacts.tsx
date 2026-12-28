import { useState } from "react";
import { useContacts } from "../api/queries";
import { LinkedList } from "../ui/LinkedList";
import { ContactDialog } from "./ContactDialog";

/** The contacts of an organization, for its page. */
export function LinkedContacts({ organizationId }: { organizationId: number }) {
  const { data: contacts, error } = useContacts();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <LinkedList
        title="Contacts"
        emptyText="No contacts yet."
        error={error}
        items={contacts
          ?.filter(({ organization }) => organization?.id === organizationId)
          .map(({ id, name, job_title }) => ({
            id,
            to: `/contacts/${id}`,
            name,
            detail: job_title ?? undefined,
          }))}
        addLabel="Add contact"
        onAdd={() => setAdding(true)}
      />
      {adding && (
        <ContactDialog
          organizationId={organizationId}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}
