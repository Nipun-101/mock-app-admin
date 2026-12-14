import type { PaymentsSummary } from "@/app/services/ezprep-api";
import { count, formatMoney, formatRange, percentChange } from "./helpers";

type Metric = {
  label: string;
  value: number;
  previous: number;
  money: boolean;
  hint: string;
  accent: string;
  /** A rise in refunds is bad news. */
  riseIsBad?: boolean;
};

function metrics({ totals, previous }: PaymentsSummary): Metric[] {
  return [
    {
      label: "Collected",
      value: totals.collectedPaise,
      previous: previous.collectedPaise,
      money: true,
      hint: `${count(totals.paymentCount, "payment")} captured`,
      accent: "#1677ff",
    },
    {
      label: "Refunded",
      value: totals.refundedPaise,
      previous: previous.refundedPaise,
      money: true,
      hint: `${count(totals.refundCount, "refund")} completed`,
      accent: "#cf1322",
      riseIsBad: true,
    },
    {
      label: "Net receipts",
      value: totals.netPaise,
      previous: previous.netPaise,
      money: true,
      hint: "Collected minus refunds, before gateway fees",
      accent: "#237804",
    },
    {
      label: "GST after refunds",
      value: totals.gstPaise,
      previous: previous.gstPaise,
      money: true,
      hint: "Tax on invoices, less tax on refunds",
      accent: "#c41d7f",
    },
    {
      label: "Paid orders",
      value: totals.paidOrders,
      previous: previous.paidOrders,
      money: false,
      hint: "Orders paid in this period",
      accent: "#08979c",
    },
    {
      label: "Average order",
      value: totals.averageOrderPaise,
      previous: previous.averageOrderPaise,
      money: true,
      hint: "Order value including GST",
      accent: "#531dab",
    },
    {
      label: "Buyers",
      value: totals.buyers,
      previous: previous.buyers,
      money: false,
      hint: "Distinct learners who paid",
      accent: "#2f54eb",
    },
  ];
}

function Change({ metric }: { metric: Metric }) {
  const change = percentChange(metric.value, metric.previous);
  if (change === null) {
    return <span className="text-slate-500">Nothing to compare</span>;
  }
  if (change === 0) {
    return <span className="text-slate-500">No change</span>;
  }
  const bad = change > 0 === Boolean(metric.riseIsBad);
  return (
    <span className={bad ? "text-red-700" : "text-green-700"}>
      {change > 0 ? "▲" : "▼"} {Math.abs(change)}%
    </span>
  );
}

export function SummaryCards({ summary }: { summary: PaymentsSummary }) {
  return (
    <div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics(summary).map((metric) => (
          <div
            key={metric.label}
            data-testid={`metric-${metric.label}`}
            className="min-w-0 rounded-2xl border border-solid border-slate-200 bg-white px-4 py-3"
            style={{ borderTop: `4px solid ${metric.accent}` }}
          >
            <p className="mb-0 text-sm font-medium text-slate-600">{metric.label}</p>
            <p
              className="mb-1 mt-1 break-words text-2xl font-semibold leading-tight"
              style={{ color: metric.accent }}
            >
              {metric.money
                ? formatMoney(metric.value)
                : metric.value.toLocaleString("en-IN")}
            </p>
            <p className="mb-0 text-xs font-medium">
              <Change metric={metric} />
            </p>
            <p className="mb-0 mt-1 text-xs leading-5 text-slate-500">{metric.hint}</p>
          </div>
        ))}
      </div>
      <p className="mb-0 mt-2 text-xs text-slate-500">
        Changes compare with {formatRange(summary.previousRange)}.
      </p>
    </div>
  );
}
