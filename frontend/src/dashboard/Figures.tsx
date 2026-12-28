import type { CSSProperties } from "react";
import type { Dashboard } from "../api/types";
import { formatMoney } from "../ui/format";

/** An amount in the size its place gives, or smaller if it is long, as it never breaks. */
export function Amount({
  dollars,
  className = "",
}: {
  dollars: number;
  className?: string;
}) {
  const text = formatMoney(dollars);
  const length = { "--length": text.length } as CSSProperties;
  return (
    <p className={`number amount ${className}`} style={length}>
      {text}
    </p>
  );
}

/** The two totals of the open deals. */
export function Figures({
  open: { deals, value, expected },
}: {
  open: Dashboard["open"];
}) {
  return (
    <div className="figures">
      <section aria-labelledby="open-pipeline">
        <h2 id="open-pipeline">Open pipeline</h2>
        <Amount dollars={value} className="open-value" />
        <p className="soft">
          in {deals} open {deals === 1 ? "deal" : "deals"}
        </p>
      </section>
      <section aria-labelledby="expected-revenue">
        <h2 id="expected-revenue">Expected revenue</h2>
        <Amount dollars={expected} className="expected-value" />
        <p className="soft">value times chance of closing</p>
      </section>
    </div>
  );
}
