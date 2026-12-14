// Static messages only render under React 19 with this patch, as in the app.
import "@ant-design/v5-patch-for-react-19";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rowFixture, summaryFixture } from "./fixtures";
import PaymentsPage from "./page";

/** A tiny router, so that replacing the URL re-renders the page as it does in Next. */
const url = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = { query: "" };
  return {
    state,
    replace: vi.fn((href: string) => {
      state.query = href.split("?")[1] ?? "";
      listeners.forEach((listener) => listener());
    }),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: url.replace, refresh: vi.fn() }),
  useSearchParams: () => {
    const query = useSyncExternalStore(url.subscribe, () => url.state.query);
    return new URLSearchParams(query);
  },
}));

vi.mock("@/app/services/ezprep-api", async () => {
  const actual = await vi.importActual<typeof import("@/app/services/ezprep-api")>(
    "@/app/services/ezprep-api"
  );
  return {
    ...actual,
    accountingApi: {
      getPaymentsSummary: vi.fn(),
      getPaymentsTransactions: vi.fn(),
    },
  };
});

const download = vi.hoisted(() => vi.fn());
vi.mock("./helpers", async () => ({
  ...(await vi.importActual<typeof import("./helpers")>("./helpers")),
  downloadCsv: download,
}));

import { accountingApi } from "@/app/services/ezprep-api";

const getSummary = vi.mocked(accountingApi.getPaymentsSummary);
const getTransactions = vi.mocked(accountingApi.getPaymentsTransactions);

const answer = (data = summaryFixture()) => ({ message: "ok", data });
const page = (rows = [rowFixture()], total = rows.length) => ({
  message: "ok",
  data: rows,
  pagination: { total, page: 1, limit: 20, totalPages: Math.ceil(total / 20) },
});

const openTab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));

async function exportAs(item: string) {
  fireEvent.click(screen.getByRole("button", { name: /Export/ }));
  fireEvent.click(await screen.findByText(item));
}

