import dayjs, { type Dayjs } from "dayjs";
import {
  formatPaiseAsRupees,
  type PaymentsSummary,
  type TransactionRow,
  type TransactionType,
} from "@/app/services/ezprep-api";

/** The API reports whole days in India, whatever zone the browser is in. */
const REPORT_TIMEZONE = "Asia/Kolkata";
const DAY_FORMAT = "YYYY-MM-DD";
const MAX_RANGE_DAYS = 1096;

export interface DayRange {
  from: string;
  to: string;
}

export function istDay(instant: Date | string = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: REPORT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(instant));
}

const range = (from: Dayjs, to: Dayjs): DayRange => ({
  from: from.format(DAY_FORMAT),
  to: to.format(DAY_FORMAT),
});

/** India's financial year starts on 1 April. */
function financialYearStart(day: Dayjs): Dayjs {
  const year = day.month() >= 3 ? day.year() : day.year() - 1;
  return dayjs(`${year}-04-01`);
}

/** Calendar quarters, which are also the financial year's quarters. */
function quarterStart(day: Dayjs): Dayjs {
  return day.month(Math.floor(day.month() / 3) * 3).startOf("month");
}

export function rangePresets(today: string = istDay()) {
  const now = dayjs(today);
  const lastMonth = now.subtract(1, "month");
  const lastQuarter = quarterStart(now).subtract(3, "month");
  const thisYear = financialYearStart(now);
  const lastYear = thisYear.subtract(1, "year");
  return [
    { label: "This month", ...range(now.startOf("month"), now) },
    {
      label: "Last month",
      ...range(lastMonth.startOf("month"), lastMonth.endOf("month")),
    },
    { label: "This quarter", ...range(quarterStart(now), now) },
    {
      label: "Last quarter",
      ...range(lastQuarter, lastQuarter.add(2, "month").endOf("month")),
    },
    { label: "This financial year", ...range(thisYear, now) },
    {
      label: "Last financial year",
      ...range(lastYear, thisYear.subtract(1, "day")),
    },
  ];
}

export function monthRange(month: string, today: string = istDay()): DayRange {
  const start = dayjs(`${month}-01`);
  const end = start.endOf("month");
  const now = dayjs(today);
  return range(start, end.isAfter(now) && !start.isAfter(now) ? now : end);
}

function isDay(value: string | null): value is string {
  return (
    !!value &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    dayjs(value).format(DAY_FORMAT) === value &&
    value >= "2000-01-01"
  );
}

/** The range in the URL, or the month to date when it is missing or invalid. */
export function rangeFromQuery(
  from: string | null,
  to: string | null,
  today: string = istDay()
): DayRange {
  if (
    isDay(from) &&
    isDay(to) &&
    from <= to &&
    dayjs(to).diff(dayjs(from), "day") < MAX_RANGE_DAYS
  ) {
    return { from, to };
  }
  return range(dayjs(today).startOf("month"), dayjs(today));
}

/** Whether any day of the month falls in the range. */
export function monthInRange(month: string, { from, to }: DayRange): boolean {
  return month >= from.slice(0, 7) && month <= to.slice(0, 7);
}

export function formatMoney(paise: number): string {
  const text = formatPaiseAsRupees(Math.abs(paise));
  return paise < 0 ? `−${text}` : text;
}

export function formatDay(day: string): string {
  return dayjs(day).format("D MMM YYYY");
}

export function formatRange({ from, to }: DayRange): string {
  return from === to ? formatDay(from) : `${formatDay(from)} – ${formatDay(to)}`;
}

export function formatMonth(month: string): string {
  // The apostrophe keeps "Nov ’26" from reading as 26 November.
  return dayjs(`${month}-01`).format("MMM [’]YY");
}

export function count(value: number, noun: string): string {
  return `${value.toLocaleString("en-IN")} ${noun}${value === 1 ? "" : "s"}`;
}

