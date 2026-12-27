import { Link } from "react-router";
import { useOrganizations } from "../api/queries";
import type { Organization } from "../api/types";
import { Address } from "../ui/Address";
import type { Column } from "../ui/DataTable";
import { formatWebsite } from "../ui/format";
import { TablePage } from "../ui/TablePage";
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
    cell: ({ website }) =>
      website && <Address>{formatWebsite(website)}</Address>,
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
  return (
    <TablePage
      title="Organizations"
      records={useOrganizations()}
      columns={COLUMNS}
      addLabel="Add organization"
      emptyText="No organizations yet. Add the first one."
      dialog={(organization, onClose) => (
        <OrganizationDialog organization={organization} onClose={onClose} />
      )}
      deleteDialog={(organization, onClose) => (
        <DeleteOrganization organization={organization} onClose={onClose} />
      )}
    />
  );
}