describe("PaymentsPage", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-14T06:00:00.000Z"));
    url.state.query = "";
    url.replace.mockClear();
    download.mockReset();
    getSummary.mockReset();
    getTransactions.mockReset();
    getSummary.mockResolvedValue(answer());
    getTransactions.mockResolvedValue(page());
  });

  afterEach(() => vi.useRealTimers());

  it("reports the month to date by default", async () => {
    render(<PaymentsPage />);

    const collected = await screen.findByTestId("metric-Collected");
    expect(within(collected).getByText("₹2,360")).toBeInTheDocument();
    expect(within(collected).getByText(/100%/)).toBeInTheDocument();
    expect(getSummary).toHaveBeenCalledWith({ from: "2026-12-01", to: "2026-12-14" });
    expect(screen.getByText(/1 Dec 2026 – 14 Dec 2026/)).toBeInTheDocument();
    expect(screen.getByText("SSC CGL Pack")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Accounting/ })).toHaveAttribute(
      "href",
      "/admin/accounting"
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(getTransactions).not.toHaveBeenCalled();
  });

  it("takes the range from the URL", async () => {
    url.state.query = "from=2026-10-01&to=2026-10-31";
    render(<PaymentsPage />);

    await screen.findByTestId("metric-Collected");
    expect(getSummary).toHaveBeenCalledWith({ from: "2026-10-01", to: "2026-10-31" });
  });

  it("applies a preset through the URL and stays on the same tab", async () => {
    render(<PaymentsPage />);
    await screen.findByTestId("metric-Collected");
    openTab("GST");

    fireEvent.mouseDown(screen.getAllByRole("textbox")[0]);
    fireEvent.click(screen.getAllByRole("textbox")[0]);
    fireEvent.click(await screen.findByText("Last month"));

    await waitFor(() =>
      expect(getSummary).toHaveBeenLastCalledWith({ from: "2026-11-01", to: "2026-11-30" })
    );
    expect(url.replace).toHaveBeenCalledWith(
      "/admin/accounting/payments?from=2026-11-01&to=2026-11-30",
      { scroll: false }
    );
    expect(await screen.findByRole("tab", { name: "GST" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
  });

  it("opens a month from the trend table", async () => {
    render(<PaymentsPage />);
    await screen.findByTestId("metric-Collected");

    fireEvent.click(screen.getByRole("button", { name: "Nov ’26" }));

    await waitFor(() =>
      expect(getSummary).toHaveBeenLastCalledWith({ from: "2026-11-01", to: "2026-11-30" })
    );
  });

  it("marks the months the report is showing", async () => {
    render(<PaymentsPage />);
    await screen.findByTestId("metric-Collected");

    // The fixture's range is December, so November is listed but not marked.
    expect(screen.getAllByText("Showing")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^Dec ’26:/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Nov ’26:/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("warns about anything that would upset a filing", async () => {
    getSummary.mockResolvedValue(
      answer(
        summaryFixture({
          checks: {
            invoicedPaise: 236000,
            uninvoicedOrders: 1,
            uninvoicedPaise: 59000,
            collectedVsInvoicedPaise: 59000,
            duplicateCaptures: 1,
            duplicateCapturePaise: 118000,
            duplicateRefundedPaise: 0,
          },
        })
      )
    );
    render(<PaymentsPage />);

    expect(await screen.findByText(/1 paid order\(s\) worth ₹590 have no invoice/)).toBeInTheDocument();
    expect(screen.getByText("Collected and invoiced differ by ₹590")).toBeInTheDocument();
    expect(screen.getByText(/1 duplicate capture\(s\) worth ₹1,180/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review uninvoiced orders" })).toHaveAttribute(
      "href",
      "/admin/orders?flag=uninvoiced"
    );
  });

  it("shows the GST figures", async () => {
    render(<PaymentsPage />);
    await screen.findByTestId("metric-Collected");

    openTab("GST");

    expect(screen.getByText("Invoiced (2)")).toBeInTheDocument();
    expect(screen.getByText("Less refunds (1)")).toBeInTheDocument();
    expect(screen.getByText("Kerala (32)")).toBeInTheDocument();
    expect(screen.getByText("999293")).toBeInTheDocument();
    expect(screen.getByText("EZ/2026-27/0002")).toBeInTheDocument();
  });

  it("lists sales and refunds, a page at a time", async () => {
    getTransactions.mockResolvedValue(page([rowFixture()], 45));
    render(<PaymentsPage />);
    await screen.findByTestId("metric-Collected");

    openTab("Transactions");

    expect(await screen.findByRole("link", { name: "ORD-1" })).toHaveAttribute(
      "href",
      "/admin/orders/o1"
    );
    expect(screen.getByText("3 Dec 2026")).toBeInTheDocument();
    expect(getTransactions).toHaveBeenLastCalledWith({
      from: "2026-12-01",
      to: "2026-12-14",
      type: "sales",
      page: 1,
      limit: 20,
    });

    fireEvent.click(screen.getByTitle("2"));
    await waitFor(() =>
      expect(getTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: "sales", page: 2 })
      )
    );

    fireEvent.click(screen.getByText("Refunds"));
    await waitFor(() =>
      expect(getTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: "refunds", page: 1 })
      )
    );
  });

  it("recalculates on Refresh", async () => {
    render(<PaymentsPage />);
    await screen.findByTestId("metric-Collected");

    fireEvent.click(screen.getByRole("button", { name: /Refresh/ }));

    await waitFor(() =>
      expect(getSummary).toHaveBeenLastCalledWith({
        from: "2026-12-01",
        to: "2026-12-14",
        refresh: "true",
      })
    );
  });

  it("refreshes, then exports the invoiced sales", async () => {
    getTransactions.mockResolvedValue(
      page([rowFixture(), rowFixture({ id: "o2", orderNumber: "ORD-2", invoiceNumber: null })])
    );
    render(<PaymentsPage />);
    await screen.findByTestId("metric-Collected");

    await exportAs("Sales register (CSV)");

    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(getSummary).toHaveBeenLastCalledWith(expect.objectContaining({ refresh: "true" }));
    expect(getTransactions).toHaveBeenCalledWith(
      expect.objectContaining({ type: "sales", page: 1, limit: 500 })
    );
    const [name, csv] = download.mock.calls[0];
    expect(name).toBe("sales-register-2026-12-01-to-2026-12-14.csv");
    expect(csv).toContain("ORD-1");
    expect(csv).not.toContain("ORD-2");
    expect(await screen.findByText(/1 paid order\(s\) without an invoice/)).toBeInTheDocument();
  });

  it("refuses to export a partial file", async () => {
    getTransactions.mockResolvedValue(page([rowFixture()]));
    render(<PaymentsPage />);
    await screen.findByTestId("metric-Collected");

    await exportAs("Sales register (CSV)");

    expect(await screen.findByText(/Only 1 of 2 rows/)).toBeInTheDocument();
    expect(download).not.toHaveBeenCalled();
  });

  it("exports the GST summary", async () => {
    render(<PaymentsPage />);
    await screen.findByTestId("metric-Collected");

    await exportAs("GST summary (CSV)");

    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(download.mock.calls[0][0]).toBe("gst-summary-2026-12-01-to-2026-12-14.csv");
    expect(getTransactions).not.toHaveBeenCalled();
  });

  it("shows zeros and empty states for a quiet period", async () => {
    const empty = summaryFixture({ products: [], durations: [], trend: [] });
    getSummary.mockResolvedValue(answer(empty));
    render(<PaymentsPage />);

    await screen.findByTestId("metric-Collected");
    expect(screen.getByText("No money in these 12 months")).toBeInTheDocument();
    expect(screen.getAllByText("No sales in this period")).toHaveLength(2);
  });

  it("offers a retry when loading fails", async () => {
    getSummary.mockRejectedValueOnce(new Error("offline"));
    render(<PaymentsPage />);

    expect(await screen.findByText("Failed to load payments")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(await screen.findByTestId("metric-Collected")).toBeInTheDocument();
  });
});
