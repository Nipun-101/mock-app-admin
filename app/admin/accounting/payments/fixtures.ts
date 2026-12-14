import type {
  PaymentsSummary,
  PeriodTotals,
  TransactionRow,
} from "@/app/services/ezprep-api";

const tax = {
  grossPaise: 236000,
  taxablePaise: 200000,
  cgstPaise: 18000,
  sgstPaise: 18000,
  igstPaise: 0,
  taxPaise: 36000,
};

const totals: PeriodTotals = {
  collectedPaise: 236000,
  paymentCount: 2,
  refundedPaise: 11800,
  refundCount: 1,
  netPaise: 224200,
  paidOrders: 2,
  buyers: 2,
  averageOrderPaise: 118000,
  gstPaise: 34200,
};

export function summaryFixture(
  overrides: Partial<PaymentsSummary> = {}
): PaymentsSummary {
  return {
    computedAt: "2026-12-14T06:00:00.000Z",
    freshUntil: "2026-12-14T07:00:00.000Z",
    range: { from: "2026-12-01", to: "2026-12-14" },
    previousRange: { from: "2026-11-01", to: "2026-11-14" },
    totals,
    previous: {
      ...totals,
      collectedPaise: 118000,
      refundedPaise: 0,
      netPaise: 118000,
      paidOrders: 2,
    },
    checks: {
      invoicedPaise: 236000,
      uninvoicedOrders: 0,
      uninvoicedPaise: 0,
      collectedVsInvoicedPaise: 0,
      duplicateCaptures: 0,
      duplicateCapturePaise: 0,
      duplicateRefundedPaise: 0,
    },
    gst: {
      sales: { ...tax, invoices: 2 },
      refunds: {
        grossPaise: 11800,
        taxablePaise: 10000,
        cgstPaise: 900,
        sgstPaise: 900,
        igstPaise: 0,
        taxPaise: 1800,
        count: 1,
      },
      net: { ...tax, grossPaise: 224200, taxPaise: 34200 },
      byPlace: [
        { ...tax, stateCode: "32", state: "Kerala", taxRate: 18, supplyType: "INTRA_STATE", invoices: 2 },
      ],
      bySac: [
        { ...tax, sacCode: "999293", sacDescription: "Online coaching", taxRate: 18, invoices: 2 },
      ],
      series: [
        {
          prefix: "EZ",
          financialYear: "2026-27",
          firstNumber: "EZ/2026-27/0001",
          lastNumber: "EZ/2026-27/0002",
          count: 2,
          gaps: 0,
        },
      ],
    },
    products: [
      { productId: "p1", productName: "SSC CGL Pack", orders: 2, amountPaise: 236000, refundedPaise: 11800 },
    ],
    durations: [{ durationPreset: "12M", orders: 2, amountPaise: 236000 }],
    trend: [
      { month: "2026-11", collectedPaise: 118000, refundedPaise: 0 },
      { month: "2026-12", collectedPaise: 236000, refundedPaise: 11800 },
    ],
    ...overrides,
  };
}

export function rowFixture(
  overrides: Partial<TransactionRow> = {}
): TransactionRow {
  return {
    id: "o1",
    orderId: "o1",
    date: "2026-12-02T20:00:00.000Z",
    orderNumber: "ORD-1",
    invoiceNumber: "EZ/2026-27/0001",
    productName: "SSC CGL Pack",
    durationPreset: "12M",
    buyerName: "Anu",
    state: "Kerala",
    stateCode: "32",
    supplyType: "INTRA_STATE",
    taxRate: 18,
    grossPaise: 118000,
    taxablePaise: 100000,
    cgstPaise: 9000,
    sgstPaise: 9000,
    igstPaise: 0,
    taxPaise: 18000,
    status: "PAID",
    ...overrides,
  };
}
