import {
  DragDropContext,
  type DraggableLocation,
  type DragStart,
  type DragUpdate,
  type DropResult,
  type ResponderProvided,
} from "@hello-pangea/dnd";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { messageFor } from "../api/client";
import { stages } from "../api/labels";
import { useDeals } from "../api/queries";
import type { Deal, Stage } from "../api/types";
import { DealDialog } from "../deals/DealDialog";
import { detailsOf, expectedRevenue, isOpen } from "../deals/stages";
import { formatMoney, today } from "../ui/format";
import { PageState } from "../ui/PageState";
import { cardBelow, columnOf, totalValue } from "./board";
import { Column } from "./Column";
import "./pipeline.css";
import { useMoveDeal } from "./useMoveDeal";

export function PipelinePage() {
  const loaded = useDeals();
  const { deals, move, isSaving, failed } = useMoveDeal(loaded.data);
  // During a drag the cards stay as they were when it began, as the library can't
  // follow one that a reload adds, moves or takes away.
  const [heldDeals, setHeldDeals] = useState<Deal[]>();
  const [addingAt, setAddingAt] = useState<Stage>();
  const shown = heldDeals ?? deals;
  // If the reload fails as well, why the card went back is what matters.
  const error = failed?.error ?? loaded.error;

  // A card is drawn anew in another column, by its drop or by a refusal, and the
  // keyboard falls off it.
  const cardWithKeyboard = useRef<string>(undefined);
  useLayoutEffect(() => {
    const id = cardWithKeyboard.current;
    if (!id) return;
    // Not if the person has moved on to something else, such as the next drag.
    if (!heldDeals && document.activeElement === document.body)
      handleOf(id)?.focus();
    if (!isSaving && !heldDeals) cardWithKeyboard.current = undefined;
  });

  // The message lies over the page, so a card in focus may have to move out from
  // under it. Not during a drag, which has a scroll of its own.
  useEffect(() => {
    if (!error || heldDeals) return;
    const focused = document.querySelector(".board :focus");
    const message = document.querySelector(".board-message");
    if (!focused || !message) return;
    const box = focused.getBoundingClientRect();
    const over = message.getBoundingClientRect();
    if (box.top < over.bottom && box.bottom > over.top)
      focused.scrollIntoView({ block: "nearest" });
  }, [error, heldDeals]);

  const nameOf = (id: string) =>
    shown!.find((deal) => deal.id === Number(id))!.name;

  function sayLifted(
    { draggableId, source }: DragStart,
    { announce }: ResponderProvided,
  ) {
    announce(`Picked up ${nameOf(draggableId)}, ${placeOf(source)}.`);
  }

  function sayMoved(
    { draggableId, destination }: DragUpdate,
    { announce }: ResponderProvided,
  ) {
    const where = destination ? placeOf(destination) : "outside the columns";
    announce(`${nameOf(draggableId)} is ${where}.`);
  }

  function drop(
    { draggableId, source, destination }: DropResult,
    { announce }: ResponderProvided,
  ) {
    setHeldDeals(undefined);
    const name = nameOf(draggableId);
    if (!destination || placeOf(destination) === placeOf(source)) {
      announce(`${name} is back ${placeOf(source)}.`);
      return;
    }
    announce(`Dropped ${name} ${placeOf(destination)}.`);
    if (handleOf(draggableId)?.contains(document.activeElement))
      cardWithKeyboard.current = draggableId;
    const id = Number(draggableId);
    const stage = destination.droppableId as Stage;
    const beforeId = cardBelow(shown!, id, stage, destination.index);
    move({ id, name, stage, beforeId, today: today() });
  }

  return (
    <>
      <div className="page-head pipeline-head">
        <h1>Pipeline</h1>
        {shown && <Totals deals={shown.filter(({ stage }) => isOpen(stage))} />}
        {/* Not a refused move's error, which says nothing about this load. */}
        {!shown && (
          <PageState error={loaded.error} missingText="Page not found." />
        )}
      </div>
      {shown && (
        <DragDropContext
          onBeforeDragStart={() => setHeldDeals(shown)}
          onDragStart={sayLifted}
          onDragUpdate={sayMoved}
          onDragEnd={drop}
        >
          <div className="board">
            {stages.map(({ id }) => (
              <Column
                key={id}
                stage={id}
                deals={columnOf(shown, id)}
                onAdd={() => setAddingAt(id)}
              />
            ))}
          </div>
        </DragDropContext>
      )}
      {shown && error && (
        <p role="alert" className="page-error board-message">
          {failed && (
            <>
              <span className="failed-name">{failed.name}</span>
              {" wasn't moved. "}
            </>
          )}
          {messageFor(error)}
        </p>
      )}
      {addingAt && (
        <DealDialog stage={addingAt} onClose={() => setAddingAt(undefined)} />
      )}
    </>
  );
}

/** A card as the drag and drop library marks it. */
const handleOf = (id: string) =>
  document.querySelector<HTMLElement>(
    `[data-rfd-drag-handle-draggable-id="${id}"]`,
  );

/** For screen readers, such as "at place 2 in Negotiation". */
const placeOf = ({ droppableId, index }: DraggableLocation) =>
  `at place ${index + 1} in ${detailsOf(droppableId as Stage).label}`;

function Totals({ deals }: { deals: Deal[] }) {
  return (
    <dl className="totals">
      <div>
        <dt>Open deals</dt>
        <dd className="number">{deals.length}</dd>
      </div>
      <div>
        <dt>Value</dt>
        <dd className="number">{formatMoney(totalValue(deals))}</dd>
      </div>
      <div>
        <dt>Expected revenue</dt>
        <dd className="number">{formatMoney(expectedRevenue(deals))}</dd>
      </div>
    </dl>
  );
}
