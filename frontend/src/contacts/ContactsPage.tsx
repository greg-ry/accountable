import { useState } from "react";
import { Link } from "react-router";
import { statuses, statusLabels } from "../api/labels";
import { useContacts } from "../api/queries";
import type { Contact, Status } from "../api/types";
import type { Column } from "../ui/DataTable";
import { TablePage } from "../ui/TablePage";
import { ContactDialog } from "./ContactDialog";
import { DeleteContact } from "./DeleteContact";
import { EmailAddress } from "./EmailAddress";

const COLUMNS: Column<Contact>[] = [
  {
    id: "name",
    header: "Name",
    value: ({ name }) => name,
    cell: ({ id, name }) => <Link to={`/contacts/${id}`}>{name}</Link>,
  },
  {
    id: "organization",
    header: "Organization",
    value: ({ organization }) => organization?.name ?? null,
  },
  { id: "job_title", header: "Job title", value: (row) => row.job_title },
  {
    id: "email",
    header: "Email",
    value: ({ email }) => email,
    cell: ({ email }) => email && <EmailAddress email={email} />,
  },
  {
    id: "status",
    header: "Status",
    value: ({ status }) => statusLabels[status],
  },
  {
    id: "added_by",
    header: "Added by",
    value: ({ added_by }) => added_by,
    cell: ({ added_by }) => <span className="soft">{added_by}</span>,
  },
];

export function ContactsPage() {
  const [status, setStatus] = useState<Status | "">("");

  return (
    <TablePage
      title="Contacts"
      records={useContacts()}
      columns={COLUMNS}
      addLabel="Add contact"
      emptyText="No contacts yet. Add the first one."
      filter={{
        control: <StatusFilter status={status} onChange={setStatus} />,
        keeps: (contact) => status === "" || contact.status === status,
      }}
      dialog={(contact, onClose) => (
        <ContactDialog contact={contact} onClose={onClose} />
      )}
      deleteDialog={(contact, onClose) => (
        <DeleteContact contact={contact} onClose={onClose} />
      )}
    />
  );
}

function StatusFilter({
  status,
  onChange,
}: {
  status: Status | "";
  onChange(status: Status | ""): void;
}) {
  return (
    <label>
      Status{" "}
      <select
        value={status}
        onChange={(event) => onChange(event.target.value as Status | "")}
      >
        <option value="">All</option>
        {statuses.map((each) => (
          <option key={each} value={each}>
            {statusLabels[each]}
          </option>
        ))}
      </select>
    </label>
  );
}
