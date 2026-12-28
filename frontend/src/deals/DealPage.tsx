import { Timeline } from "../activities/Timeline";
import type { Deal } from "../api/types";
import { formatMoney } from "../ui/format";
import { RecordLink } from "../ui/RecordLink";
import { RecordPage } from "../ui/RecordPage";
import { closeDate } from "./closeDate";
import { DealDialog } from "./DealDialog";
import { DeleteDeal } from "./DeleteDeal";
import { StageName } from "./StageName";

export function DealPage() {
  return (
    <RecordPage<Deal>
      section="deals"
      facts={(deal) => <Facts deal={deal} />}
      linked={({ id }) => <Timeline path={`/api/deals/${id}`} />}
      dialog={(deal, onClose) => <DealDialog deal={deal} onClose={onClose} />}
      deleteDialog={(deal, listPage, onClose) => (
        <DeleteDeal deal={deal} listPage={listPage} onClose={onClose} />
      )}
    />
  );
}

function Facts({ deal }: { deal: Deal }) {
  return (
    <>
      <dt>Stage</dt>
      <dd>
        <StageName stage={deal.stage} />
      </dd>
      <dt>Value</dt>
      <dd className="number">{formatMoney(deal.value)}</dd>
      <dt>Chance of closing</dt>
      <dd className="number">{deal.probability}%</dd>
      <dt>Close date</dt>
      <dd>{closeDate(deal)}</dd>
      <dt>Organization</dt>
      <dd>
        <RecordLink section="organizations" record={deal.organization} />
      </dd>
      <dt>Contact</dt>
      <dd>
        <RecordLink section="contacts" record={deal.contact} />
      </dd>
    </>
  );
}
