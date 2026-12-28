import type { Dashboard } from "../api/types";
import { formatMoney } from "../ui/format";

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
        <p className="number open-value">{formatMoney(value)}</p>
        <p className="soft">
          in {deals} open {deals === 1 ? "deal" : "deals"}
        </p>
      </section>
      <section aria-labelledby="expected-revenue">
        <h2 id="expected-revenue">Expected revenue</h2>
        <p className="number expected-value">{formatMoney(expected)}</p>
        <p className="soft">value times chance of closing</p>
      </section>
    </div>
  );
}