export function durationLabel(preset: string): string {
  const labels: Record<string, string> = {
    "1M": "1 month",
    "3M": "3 months",
    "6M": "6 months",
    "12M": "12 months",
    LIFETIME: "Lifetime",
  };
  return preset
    .split(", ")
    .map((value) => labels[value] ?? value)
    .join(", ");
}

export function supplyLabel(supplyType: string): string {
  if (supplyType === "INTRA_STATE") return "Intra-state";
  if (supplyType === "INTER_STATE") return "Inter-state";
  return supplyType;
}

/** Null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

type Cell = string | number;

/** Rupees as a plain number, so a spreadsheet can add the column up. */
const rupees = (paise: number): Cell => Number((paise / 100).toFixed(2));

function csvCell(value: Cell): string {
  let text = String(value);
  // A spreadsheet would run text that starts like a formula.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: Cell[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

/**
 * The sales register holds invoiced sales only, so its totals match the GST
 * figures. Refunds keep every row.
 */
export function transactionsCsv(
  rows: TransactionRow[],
  type: TransactionType
): string {
  const included =
    type === "sales" ? rows.filter((row) => row.invoiceNumber) : rows;
  return toCsv([
    [
      type === "sales" ? "Invoice date" : "Refund date",
      "Invoice number",
      "Order number",
      "Product",
      "Plan",
      "Buyer",
      "Place of supply",
      "State code",
      "Supply type",
      "GST rate %",
      "Taxable value",
      "CGST",
      "SGST",
      "IGST",
      type === "sales" ? "Invoice total" : "Refund amount",
      type === "sales" ? "Order status" : "Refund type",
    ],
    ...included.map((row) => [
      istDay(row.date),
      row.invoiceNumber ?? "Not invoiced",
      row.orderNumber,
      row.productName,
      durationLabel(row.durationPreset),
      row.buyerName,
      row.state,
      row.stateCode,
      supplyLabel(row.supplyType),
      row.taxRate,
      rupees(row.taxablePaise),
      rupees(row.cgstPaise),
      rupees(row.sgstPaise),
      rupees(row.igstPaise),
      rupees(row.grossPaise),
      row.status,
    ]),
  ]);
}

export function gstSummaryCsv(summary: PaymentsSummary): string {
  const { gst, range: period } = summary;
  const amounts = (row: {
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    taxPaise: number;
    grossPaise: number;
  }) => [
    rupees(row.taxablePaise),
    rupees(row.cgstPaise),
    rupees(row.sgstPaise),
    rupees(row.igstPaise),
    rupees(row.taxPaise),
    rupees(row.grossPaise),
  ];
  const columns = ["Taxable value", "CGST", "SGST", "IGST", "Total tax", "Total"];
  return toCsv([
    ["GST summary", period.from, period.to],
    [],
    ["Outward supplies", "Documents", ...columns],
    ["Invoiced", gst.sales.invoices, ...amounts(gst.sales)],
    ["Less refunds", gst.refunds.count, ...amounts(gst.refunds)],
    ["Net", "", ...amounts(gst.net)],
    [],
    [
      "By place of supply (net)",
      "State code",
      "Supply type",
      "GST rate %",
      "Invoices",
      ...columns,
    ],
    ...gst.byPlace.map((row) => [
      row.state,
      row.stateCode,
      supplyLabel(row.supplyType),
      row.taxRate,
      row.invoices,
      ...amounts(row),
    ]),
    [],
    ["By SAC (net)", "Description", "GST rate %", "Invoices", ...columns],
    ...gst.bySac.map((row) => [
      row.sacCode,
      row.sacDescription,
      row.taxRate,
      row.invoices,
      ...amounts(row),
    ]),
    [],
    ["Invoice series", "Financial year", "From", "To", "Count", "Numbers not in period"],
    ...gst.series.map((row) => [
      row.prefix,
      row.financialYear,
      row.firstNumber,
      row.lastNumber,
      row.count,
      row.gaps,
    ]),
  ]);
}

export function downloadCsv(filename: string, csv: string): void {
  // The byte-order mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
