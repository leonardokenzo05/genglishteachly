import { useId, useMemo } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";

import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";

export type RevenueChartPoint = {
  month: string;
  receita: number;
};

type RevenueChartProps = {
  data: RevenueChartPoint[];
  /** "compact" = mes atual + variacao; "full" = total, media e melhor mes */
  summary?: "compact" | "full";
  className?: string;
  heightClassName?: string;
};

export const compactBRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatMonth(label: string) {
  const clean = label.replace(".", "").trim();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export function RevenueChart({
  data,
  summary = "compact",
  className,
  heightClassName = "h-64",
}: RevenueChartProps) {
  const gradientId = useId().replace(/:/g, "");

  const points = useMemo(
    () =>
      data.map((point, index) => ({
        ...point,
        label: formatMonth(point.month),
        previous: index > 0 ? data[index - 1].receita : null,
      })),
    [data],
  );

  const total = data.reduce((sum, point) => sum + point.receita, 0);
  const average = data.length ? total / data.length : 0;
  const best = points.reduce<(typeof points)[number] | null>(
    (acc, point) => (!acc || point.receita > acc.receita ? point : acc),
    null,
  );
  const last = points[points.length - 1];
  const prev = points[points.length - 2];
  const change = last && prev ? percentChange(last.receita, prev.receita) : null;
  const isEmpty = total === 0;

  return (
    <div className={cn("space-y-4", className)}>
      {summary === "compact" ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Receita do mes</p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              {formatBRL(last?.receita ?? 0)}
            </p>
          </div>
          <ChangeBadge change={change} />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <SummaryStat label="Total no periodo" value={formatBRL(total)} />
          <SummaryStat label="Media mensal" value={formatBRL(average)} />
          <SummaryStat
            label="Melhor mes"
            value={best && best.receita > 0 ? best.label : "-"}
            hint={best && best.receita > 0 ? formatBRL(best.receita) : undefined}
          />
        </div>
      )}

      <div className={cn("relative", heightClassName)}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-revenue)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--chart-revenue)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={64}
              tickMargin={4}
              tickCount={5}
              allowDecimals={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              tickFormatter={(value) => compactBRL.format(Number(value))}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1, strokeDasharray: "4 4" }}
              content={<RevenueTooltip />}
            />
            <Area
              type="monotone"
              dataKey="receita"
              stroke="var(--chart-revenue)"
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={false}
              activeDot={{
                r: 5,
                fill: "var(--chart-revenue)",
                stroke: "var(--card)",
                strokeWidth: 2,
              }}
              animationDuration={600}
            />
            {last && !isEmpty && (
              <ReferenceDot
                x={last.label}
                y={last.receita}
                r={4}
                fill="var(--chart-revenue)"
                stroke="var(--card)"
                strokeWidth={2}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>

        {isEmpty && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <p className="rounded-md bg-card/90 px-3 py-1.5 text-sm text-muted-foreground">
              Nenhum pagamento registrado no periodo
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 rounded-lg border bg-muted/40 px-3 py-2">
      <p className="truncate text-[11px] text-muted-foreground">{label}</p>
      <p className="truncate text-base font-semibold tabular-nums sm:text-lg">{value}</p>
      {hint && <p className="truncate text-[11px] text-muted-foreground tabular-nums">{hint}</p>}
    </div>
  );
}

function ChangeBadge({ change }: { change: number | null }) {
  if (change === null) {
    return <span className="text-xs text-muted-foreground">Sem base no mes anterior</span>;
  }

  const rounded = Math.round(change);
  const Icon = rounded > 0 ? ArrowUpRight : rounded < 0 ? ArrowDownRight : Minus;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
        rounded > 0 && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        rounded < 0 && "bg-red-500/10 text-red-700 dark:text-red-400",
        rounded === 0 && "bg-muted text-muted-foreground",
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {rounded > 0 ? "+" : ""}
      {rounded}% vs mes anterior
    </span>
  );
}

type TooltipPoint = RevenueChartPoint & { label: string; previous: number | null };

function RevenueTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;

  const point = payload[0].payload as TooltipPoint;
  const change = point.previous === null ? null : percentChange(point.receita, point.previous);

  return (
    <div className="min-w-[160px] rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-md">
      <p className="text-xs text-muted-foreground">{point.label}</p>
      <div className="mt-1 flex items-center gap-2">
        <span className="h-2 w-2 rounded-full" style={{ background: "var(--chart-revenue)" }} />
        <span className="text-sm font-semibold tabular-nums">{formatBRL(point.receita)}</span>
      </div>
      {change !== null && (
        <p
          className={cn(
            "mt-1 text-[11px] tabular-nums",
            change > 0 && "text-emerald-700 dark:text-emerald-400",
            change < 0 && "text-red-700 dark:text-red-400",
            change === 0 && "text-muted-foreground",
          )}
        >
          {change > 0 ? "+" : ""}
          {Math.round(change)}% vs mes anterior
        </p>
      )}
    </div>
  );
}
