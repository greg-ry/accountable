import {
  createContext,
  useContext,
  useId,
  useState,
  type ReactElement,
} from "react";
import { createPortal } from "react-dom";
import {
  ResponsiveContainer,
  type TooltipContentProps,
  type XAxisTickContentProps,
} from "recharts";
import type { Dashboard } from "../api/types";
import { formatMonth } from "../ui/format";

export type Month = Dashboard["months"][number];

/** Where a chart's tooltip puts its text for screen readers. */
const StatusElement = createContext<HTMLElement | null>(null);

/** A chart of the last 12 months, with the same figures as a table for screen readers. */
export function ChartFigure({
  title,
  unit,
  months,
  figureOf,
  children,
}: {
  title: string;
  /** The heading of the table's second column. */
  unit: string;
  months: Month[];
  figureOf(month: Month): string;
  children: ReactElement;
}) {
  const headingId = useId();
  const [status, setStatus] = useState<HTMLElement | null>(null);
  const isEmpty = months.every(({ deals_won }) => deals_won === 0);
  return (
    <section className="panel" aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      {isEmpty ? (
        <p className="soft">No deals won in the last 12 months.</p>
      ) : (
        <>
          <div className="chart">
            {/* The size only matters until it is measured, and in tests, where it can't be. */}
            <ResponsiveContainer initialDimension={{ width: 640, height: 208 }}>
              <StatusElement value={status}>{children}</StatusElement>
            </ResponsiveContainer>
          </div>
          {/* There before the first figure, as a screen reader only reads out changes. */}
          <p role="status" className="for-screen-readers" ref={setStatus} />
          <div className="for-screen-readers">
            <table aria-labelledby={headingId}>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">{unit}</th>
                </tr>
              </thead>
              <tbody>
                {months.map((month) => (
                  <tr key={month.month}>
                    <th scope="row">{formatMonth(month.month)}</th>
                    <td>{figureOf(month)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

/** Leaves room for the month's box above the highest point. */
export const TOP = 50;
export const TOOLTIP_PLACE = { y: -6 };

/** The month and its exact figure, for pointing and the arrow keys. */
export function MonthTooltip({
  active,
  payload,
  figureOf,
}: Pick<TooltipContentProps, "active" | "payload"> & {
  figureOf(month: Month): string;
}) {
  const month: Month | undefined = active ? payload[0]?.payload : undefined;
  const status = useContext(StatusElement);
  const text = month && (
    <>
      <span className="soft">{formatMonth(month.month)}</span>{" "}
      <strong className="number">{figureOf(month)}</strong>
    </>
  );
  return (
    <>
      <p aria-hidden="true" className="chart-tooltip">
        {text}
      </p>
      {status && createPortal(text, status)}
    </>
  );
}

/** A month under a chart, such as "Mar". The last one is this month. */
export function MonthTick({
  x,
  y,
  index,
  visibleTicksCount,
  payload,
}: XAxisTickContentProps) {
  return (
    <text
      x={x}
      y={y}
      dy="1.25em"
      textAnchor="middle"
      className={index === visibleTicksCount - 1 ? "this-month" : undefined}
    >
      {formatMonth(payload.value).slice(0, 3)}
    </text>
  );
}
