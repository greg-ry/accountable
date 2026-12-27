import { Draggable } from "@hello-pangea/dnd";
import type { Deal } from "../api/types";
import { isLate, isOpen } from "../deals/stages";
import { formatMoney, formatShortDate, today } from "../ui/format";
import { RecordLink } from "../ui/RecordLink";

export function Card({ deal, index }: { deal: Deal; index: number }) {
  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(provided, { isDragging, isDropAnimating }) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          // Not the library's button, which can't hold a link.
          role="group"
          aria-label={deal.name}
          className="card-place"
        >
          {/* The library moves the outer one, so the tilt has to be on this one. */}
          <div
            className={isDragging && !isDropAnimating ? "card lifted" : "card"}
          >
            <RecordLink section="deals" record={deal} />
            {deal.organization && (
              <p className="soft">{deal.organization.name}</p>
            )}
            <p className="card-money number">
              <b>{formatMoney(deal.value)}</b>
              <span>{deal.probability}%</span>
            </p>
            <Closing deal={deal} />
          </div>
        </div>
      )}
    </Draggable>
  );
}

function Closing({ deal }: { deal: Deal }) {
  const now = today();
  const date = formatShortDate(deal.close_date, now);
  if (isLate(deal, now)) return <p className="late">Late, was due {date}</p>;
  return (
    <p className="soft">
      {isOpen(deal.stage) ? "Closes" : "Closed"} {date}
    </p>
  );
}
