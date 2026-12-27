import { useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client";
import { useChange, useOrganizations } from "../api/queries";
import type { Organization } from "../api/types";
import { DataTable, type Column } from "../ui/DataTable";
import { DeleteDialog } from "../ui/DeleteDialog";
import { PageState } from "../ui/PageState";
import { OrganizationDialog } from "./OrganizationDialog";

const COLUMNS: Column<Organization>[] = [
  {
    id: "name",
    header: "Name",
    value: ({ name }) => name,
    cell: ({ id, name }) => <Link to={`/organizations/${id}`}>{name}</Link>,
  },
  { id: "website", header: "Website", value: ({ website }) => website },
  { id: "industry", header: "Industry", value: ({ industry }) => industry },
  {
    id: "added_by",
    header: "Added by",
    value: ({ added_by }) => added_by,
    cell: ({ added_by }) => <span className="soft">{added_by}</span>,
  },
];

export function OrganizationsPage() {
  const { data: organizations, error } = useOrganizations();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Organization>();
  const [deleting, setDeleting] = useState<Organization>();

  return (
    <>
      <h1>Organizations</h1>
      <div className="panel">
        {/* Also above a table that couldn't be reloaded, which may be out of date. */}
        {(error || !organizations) && (
          <PageState error={error} missingText="Page not found." />
        )}
        {organizations && (
          <DataTable
            label="Organizations"
            rows={organizations}
            columns={COLUMNS}
            addLabel="Add organization"
            onAdd={() => setAdding(true)}
            onEdit={(row) => setEditing(row)}
            onDelete={(row) => setDeleting(row)}
            nameOf={({ name }) => name}
            emptyText="No organizations yet. Add the first one."
          />
        )}
      </div>
      {adding && <OrganizationDialog onClose={() => setAdding(false)} />}
      {editing && (
        <OrganizationDialog
          organization={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {deleting && (
        <DeleteOrganization
          organization={deleting}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </>
  );
}

function DeleteOrganization({
  organization: { id, name },
  onClose,
}: {
  organization: Organization;
  onClose(): void;
}) {
  const path = `/api/organizations/${id}`;
  const remove = useChange(() => api<void>("DELETE", path));
  return (
    <DeleteDialog
      name={name}
      consequence={async () =>
        whatStays(await api<Links>("GET", `${path}/links`))
      }
      onDelete={() => remove.mutateAsync(undefined)}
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
