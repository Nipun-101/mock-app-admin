import { ezPrepApiClient } from "./browser-client";
import { ApiItemResponse, ApiListResponse } from "./envelope";

export interface MoneyTotal {
  currency: string;
  amountPaise: number;
}

export interface AccountingOverview {
  computedAt: string;
  freshUntil: string;
  people: {
    paidUsers: number;
    freeUsers: number;
    learners: number;
  };
  entitlements: {
    issued: number;
    active: number;
    expired: number;
    revoked: number;
  };
  orders: {
    paid: number;
    refunded: number;
    pending: number;
    failed: number;
    expired: number;
    cancelled: number;
  };
  catalog: {
    products: {
      published: number;
      draft: number;
      archived: number;
    };
    offers: {
      active: number;
      inactive: number;
    };
  };
  money: {
    paymentsReceived: MoneyTotal[];
    refundsIssued: MoneyTotal[];
    duplicateCaptureRefunds: MoneyTotal[];
    netReceipts: MoneyTotal[];
    taxOnPaidOrders: MoneyTotal[];
    invoicesIssued: number;
  };
}

export interface PaidUsersByProductRow {
  productId: string;
  productName: string;
  productCode?: string;
  userCount: number;
}

export interface PaidUsersByProduct {
  paidUsers: number;
  products: PaidUsersByProductRow[];
}

export interface TaxAmounts {
  grossPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
}

export interface PeriodTotals {
  collectedPaise: number;
  paymentCount: number;
  refundedPaise: number;
  refundCount: number;
  netPaise: number;
  paidOrders: number;
  buyers: number;
  averageOrderPaise: number;
  gstPaise: number;
}

export interface GstPlaceRow extends TaxAmounts {
  stateCode: string;
  state: string;
  taxRate: number;
  supplyType: string;
  invoices: number;
}

export interface GstSacRow extends TaxAmounts {
  sacCode: string;
  sacDescription: string;
  taxRate: number;
  invoices: number;
}

export interface InvoiceSeriesRow {
  prefix: string;
  financialYear: string;
  firstNumber: string;
  lastNumber: string;
  count: number;
  gaps: number;
}

export interface PaymentsSummary {
  computedAt: string;
  freshUntil: string;
  range: { from: string; to: string };
  previousRange: { from: string; to: string };
  totals: PeriodTotals;
  previous: PeriodTotals;
  checks: {
    invoicedPaise: number;
    uninvoicedOrders: number;
    uninvoicedPaise: number;
    collectedVsInvoicedPaise: number;
    duplicateCaptures: number;
    duplicateCapturePaise: number;
    duplicateRefundedPaise: number;
  };
  gst: {
    sales: TaxAmounts & { invoices: number };
    refunds: TaxAmounts & { count: number };
    net: TaxAmounts;
    byPlace: GstPlaceRow[];
    bySac: GstSacRow[];
    series: InvoiceSeriesRow[];
  };
  products: Array<{
    productId: string;
    productName: string;
    productCode?: string;
    orders: number;
    amountPaise: number;
    refundedPaise: number;
  }>;
  durations: Array<{
    durationPreset: string;
    orders: number;
    amountPaise: number;
  }>;
  trend: Array<{
    month: string;
    collectedPaise: number;
    refundedPaise: number;
  }>;
}

export type TransactionType = "sales" | "refunds";

export interface TransactionRow extends TaxAmounts {
  id: string;
  orderId: string;
  date: string;
  orderNumber: string;
  invoiceNumber: string | null;
  productName: string;
  durationPreset: string;
  buyerName: string;
  state: string;
  stateCode: string;
  supplyType: string;
  taxRate: number;
  status: string;
}

export const accountingApi = {
  getOverview() {
    return ezPrepApiClient.get<ApiItemResponse<AccountingOverview>>(
      "/v1/admin/accounting/overview"
    );
  },

  getPaidUsersByProduct() {
    return ezPrepApiClient.get<ApiItemResponse<PaidUsersByProduct>>(
      "/v1/admin/accounting/paid-users-by-product"
    );
  },

  getPaymentsSummary(params: { from: string; to: string; refresh?: "true" }) {
    return ezPrepApiClient.get<ApiItemResponse<PaymentsSummary>>(
      "/v1/admin/accounting/payments/summary",
      { searchParams: params }
    );
  },

  getPaymentsTransactions(params: {
    from: string;
    to: string;
    type: TransactionType;
    page: number;
    limit: number;
  }) {
    return ezPrepApiClient.get<ApiListResponse<TransactionRow>>(
      "/v1/admin/accounting/payments/transactions",
      { searchParams: params }
    );
  },
};
