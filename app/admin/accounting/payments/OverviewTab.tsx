import { Button, Card, Table, Tag, Typography } from "antd";
import type { PaymentsSummary } from "@/app/services/ezprep-api";
import { durationLabel, formatMoney, formatMonth, monthInRange } from "./helpers";
import { TrendChart } from "./TrendChart";

const { Paragraph } = Typography;

export function OverviewTab({
  summary,
  onSelectMonth,
}: {
  summary: PaymentsSummary;
  onSelectMonth: (month: string) => void;
}) {
  const sold = summary.products.reduce((total, row) => total + row.amountPaise, 0);
  const months = summary.trend
    .filter((row) => row.collectedPaise || row.refundedPaise)
    .reverse();

  return (
    <div className="space-y-4">
      <Card size="small" title="Last 12 months">
        <Paragraph type="secondary" className="!mb-2">
          Select a month to show the whole report for it. Highlighted months are in the
          report now.
        </Paragraph>
        <TrendChart
          trend={summary.trend}
          isSelected={(month) => monthInRange(month, summary.range)}
          onSelectMonth={onSelectMonth}
        />
        <Table
          className="mt-3"
          size="small"
          rowKey="month"
          dataSource={months}
          pagination={false}
          scroll={{ x: true, y: 240 }}
          locale={{ emptyText: "No money in these 12 months" }}
          columns={[
            {
              title: "Month",
              dataIndex: "month",
              render: (month: string) => (
                <>
                  <Button type="link" className="px-0" onClick={() => onSelectMonth(month)}>
                    {formatMonth(month)}
                  </Button>
                  {monthInRange(month, summary.range) ? (
                    <Tag color="blue" className="ml-2">
                      Showing
                    </Tag>
                  ) : null}
                </>
              ),
            },
            { title: "Collected", dataIndex: "collectedPaise", align: "right", render: formatMoney },
            { title: "Refunded", dataIndex: "refundedPaise", align: "right", render: formatMoney },
            {
              title: "Net",
              key: "net",
              align: "right",
              render: (_value: unknown, row) => formatMoney(row.collectedPaise - row.refundedPaise),
            },
          ]}
        />
      </Card>

      <Card size="small" title="Money by product">
        <Table
          size="small"
          rowKey="productId"
          dataSource={summary.products}
          pagination={false}
          scroll={{ x: true }}
          locale={{ emptyText: "No sales in this period" }}
          columns={[
            {
              title: "Product",
              dataIndex: "productName",
              render: (name: string, row) => (
                <div className="min-w-[10rem]">
                  <p className="mb-1 font-medium">{name}</p>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#1677ff]"
                      style={{ width: `${sold ? (row.amountPaise / sold) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ),
            },
            { title: "Orders", dataIndex: "orders", align: "right" },
            { title: "Sales", dataIndex: "amountPaise", align: "right", render: formatMoney },
            {
              title: "Share",
              key: "share",
              align: "right",
              render: (_value: unknown, row) =>
                `${sold ? Math.round((row.amountPaise / sold) * 100) : 0}%`,
            },
            { title: "Refunded", dataIndex: "refundedPaise", align: "right", render: formatMoney },
          ]}
        />
      </Card>

      <Card size="small" title="Sales by plan length">
        <Table
          size="small"
          rowKey="durationPreset"
          dataSource={summary.durations}
          pagination={false}
          scroll={{ x: true }}
          locale={{ emptyText: "No sales in this period" }}
          columns={[
            { title: "Plan", dataIndex: "durationPreset", render: durationLabel },
            { title: "Orders", dataIndex: "orders", align: "right" },
            { title: "Sales", dataIndex: "amountPaise", align: "right", render: formatMoney },
          ]}
        />
      </Card>
    </div>
  );
}
