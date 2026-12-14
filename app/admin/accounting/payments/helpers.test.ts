import { describe, expect, it } from "vitest";
import { rowFixture, summaryFixture } from "./fixtures";
import {
  formatMoney,
  gstSummaryCsv,
  istDay,
  monthRange,
  percentChange,
  rangeFromQuery,
  rangePresets,
  toCsv,
  transactionsCsv,
} from "./helpers";

const preset = (today: string, label: string) => {
  const found = rangePresets(today).find((item) => item.label === label);
  return [found?.from, found?.to];
};

describe("payment report dates", () => {
  it("reads the day in India, not in UTC", () => {
    expect(istDay("2026-11-30T18:29:59.000Z")).toBe("2026-11-30");
    expect(istDay("2026-11-30T18:30:00.000Z")).toBe("2026-12-01");
  });

  it("offers months, quarters and April to March years", () => {
    expect(preset("2026-12-14", "This month")).toEqual(["2026-12-01", "2026-12-14"]);
    expect(preset("2026-12-14", "Last month")).toEqual(["2026-11-01", "2026-11-30"]);
    expect(preset("2026-12-14", "This quarter")).toEqual(["2026-10-01", "2026-12-14"]);
    expect(preset("2026-12-14", "Last quarter")).toEqual(["2026-07-01", "2026-09-30"]);
    expect(preset("2026-12-14", "This financial year")).toEqual(["2026-04-01", "2026-12-14"]);
    expect(preset("2026-12-14", "Last financial year")).toEqual(["2025-04-01", "2026-03-31"]);
  });

  it("crosses the year boundary", () => {
    expect(preset("2027-01-05", "Last month")).toEqual(["2026-12-01", "2026-12-31"]);
    expect(preset("2027-01-05", "Last quarter")).toEqual(["2026-10-01", "2026-12-31"]);
    expect(preset("2027-03-31", "This financial year")).toEqual(["2026-04-01", "2027-03-31"]);
    expect(preset("2027-04-01", "This financial year")).toEqual(["2027-04-01", "2027-04-01"]);
  });

  it("stops the current month at today", () => {
    expect(monthRange("2026-12", "2026-12-14")).toEqual({ from: "2026-12-01", to: "2026-12-14" });
    expect(monthRange("2026-02", "2026-12-14")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
  });

  it("keeps a valid range from the URL", () => {
    expect(rangeFromQuery("2026-10-01", "2026-10-31", "2026-12-14")).toEqual({
      from: "2026-10-01",
      to: "2026-10-31",
    });
  });

  it.each([
    [null, null],
    ["2026-10-01", null],
    ["2026-02-30", "2026-03-01"],
    ["2026-10-31", "2026-10-01"],
    ["2020-01-01", "2026-01-01"],
    ["nonsense", "2026-01-01"],
  ])("falls back to the month to date for %s to %s", (from, to) => {
    expect(rangeFromQuery(from, to, "2026-12-14")).toEqual({
      from: "2026-12-01",
      to: "2026-12-14",
    });
  });
});

describe("payment report numbers", () => {
  it("puts the minus sign before the rupee sign", () => {
    expect(formatMoney(-150050)).toBe("−₹1,500.5");
    expect(formatMoney(150000)).toBe("₹1,500");
  });

  it("has no percentage when the earlier period was empty", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(10, 0)).toBeNull();
  });
});

describe("payment report CSV", () => {
  it("quotes separators and defuses formulas but not numbers", () => {
    expect(toCsv([['a,b', 'say "hi"', "=1+1", "@x", -90]])).toBe(
      `"a,b","say ""hi""",'=1+1,'@x,-90`
    );
  });

  it("leaves uninvoiced orders out of the sales register", () => {
    const csv = transactionsCsv(
      [rowFixture(), rowFixture({ id: "o2", orderNumber: "ORD-2", invoiceNumber: null })],
      "sales"
    );
    const lines = csv.split("\r\n");

    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("Invoice date,Invoice number");
    expect(lines[1]).toBe(
      "2026-12-03,EZ/2026-27/0001,ORD-1,SSC CGL Pack,12 months,Anu,Kerala,32,Intra-state,18,1000,90,90,0,1180,PAID"
    );
  });

  it("keeps every refund, marking those without an invoice", () => {
    const csv = transactionsCsv(
      [rowFixture({ invoiceNumber: null, status: "FULL" })],
      "refunds"
    );

    expect(csv).toContain("Not invoiced");
    expect(csv).toContain("Refund amount");
  });

  it("writes the GST summary with invoiced, refunded and net figures", () => {
    const csv = gstSummaryCsv(summaryFixture());

    expect(csv).toContain("GST summary,2026-12-01,2026-12-14");
    expect(csv).toContain("Invoiced,2,2000,180,180,0,360,2360");
    expect(csv).toContain("Less refunds,1,100,9,9,0,18,118");
    expect(csv).toContain("Kerala,32,Intra-state,18,2,2000,180,180,0,360,2360");
    expect(csv).toContain("EZ,2026-27,EZ/2026-27/0001,EZ/2026-27/0002,2,0");
  });
});
