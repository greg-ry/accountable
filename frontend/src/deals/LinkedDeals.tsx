import { useState } from "react";
import { useDeals } from "../api/queries";
import type { Deal } from "../api/types";
import { formatMoney } from "../ui/format";
import { LinkedList } from "../ui/LinkedList";
import { DealDialog } from "./DealDialog";
import { detailsOf } from "./stages";

/** The deals of an organization or a contact, for its page. */
export function LinkedDeals({
  isLinked,
  organizationId,
  contactId,
}: {
  isLinked(deal: Deal): boolean;
  /** Chosen to begin with for a deal added here. */
  organizationId?: number;
  contactId?: number;
}) {
  const { data: deals, error } = useDeals();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <LinkedList
        title="Deals"
        emptyText="No deals yet."
        error={error}
        items={deals?.filter(isLinked).map(({ id, name, stage, value }) => ({
          id,
          to: `/deals/${id}`,
          name,
          detail: (
            <>
              {detailsOf(stage).label},{" "}
              <span className="number">{formatMoney(value)}</span>
            </>
          ),
        }))}
        addLabel="Add deal"
        onAdd={() => setAdding(true)}
      />
      {adding && (
        <DealDialog
          organizationId={organizationId}
          contactId={contactId}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}
