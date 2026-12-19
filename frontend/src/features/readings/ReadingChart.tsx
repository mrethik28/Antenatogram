import {
  foetalMedian,
  MEASUREMENTS,
  REFERENCE,
  type Measurement,
  type MeasurementType,
  type Pregnancy,
} from "@antenatogram/shared";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDayMonth } from "../../lib/format.ts";
import { formatReading, niceAxis, SCAN_TYPES, weekOf, weekTicks } from "./model.ts";

const SERIES_1 = "var(--color-series-1)";
const SERIES_2 = "var(--color-series-2)";
const MUTED = "var(--color-ink-muted)";
const GRID = "var(--color-line)";

interface Point {
  week: number;
  value?: number;
  value2?: number | null;
  median?: number | null;
  at?: string;
}

/**
 * One reading type over the pregnancy, by week. Typical ranges are a light band, thresholds a
 * dashed line with its name. The list below the chart is its table view.
 */
export function ReadingChart({
  type,
  readings,
  pregnancy,
}: {
  type: MeasurementType;
  readings: Measurement[];
  pregnancy: Pregnancy;
}) {
  const spec = MEASUREMENTS[type];
  const guide = REFERENCE[type];
  const isScan = (SCAN_TYPES as readonly string[]).includes(type);
  const isBp = type === "bloodpressure";

  const points: Point[] = readings.map((m) => ({
    week: weekOf(m.measuredAt, pregnancy),
    value: m.value,
    value2: m.value2,
    at: m.measuredAt,
  }));
  const weeks = points.map((p) => p.week);
  const minWeek = Math.max(0, Math.floor(Math.min(...weeks)) - 1);
  const maxWeek = Math.ceil(Math.max(...weeks, pregnancy.gestationalAge.totalDays / 7)) + 1;

  // For scans, the typical size for each week across the chart, as a dashed reference curve.
  const medians: Point[] = isScan
    ? Array.from({ length: maxWeek - minWeek + 1 }, (_, i) => minWeek + i).map((week) => ({
        week,
        median: foetalMedian(type as (typeof SCAN_TYPES)[number], week),
      }))
    : [];

  const values = [
    ...points.flatMap((p) => [p.value ?? NaN, p.value2 ?? NaN]),
    ...medians.map((p) => p.median ?? NaN),
    ...(guide.band ? [guide.band.from, guide.band.to] : []),
    ...(guide.lines?.map((l) => l.value) ?? []),
  ].filter(Number.isFinite);
  const pad = (Math.max(...values) - Math.min(...values)) * 0.08 || 1;
  const y = niceAxis(Math.max(0, Math.min(...values) - pad), Math.max(...values) + pad);

  const latest = readings.at(-1);
  const summary = `${spec.label} chart: ${readings.length} ${readings.length === 1 ? "reading" : "readings"} from week ${Math.floor(Math.min(...weeks))} to week ${Math.floor(Math.max(...weeks))}${latest ? `, latest ${formatReading(latest)}` : ""}. Every reading is listed below the chart.`;

  return (
    <figure>
      {isBp && (
        <div className="mb-2 flex gap-4 text-sm text-ink-muted" aria-hidden>
          <LegendKey color={SERIES_1} label="Systolic" />
          <LegendKey color={SERIES_2} label="Diastolic" />
        </div>
      )}
      <div role="img" aria-label={summary} className="h-60 w-full sm:h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis
              dataKey="week"
              type="number"
              domain={[minWeek, maxWeek]}
              ticks={weekTicks(minWeek, maxWeek)}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              tick={{ fill: MUTED, fontSize: 12 }}
              label={{
                value: "Week of pregnancy",
                position: "insideBottom",
                offset: -2,
                fill: MUTED,
                fontSize: 12,
              }}
              height={36}
            />
            <YAxis
              domain={y.domain}
              ticks={y.ticks}
              tickLine={false}
              axisLine={false}
              tick={{ fill: MUTED, fontSize: 12 }}
              width={52}
            />
            {guide.band && (
              <ReferenceArea
                y1={guide.band.from}
                y2={guide.band.to}
                fill={SERIES_1}
                fillOpacity={0.08}
                stroke="none"
                ifOverflow="hidden"
              />
            )}
            {guide.lines?.map((line) => (
              <ReferenceLine
                key={line.value}
                y={line.value}
                stroke={MUTED}
                strokeWidth={1.5}
                strokeDasharray="6 4"
                label={{ value: line.label, position: "insideTopRight", fill: MUTED, fontSize: 11 }}
              />
            ))}
            {isScan && (
              <Line
                data={medians}
                dataKey="median"
                stroke={MUTED}
                strokeWidth={1.5}
                strokeDasharray="6 4"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
                name="Typical"
                connectNulls
              />
            )}
            <Line
              data={points}
              dataKey="value"
              name={isBp ? "Systolic" : spec.label}
              {...lineStyle(SERIES_1)}
            />
            {isBp && (
              <Line data={points} dataKey="value2" name="Diastolic" {...lineStyle(SERIES_2)} />
            )}
            <Tooltip
              content={(props) => <ChartTooltip {...props} unit={spec.unit} isBp={isBp} />}
              cursor={{ stroke: MUTED, strokeWidth: 1 }}
              filterNull
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-3 text-sm text-ink-muted">
        {guide.band && (
          <span className="mr-1 inline-flex items-center gap-1.5">
            <span
              className="inline-block size-3 rounded-sm bg-[color-mix(in_srgb,var(--color-series-1)_15%,white)]"
              aria-hidden
            />
            {guide.band.label}: {guide.band.from}–{guide.band.to} {spec.unit}.
          </span>
        )}{" "}
        {guide.note} <span className="text-ink-faint">General guides, not medical advice.</span>
      </figcaption>
    </figure>
  );
}

const lineStyle = (color: string) => ({
  stroke: color,
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  dot: { r: 4, fill: color, stroke: "#fff", strokeWidth: 2 },
  activeDot: { r: 6, fill: color, stroke: "#fff", strokeWidth: 2 },
  isAnimationActive: false,
});

function LegendKey({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-0.5 w-4 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

interface TooltipProps {
  active?: boolean;
  payload?: readonly { dataKey?: unknown; value?: unknown; payload?: unknown }[];
  unit: string;
  isBp: boolean;
}

function ChartTooltip({ active, payload, unit, isBp }: TooltipProps) {
  const point = payload?.find((p) => p.dataKey === "value")?.payload as Point | undefined;
  if (!active || !point || point.value === undefined) return null;
  const median = payload?.find((p) => p.dataKey === "median")?.value;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-sm shadow-md shadow-black/5">
      <p className="font-semibold text-ink tabular-nums">
        {isBp ? `${point.value}/${point.value2}` : point.value} {unit}
      </p>
      <p className="text-ink-muted">
        Week {Math.floor(point.week)}
        {point.at && ` · ${formatDayMonth(point.at)}`}
      </p>
      {typeof median === "number" && (
        <p className="mt-1 text-ink-muted">
          Typical: {Math.round(median)} {unit}
        </p>
      )}
    </div>
  );
}
