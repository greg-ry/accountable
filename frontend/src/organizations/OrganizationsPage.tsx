import { useState } from "react";
import { Link } from "react-router";
import { useOrganizations } from "../api/queries";
import type { Organization } from "../api/types";
import { DataTable, type Column } from "../ui/DataTable";
import { formatWebsite } from "../ui/format";
import { PageState } from "../ui/PageState";
import { DeleteOrganization } from "./DeleteOrganization";
import { OrganizationDialog } from "./OrganizationDialog";

const COLUMNS: Column<Organization>[] = [
  {
    id: "name",
    header: "Name",
    value: ({ name }) => name,
    cell: ({ id, name }) => <Link to={`/organizations/${id}`}>{name}</Link>,
  },
  {
    id: "website",
    header: "Website",
    value: ({ website }) => website && formatWebsite(website),
  },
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
