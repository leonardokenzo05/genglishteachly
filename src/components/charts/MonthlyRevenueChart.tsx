import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";

import { compactBRL, formatMonth } from "@/components/charts/RevenueChart";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";

export type MonthlyRevenuePoint = {
  month: string;
  receita: number;
  previsto: number;
};

const percentFormat = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 0,
});

export function MonthlyRevenueChart({ data }: { data: MonthlyRevenuePoint[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const points = useMemo(
    () => data.map((point) => ({ ...point, label: formatMonth(point.month) })),
    [data],
  );

  const last = points[points.length - 1];
  const forecast = last?.previsto ?? 0;
  const received = last?.receita ?? 0;
  const progress = forecast > 0 ? received / forecast : 0;
  const remaining = Math.max(forecast - received, 0);
  const maxValue = Math.max(forecast, ...points.map((point) => point.receita));
  const isEmpty = maxValue === 0;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground">Recebido este mes</p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums">
              {formatBRL(received)}
              <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                de {formatBRL(forecast)} previsto
              </span>
            </p>
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {remaining > 0 ? `Faltam ${formatBRL(remaining)}` : forecast > 0 ? "Meta atingida" : ""}
          </p>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{
              width: `${Math.min(progress, 1) * 100}%`,
              background: "var(--chart-revenue)",
            }}
          />
        </div>
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {percentFormat.format(progress)} do previsto
        </p>
      </div>

      <div className="relative h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={points}
            margin={{ top: 16, right: 12, bottom: 0, left: 0 }}
            onMouseMove={(state) =>
              setActiveIndex(typeof state?.activeTooltipIndex === "number" ? state.activeTooltipIndex : null)
            }
            onMouseLeave={() => setActiveIndex(null)}
          >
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
              domain={[0, (dataMax: number) => Math.max(dataMax, forecast) * 1.1 || 1]}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              tickFormatter={(value) => compactBRL.format(Number(value))}
            />
            <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={<MonthlyTooltip />} />
            {forecast > 0 && (
              <ReferenceLine
                y={forecast}
                stroke="var(--muted-foreground)"
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{
                  value: "Previsto",
                  position: "insideTopRight",
                  fill: "var(--muted-foreground)",
                  fontSize: 11,
                }}
              />
            )}
            <Bar dataKey="receita" name="Recebido" radius={[4, 4, 0, 0]} maxBarSize={44}>
              {points.map((point, index) => (
                <Cell
                  key={point.label}
                  fill="var(--chart-revenue)"
                  fillOpacity={
                    activeIndex === null
                      ? index === points.length - 1
                        ? 1
                        : 0.55
                      : activeIndex === index
                        ? 1
                        : 0.35
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>

        {isEmpty && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <p className="rounded-md bg-card/90 px-3 py-1.5 text-sm text-muted-foreground">
              Nenhum pagamento registrado no periodo
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--chart-revenue)" }} />
          Recebido
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-[1.5px] border-dashed border-muted-foreground" />
          Previsto (mensalidades ativas)
        </span>
      </div>
    </div>
  );
}

type TooltipPoint = MonthlyRevenuePoint & { label: string };

function MonthlyTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;

  const point = payload[0].payload as TooltipPoint;
  const share = point.previsto > 0 ? point.receita / point.previsto : null;

  return (
    <div className="min-w-[170px] rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-md">
      <p className="text-xs text-muted-foreground">{point.label}</p>
      <div className="mt-1 flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-2 text-xs">
          <span className="h-2 w-2 rounded-sm" style={{ background: "var(--chart-revenue)" }} />
          Recebido
        </span>
        <span className="text-sm font-semibold tabular-nums">{formatBRL(point.receita)}</span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-4 text-xs text-muted-foreground">
        <span>Previsto</span>
        <span className="tabular-nums">{formatBRL(point.previsto)}</span>
      </div>
      {share !== null && (
        <p
          className={cn(
            "mt-1.5 border-t pt-1.5 text-[11px] tabular-nums",
            share >= 1 ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
          )}
        >
          {percentFormat.format(share)} do previsto
        </p>
      )}
    </div>
  );
}
