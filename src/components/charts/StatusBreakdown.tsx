import { useState } from "react";

import { cn } from "@/lib/utils";

export type StatusBreakdownItem = {
  name: string;
  value: number;
  color: string;
};

type StatusBreakdownProps = {
  items: StatusBreakdownItem[];
  totalLabel?: string;
};

const percentFormat = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 0,
});

export function StatusBreakdown({ items, totalLabel = "aulas no total" }: StatusBreakdownProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const visible = items.filter((item) => item.value > 0);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-3xl font-semibold tracking-tight tabular-nums">{total}</p>
        <p className="text-xs text-muted-foreground">{totalLabel}</p>
      </div>

      <div
        className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={items.map((item) => `${item.name}: ${item.value}`).join(", ")}
      >
        {visible.map((item) => (
          <div
            key={item.name}
            className={cn(
              "h-full transition-opacity first:rounded-l-full last:rounded-r-full",
              hovered && hovered !== item.name && "opacity-40",
            )}
            style={{ width: `${(item.value / total) * 100}%`, background: item.color }}
            onMouseEnter={() => setHovered(item.name)}
            onMouseLeave={() => setHovered(null)}
            title={`${item.name}: ${item.value} (${percentFormat.format(item.value / total)})`}
          />
        ))}
      </div>

      <ul className="space-y-1">
        {items.map((item) => {
          const share = total ? item.value / total : 0;

          return (
            <li
              key={item.name}
              className={cn(
                "grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-3 rounded-md px-2 py-1.5 text-sm transition-colors",
                hovered === item.name && "bg-muted",
                item.value === 0 && "opacity-50",
              )}
              onMouseEnter={() => setHovered(item.name)}
              onMouseLeave={() => setHovered(null)}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
              <span className="truncate">{item.name}</span>
              <span className="font-medium tabular-nums">{item.value}</span>
              <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                {percentFormat.format(share)}
              </span>
            </li>
          );
        })}
      </ul>

      {total === 0 && (
        <p className="text-center text-sm text-muted-foreground">Nenhuma aula registrada ainda.</p>
      )}
    </div>
  );
}
