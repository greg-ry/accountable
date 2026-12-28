import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  type DotItemDotProps,
} from "recharts";
import { formatMoney, formatShortMoney } from "../ui/format";
import {
  ChartFigure,
  MonthTick,
  MonthTooltip,
  TOOLTIP_PLACE,
  TOP,
  type Month,
} from "./ChartFigure";

const TITLE = "Revenue won by month";
const revenueOf = ({ revenue_won }: Month) => formatMoney(revenue_won);

export function RevenueChart({ months }: { months: Month[] }) {
  // Room for a long figure beside the last month, as it can't always be centered.
  const right = Math.max(40, revenueOf(months.at(-1)!).length * 7.2 - 12);
  return (
    <ChartFigure
      title={TITLE}
      unit="Revenue won"
      months={months}
      figureOf={revenueOf}
    >
      <AreaChart
        data={months}
        aria-label={TITLE}
        margin={{ top: TOP, right, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="month"
          interval={0}
          axisLine={false}
          tickLine={false}
          tick={MonthTick}
        />
        <YAxis
          width="auto"
          tickCount={4}
          // Steps of 1, 2, 2.5 or 5, times a power of ten.
          niceTicks="snap125"
          allowDecimals={false}
          axisLine={false}
          tickLine={false}
          // Recharts writes its own gray inline, out of reach of dashboard.css.
          tick={{ fill: "var(--ink-soft)" }}
          tickFormatter={formatShortMoney}
        />
        <Tooltip
          position={TOOLTIP_PLACE}
          content={(props) => <MonthTooltip {...props} figureOf={revenueOf} />}
          cursor={{ stroke: "var(--control-line)" }}
        />
        <Area
          dataKey="revenue_won"
          type="linear"
          stroke="var(--chart)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          fill="var(--chart-area)"
          fillOpacity={1}
          activeDot={{ r: 5, fill: "var(--chart)", stroke: "var(--panel)" }}
          dot={(props) => (
            <ThisMonth key={props.index} {...props} months={months} />
          )}
        />
      </AreaChart>
    </ChartFigure>
  );
}

/** Marks the last month, with its figure where the line leaves room for it. */
function ThisMonth({
  cx,
  cy,
  index,
  months,
}: DotItemDotProps & { months: Month[] }) {
  if (index !== months.length - 1) return null;
  const revenue = months[index].revenue_won;
  const highest = Math.max(...months.map(({ revenue_won }) => revenue_won));
  const isRising = revenue > months[index - 1].revenue_won;
  // The axis can reach to twice the highest month.
  const isNearAxis = revenue <= highest * 0.4;
  const x = Number(cx);
  const y = Number(cy);
  return (
    <g className="this-month">
      <circle
        cx={x}
        cy={y}
        r={6}
        fill="var(--accent)"
        stroke="var(--chart)"
        strokeWidth={2.5}
      />
      <text
        // Clear of a line that falls steeply to the axis.
        x={!isRising && isNearAxis ? x - 1 : x}
        y={isRising || isNearAxis ? y - 14 : y + 24}
        textAnchor={!isRising && isNearAxis ? "start" : "middle"}
      >
        {revenueOf(months[index])}
      </text>
    </g>
  );
}
