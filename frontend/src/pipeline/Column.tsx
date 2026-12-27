import { Droppable } from "@hello-pangea/dnd";
import type { CSSProperties } from "react";
import type { Deal, Stage } from "../api/types";
import { detailsOf, expectedRevenue } from "../deals/stages";
import { formatMoney } from "../ui/format";
import { totalValue } from "./board";
import { Card } from "./Card";

type ColumnProps = {
  stage: Stage;
  /** Those at this stage, in order. */
  deals: Deal[];
  onAdd(): void;
};

export function Column({ stage, deals, onAdd }: ColumnProps) {
  const headingId = `stage-${stage}`;
  const colors = {
    "--stage": `var(--stage-${stage}-head, var(--stage-${stage}))`,
    "--stage-ink": `var(--stage-${stage}-ink)`,
  } as CSSProperties;
  return (
    <section className="column" aria-labelledby={headingId}>
      <div className="stage-top">
        <div className="stage-head" style={colors}>
          <div className="stage-title">
            <h2 id={headingId}>{detailsOf(stage).label}</h2>
            <span>{deals.length}</span>
          </div>
          <p className="number stage-value">{formatMoney(totalValue(deals))}</p>
          <p className="number">
            {formatMoney(expectedRevenue(deals))} expected
          </p>
        </div>
      </div>
      <button type="button" className="outlined" onClick={onAdd}>
        Add deal
      </button>
      <Droppable droppableId={stage}>
        {(provided) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className="cards"
          >
            {deals.map((deal, index) => (
              <Card key={deal.id} deal={deal} index={index} />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  );
}
