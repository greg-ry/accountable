import type { CSSProperties } from "react";
import type { Dashboard } from "../api/types";
import { detailsOf } from "../deals/stages";
import { formatMoney } from "../ui/format";

/** How much of the value of all deals got as far as each stage. */
export function Funnel({ stages }: { stages: Dashboard["funnel"] }) {
  const all = stages[0].value;
  // With no value at all there is nothing to divide by.
  const shares = stages.map(({ value }) => (all ? value / all : 0));
  return (
    <section aria-labelledby="funnel">
      <h2 id="funnel">Value reaching each stage</h2>
      {stages[0].deals === 0 ? (
        <p className="soft">No deals yet.</p>
      ) : (
        <ol className="funnel">
          {stages.map(({ stage, value }, place) => {
            const shape = {
              "--stage": `var(--stage-${stage})`,
              "--share": shares[place],
              "--next": shares[place + 1],
            } as CSSProperties;
            return (
              <li key={stage}>
                <div className="funnel-shape" style={shape}>
                  <div className="funnel-bar" />
                  {place < stages.length - 1 && (
                    <div className="funnel-slope" />
                  )}
                </div>
                <h3>{detailsOf(stage).label}</h3>
                <p className="number">{formatMoney(value)}</p>
                <p className="soft">
                  {place === 0
                    ? "All deals"
                    : `${percent(shares[place])} of New`}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

const percent = (share: number) =>
  share > 0 && share < 0.01 ? "under 1%" : `${Math.round(share * 100)}%`;
