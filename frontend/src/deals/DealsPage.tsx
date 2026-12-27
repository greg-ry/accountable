import { Link } from "react-router";
import { stages } from "../api/labels";
import { useDeals } from "../api/queries";
import type { Deal } from "../api/types";
import type { Column } from "../ui/DataTable";
import { formatMoney } from "../ui/format";
import { TablePage } from "../ui/TablePage";
import { closeDate } from "./closeDate";
import { DealDialog } from "./DealDialog";
import { DeleteDeal } from "./DeleteDeal";
import { StageName } from "./StageName";
import { detailsOf } from "./stages";

const COLUMNS: Column<Deal>[] = [
  {
    id: "name",
    header: "Name",
    value: ({ name }) => name,
    cell: ({ id, name }) => <Link to={`/deals/${id}`}>{name}</Link>,
  },
  {
    id: "organization",
    header: "Organization",
    value: ({ organization }) => organization?.name ?? null,
  },
  {
    id: "stage",
    header: "Stage",
    value: ({ stage }) => stages.indexOf(detailsOf(stage)),
    cell: ({ stage }) => <StageName stage={stage} />,
    searchText: ({ stage }) => detailsOf(stage).label,
  },
  {
    id: "value",
    header: "Value",
    value: ({ value }) => value,
    cell: ({ value }) => formatMoney(value),
    numeric: true,
  },
  {
    id: "probability",
    header: "Chance",
    value: ({ probability }) => probability,
    cell: ({ probability }) => `${probability}%`,
    numeric: true,
  },
  {
    id: "close_date",
    header: "Close date",
    value: ({ close_date }) => close_date,
    cell: closeDate,
  },
  {
    id: "added_by",
    header: "Added by",
    value: ({ added_by }) => added_by,
    cell: ({ added_by }) => <span className="soft">{added_by}</span>,
  },
];

export function DealsPage() {
  return (
    <TablePage
      title="Deals"
      records={useDeals()}
      columns={COLUMNS}
      addLabel="Add deal"
      emptyText="No deals yet. Add the first one."
      dialog={(deal, onClose) => <DealDialog deal={deal} onClose={onClose} />}
      deleteDialog={(deal, onClose) => (
        <DeleteDeal deal={deal} onClose={onClose} />
      )}
    />
  );
}
