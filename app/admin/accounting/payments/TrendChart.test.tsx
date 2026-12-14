import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TrendChart } from "./TrendChart";

describe("TrendChart", () => {
  const trend = [
    { month: "2026-10", collectedPaise: 0, refundedPaise: 0 },
    { month: "2026-11", collectedPaise: 100000, refundedPaise: 500 },
  ];

  it("scales both series against the largest month", () => {
    const { container } = render(<TrendChart trend={trend} isSelected={() => false} onSelectMonth={vi.fn()} />);

    const heights = (series: string) =>
      [...container.querySelectorAll<HTMLElement>(`[data-series="${series}"]`)].map(
        (bar) => bar.style.height
      );
    expect(heights("collectedPaise")).toEqual(["0%", "100%"]);
    // Small, but still visible.
    expect(heights("refundedPaise")).toEqual(["0%", "2%"]);
    expect(screen.getByText("Collected")).toBeInTheDocument();
    expect(screen.getByText("Refunded")).toBeInTheDocument();
  });

  it("names each month and reports the one chosen", () => {
    const onSelectMonth = vi.fn();
    render(
      <TrendChart
        trend={trend}
        isSelected={(month) => month === "2026-10"}
        onSelectMonth={onSelectMonth}
      />
    );

    expect(screen.getByRole("button", { name: /Oct/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Nov/ })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(
      screen.getByRole("button", { name: "Nov ’26: collected ₹1,000, refunded ₹5" })
    );

    expect(onSelectMonth).toHaveBeenCalledWith("2026-11");
  });
});
