import { Tooltip } from "antd";
import { useEffect, useRef } from "react";
import type { PaymentsSummary } from "@/app/services/ezprep-api";
import { formatMoney, formatMonth } from "./helpers";

const SERIES = [
  { key: "collectedPaise", name: "Collected", color: "#1677ff" },
  { key: "refundedPaise", name: "Refunded", color: "#fa541c" },
] as const;

const axisMoney = (paise: number) =>
  `₹${new Intl.NumberFormat("en-IN", { notation: "compact" }).format(paise / 100)}`;

/** A height in percent, keeping a small amount visible beside a large one. */
const barHeight = (value: number, max: number) =>
  value > 0 ? Math.max(2, (value / max) * 100) : 0;

export function TrendChart({
  trend,
  isSelected,
  onSelectMonth,
}: {
  trend: PaymentsSummary["trend"];
  /** Marks the months the report above is showing. */
  isSelected: (month: string) => boolean;
  onSelectMonth: (month: string) => void;
}) {
  const max = Math.max(
    1,
    ...trend.map((row) => Math.max(row.collectedPaise, row.refundedPaise))
  );

  // On a narrow screen the chart scrolls; open it on the latest months.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollLeft = node.scrollWidth;
  }, [trend]);

  return (
    <div>
      <div className="mb-2 flex justify-center gap-4 text-xs text-slate-600">
        {SERIES.map((series) => (
          <span key={series.key} className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: series.color }} />
            {series.name}
          </span>
        ))}
      </div>
      <div ref={scroller} className="overflow-x-auto">
        <div className="flex min-w-[36rem] gap-2">
          <div className="sticky left-0 z-10 flex h-48 flex-col justify-between bg-white pr-1 text-right text-[11px] text-slate-400">
            <span>{axisMoney(max)}</span>
            <span>{axisMoney(max / 2)}</span>
            <span>₹0</span>
          </div>
          {trend.map((row) => {
            const label = `${formatMonth(row.month)}: collected ${formatMoney(row.collectedPaise)}, refunded ${formatMoney(row.refundedPaise)}`;
            return (
              <Tooltip key={row.month} title={label}>
                <button
                  type="button"
                  aria-label={label}
                  aria-pressed={isSelected(row.month)}
                  onClick={() => onSelectMonth(row.month)}
                  className="group flex min-w-0 flex-1 cursor-pointer flex-col border-0 bg-transparent p-0"
                >
                  <span
                    className={`flex h-48 w-full items-end justify-center gap-0.5 border-0 border-b border-solid ${
                      isSelected(row.month)
                        ? "border-[#1677ff] bg-[#e6f4ff]"
                        : "border-slate-200 group-hover:bg-slate-50"
                    }`}
                  >
                    {SERIES.map((series) => (
                      <span
                        key={series.key}
                        data-series={series.key}
                        className="w-2/5 max-w-[1.25rem] rounded-t"
                        style={{
                          height: `${barHeight(row[series.key], max)}%`,
                          background: series.color,
                        }}
                      />
                    ))}
                  </span>
                  <span
                    className={`mt-1 w-full whitespace-nowrap text-center text-[11px] ${
                      isSelected(row.month) ? "font-semibold text-[#1677ff]" : "text-slate-500"
                    }`}
                  >
                    {formatMonth(row.month)}
                  </span>
                </button>
              </Tooltip>
            );
          })}
        </div>
      </div>
    </div>
  );
}
