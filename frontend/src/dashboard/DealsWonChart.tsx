import {
  Bar,
  BarChart,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import {
  ChartFigure,
  MonthTick,
  MonthTooltip,
  type Month,
} from "./ChartFigure";

const TITLE = "Deals won by month";
const dealsOf = ({ deals_won }: Month) => String(deals_won);

export function DealsWonChart({ months }: { months: Month[] }) {
  return (
    <ChartFigure
      title={TITLE}
      unit="Deals won"
      months={months}
      figureOf={dealsOf}
    >
      <BarChart
        data={months}
        aria-label={TITLE}
        margin={{ top: 28, right: 0, bottom: 0, left: 0 }}
      >
        <XAxis
          dataKey="month"
          interval={0}
          axisLine={false}
          tickLine={false}
          tick={MonthTick}
        />
        <YAxis hide domain={[0, "dataMax"]} />
        <Tooltip
          content={(props) => <MonthTooltip {...props} figureOf={dealsOf} />}
          cursor={{ fill: "var(--chart-area)", stroke: "none" }}
        />
        <Bar
          dataKey="deals_won"
          maxBarSize={36}
          shape={(props: BarShapeProps) => (
            <MonthBar
              {...props}
              isThisMonth={props.index === months.length - 1}
            />
          )}
        />
      </BarChart>
    </ChartFigure>
  );
}

/** One bar with its number above it. */
function MonthBar({
  x,
  y,
  width,
  height,
  payload,
  isThisMonth,
}: BarShapeProps & { isThisMonth: boolean }) {
  return (
    <g className={isThisMonth ? "this-month" : undefined}>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={4}
        fill={isThisMonth ? "var(--chart)" : "var(--chart-past)"}
      />
      <text x={Number(x) + width / 2} y={Number(y) - 8} textAnchor="middle">
        {dealsOf(payload)}
      </text>
    </g>
  );
}
