import { beforeEach, describe, expect, it, vi } from "vitest";
import { accountingApi } from "./accounting";
import { ezPrepApiClient } from "./browser-client";

vi.mock("./browser-client", () => ({ ezPrepApiClient: { get: vi.fn() } }));

const get = vi.mocked(ezPrepApiClient.get);

describe("accountingApi", () => {
  beforeEach(() => get.mockReset());

  it("keeps the overview paths", () => {
    accountingApi.getOverview();
    accountingApi.getPaidUsersByProduct();

    expect(get).toHaveBeenNthCalledWith(1, "/v1/admin/accounting/overview");
    expect(get).toHaveBeenNthCalledWith(2, "/v1/admin/accounting/paid-users-by-product");
  });

  it("asks for a range summary", () => {
    accountingApi.getPaymentsSummary({ from: "2026-11-01", to: "2026-11-30" });

    expect(get).toHaveBeenCalledWith("/v1/admin/accounting/payments/summary", {
      searchParams: { from: "2026-11-01", to: "2026-11-30" },
    });
  });

  it("asks for one page of transactions", () => {
    const params = {
      from: "2026-11-01",
      to: "2026-11-30",
      type: "refunds" as const,
      page: 2,
      limit: 50,
    };
    accountingApi.getPaymentsTransactions(params);

    expect(get).toHaveBeenCalledWith("/v1/admin/accounting/payments/transactions", {
      searchParams: params,
    });
  });
});
