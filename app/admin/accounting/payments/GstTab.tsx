import { Alert, Card, Table } from "antd";
import type { PaymentsSummary, TaxAmounts } from "@/app/services/ezprep-api";
import { formatMoney, supplyLabel } from "./helpers";

const amountColumns = [
  ["Taxable value", "taxablePaise"],
  ["CGST", "cgstPaise"],
  ["SGST", "sgstPaise"],
  ["IGST", "igstPaise"],
  ["Total tax", "taxPaise"],
  ["Total", "grossPaise"],
].map(([title, dataIndex]) => ({
  title,
  dataIndex: dataIndex as keyof TaxAmounts,
  align: "right" as const,
  render: (value: number) => formatMoney(value),
}));

export function GstTab({ summary }: { summary: PaymentsSummary }) {
  const { gst } = summary;
  const headline = [
    { key: "sales", label: `Invoiced (${gst.sales.invoices})`, ...gst.sales },
    { key: "refunds", label: `Less refunds (${gst.refunds.count})`, ...gst.refunds },
    { key: "net", label: "Net", ...gst.net },
  ];

  return (
    <div className="space-y-4">
      <Alert
        type="info"
        showIcon
        message="Confirm refund treatment with your accountant before filing"
        description="Figures come from tax invoices dated in this period (IST). No credit notes are issued, so refunds are shown as adjustments in the period they completed."
      />
      <Card size="small" title="Outward supplies">
        <Table
          size="small"
          rowKey="key"
          dataSource={headline}
          pagination={false}
          scroll={{ x: true }}
          columns={[{ title: "", dataIndex: "label" }, ...amountColumns]}
        />
      </Card>
      <Card size="small" title="By place of supply (net, unregistered buyers)">
        <Table
          size="small"
          rowKey={(row) => `${row.stateCode}-${row.taxRate}-${row.supplyType}`}
          dataSource={gst.byPlace}
          pagination={false}
          scroll={{ x: true }}
          locale={{ emptyText: "No invoices in this period" }}
          columns={[
            {
              title: "State",
              dataIndex: "state",
              render: (state: string, row) => `${state} (${row.stateCode})`,
            },
            { title: "Supply", dataIndex: "supplyType", render: supplyLabel },
            { title: "Rate", dataIndex: "taxRate", render: (rate: number) => `${rate}%` },
            { title: "Invoices", dataIndex: "invoices", align: "right" },
            ...amountColumns,
          ]}
        />
      </Card>
      <Card size="small" title="SAC summary (net)">
        <Table
          size="small"
          rowKey={(row) => `${row.sacCode}-${row.taxRate}`}
          dataSource={gst.bySac}
          pagination={false}
          scroll={{ x: true }}
          locale={{ emptyText: "No invoices in this period" }}
          columns={[
            { title: "SAC", dataIndex: "sacCode" },
            { title: "Description", dataIndex: "sacDescription" },
            { title: "Rate", dataIndex: "taxRate", render: (rate: number) => `${rate}%` },
            { title: "Invoices", dataIndex: "invoices", align: "right" },
            ...amountColumns,
          ]}
        />
      </Card>
      <Card size="small" title="Invoices issued">
        <Table
          size="small"
          rowKey={(row) => `${row.prefix}-${row.financialYear}`}
          dataSource={gst.series}
          pagination={false}
          scroll={{ x: true }}
          locale={{ emptyText: "No invoices in this period" }}
          columns={[
            { title: "Series", dataIndex: "prefix" },
            { title: "Financial year", dataIndex: "financialYear" },
            { title: "From", dataIndex: "firstNumber" },
            { title: "To", dataIndex: "lastNumber" },
            { title: "Count", dataIndex: "count", align: "right" },
            { title: "Numbers not in period", dataIndex: "gaps", align: "right" },
          ]}
        />
      </Card>
    </div>
  );
}
