"use client";

import { ArrowLeftOutlined, DownloadOutlined, ReloadOutlined } from "@ant-design/icons";
import { Button, DatePicker, Dropdown, Tabs, Typography, message } from "antd";
import dayjs from "dayjs";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { PageLoader } from "@/app/components/PageLoader";
import {
  accountingApi,
  fetchAllPages,
  formatEzPrepError,
  type PaymentsSummary,
  type TransactionType,
} from "@/app/services/ezprep-api";
import { ChecksBanner } from "./ChecksBanner";
import { GstTab } from "./GstTab";
import {
  downloadCsv,
  formatRange,
  gstSummaryCsv,
  istDay,
  monthRange,
  rangeFromQuery,
  rangePresets,
  transactionsCsv,
  type DayRange,
} from "./helpers";
import { OverviewTab } from "./OverviewTab";
import { SummaryCards } from "./SummaryCards";
import { TransactionsTab } from "./TransactionsTab";

const { Title, Paragraph } = Typography;
const { RangePicker } = DatePicker;

const EXPORT_PAGE_SIZE = 500;
type ExportKind = TransactionType | "gst";

function PaymentsReport() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { from, to } = rangeFromQuery(
    searchParams?.get("from") ?? null,
    searchParams?.get("to") ?? null
  );
  const rangeKey = `${from}_${to}`;

  const [loaded, setLoaded] = useState<{ key: string; summary: PaymentsSummary } | null>(null);
  const [failure, setFailure] = useState<{ key: string; text: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Held here so a new date range does not send the reader back to Overview.
  const [tab, setTab] = useState("overview");
  const currentKey = useRef(rangeKey);
  currentKey.current = rangeKey;

  useEffect(() => {
    let cancelled = false;
    setFailure(null);
    void accountingApi
      .getPaymentsSummary({ from, to })
      .then((response) => {
        if (!cancelled) setLoaded({ key: `${from}_${to}`, summary: response.data });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setFailure({
            key: `${from}_${to}`,
            text: formatEzPrepError(error, "Failed to load payments"),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [from, to, attempt]);

  const summary = loaded?.key === rangeKey ? loaded.summary : null;
  const error = failure?.key === rangeKey ? failure.text : null;

  const selectRange = (next: DayRange) => {
    router.replace(`/admin/accounting/payments?from=${next.from}&to=${next.to}`, {
      scroll: false,
    });
  };

  /** Recalculates on the server and shows the result. */
  const recalculate = async (): Promise<PaymentsSummary> => {
    const response = await accountingApi.getPaymentsSummary({ from, to, refresh: "true" });
    if (currentKey.current === rangeKey) {
      setLoaded({ key: rangeKey, summary: response.data });
    }
    return response.data;
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await recalculate();
    } catch (reason) {
      message.error(formatEzPrepError(reason, "Failed to refresh payments"));
    } finally {
      setRefreshing(false);
    }
  };

  const exportCsv = async (kind: ExportKind) => {
    setExporting(true);
    try {
      // Refresh first so the file and the figures on screen agree.
      const latest = await recalculate();
      const period = `${from}-to-${to}`;
      if (kind === "gst") {
        downloadCsv(`gst-summary-${period}.csv`, gstSummaryCsv(latest));
        return;
      }
      const rows = await fetchAllPages(
        (page, limit) =>
          accountingApi.getPaymentsTransactions({ from, to, type: kind, page, limit }),
        EXPORT_PAGE_SIZE
      );
      const expected =
        kind === "sales" ? latest.totals.paidOrders : latest.totals.refundCount;
      if (rows.length < expected) {
        message.error(
          `Only ${rows.length} of ${expected} rows could be exported. Choose a shorter period.`
        );
        return;
      }
      const name = kind === "sales" ? "sales-register" : "refunds";
      downloadCsv(`${name}-${period}.csv`, transactionsCsv(rows, kind));
      const skipped = kind === "sales" ? rows.filter((row) => !row.invoiceNumber).length : 0;
      if (skipped > 0) {
        message.warning(`${skipped} paid order(s) without an invoice were left out.`);
      }
    } catch (reason) {
      message.error(formatEzPrepError(reason, "Export failed"));
    } finally {
      setExporting(false);
    }
  };

  const today = istDay();

  return (
    <div className="min-w-0 max-w-full space-y-4 overflow-x-clip">
      <div>
        <Link href="/admin/accounting" className="text-sm">
          <ArrowLeftOutlined /> Accounting
        </Link>
        <Title level={3} className="!mb-1 !mt-2 !text-xl sm:!text-2xl">
          Payments
        </Title>
        <Paragraph type="secondary" className="!mb-0">
          {formatRange({ from, to })} · India time
          {summary
            ? ` · Updated ${new Date(summary.computedAt).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}`
            : ""}
        </Paragraph>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <RangePicker
          allowClear={false}
          className="w-full sm:w-auto"
          format="D MMM YYYY"
          value={[dayjs(from), dayjs(to)]}
          disabledDate={(day) => day.format("YYYY-MM-DD") > today}
          presets={rangePresets(today).map((preset) => ({
            label: preset.label,
            value: [dayjs(preset.from), dayjs(preset.to)],
          }))}
          onChange={(values) => {
            if (values?.[0] && values[1]) {
              selectRange(
                rangeFromQuery(
                  values[0].format("YYYY-MM-DD"),
                  values[1].format("YYYY-MM-DD"),
                  today
                )
              );
            }
          }}
        />
        <Button icon={<ReloadOutlined />} loading={refreshing} disabled={!summary} onClick={refresh}>
          Refresh
        </Button>
        <Dropdown
          disabled={!summary || exporting}
          // Opens on a tap as well as a mouse click.
          trigger={["click"]}
          menu={{
            items: [
              { key: "sales", label: "Sales register (CSV)" },
              { key: "refunds", label: "Refunds (CSV)" },
              { key: "gst", label: "GST summary (CSV)" },
            ],
            onClick: ({ key }) => void exportCsv(key as ExportKind),
          }}
        >
          <Button icon={<DownloadOutlined />} loading={exporting}>
            Export
          </Button>
        </Dropdown>
      </div>

      {error ? (
        <div className="space-y-2">
          <Paragraph type="danger" className="!mb-0">
            {error}
          </Paragraph>
          <Button onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
        </div>
      ) : !summary ? (
        <PageLoader />
      ) : (
        <>
          <ChecksBanner summary={summary} />
          <SummaryCards summary={summary} />
          <Tabs
            activeKey={tab}
            onChange={setTab}
            items={[
              {
                key: "overview",
                label: "Overview",
                children: (
                  <OverviewTab
                    summary={summary}
                    onSelectMonth={(month) => selectRange(monthRange(month, today))}
                  />
                ),
              },
              { key: "gst", label: "GST", children: <GstTab summary={summary} /> },
              {
                key: "transactions",
                label: "Transactions",
                children: <TransactionsTab from={from} to={to} version={summary.computedAt} />,
              },
            ]}
          />
        </>
      )}
    </div>
  );
}

export default function PaymentsPage() {
  // useSearchParams needs a Suspense boundary when the page is prerendered.
  return (
    <Suspense fallback={<PageLoader />}>
      <PaymentsReport />
    </Suspense>
  );
}
