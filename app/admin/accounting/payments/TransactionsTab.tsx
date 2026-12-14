import { Segmented, Table, Tag, message } from "antd";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  accountingApi,
  formatEzPrepError,
  type TransactionRow,
  type TransactionType,
} from "@/app/services/ezprep-api";
import { durationLabel, formatDay, formatMoney, istDay } from "./helpers";

export function TransactionsTab({
  from,
  to,
  version,
}: {
  from: string;
  to: string;
  /** Changes when the report is refreshed. */
  version: string;
}) {
  const [type, setType] = useState<TransactionType>("sales");
  const [pageSize, setPageSize] = useState(20);
  // A page number belongs to one list; a new range or type starts at page one.
  const list = `${type}|${from}|${to}`;
  const [position, setPosition] = useState({ list, page: 1 });
  const page = position.list === list ? position.page : 1;
  const [rows, setRows] = useState<TransactionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void accountingApi
      .getPaymentsTransactions({ from, to, type, page, limit: pageSize })
      .then((response) => {
        if (cancelled) return;
        setRows(response.data);
        setTotal(response.pagination?.total ?? response.data.length);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setRows([]);
        setTotal(0);
        message.error(formatEzPrepError(error, "Failed to load transactions"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [from, to, type, page, pageSize, version]);

  const money = (value: number) => formatMoney(value);

  return (
    <div className="space-y-3">
      <Segmented
        value={type}
        onChange={(value) => setType(value as TransactionType)}
        options={[
          { label: "Sales", value: "sales" },
          { label: "Refunds", value: "refunds" },
        ]}
      />
      <Table<TransactionRow>
        size="small"
        rowKey="id"
        loading={loading}
        dataSource={rows}
        scroll={{ x: "max-content" }}
        locale={{
          emptyText: type === "sales" ? "No sales in this period" : "No refunds in this period",
        }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          position: ["bottomCenter"],
          onChange: (next, size) => {
            setPageSize(size);
            setPosition({ list, page: size === pageSize ? next : 1 });
          },
        }}
        columns={[
          { title: "Date", dataIndex: "date", render: (date: string) => formatDay(istDay(date)) },
          {
            title: "Invoice",
            dataIndex: "invoiceNumber",
            render: (value: string | null) => value ?? <Tag color="gold">Not invoiced</Tag>,
          },
          {
            title: "Order",
            dataIndex: "orderNumber",
            render: (value: string, row) => (
              <Link href={`/admin/orders/${row.orderId}`}>{value || "Open order"}</Link>
            ),
          },
          {
            title: "Product",
            dataIndex: "productName",
            render: (name: string, row) =>
              `${name} · ${durationLabel(row.durationPreset)}`,
          },
          { title: "State", dataIndex: "state" },
          { title: "Taxable", dataIndex: "taxablePaise", align: "right", render: money },
          { title: "CGST", dataIndex: "cgstPaise", align: "right", render: money },
          { title: "SGST", dataIndex: "sgstPaise", align: "right", render: money },
          { title: "IGST", dataIndex: "igstPaise", align: "right", render: money },
          {
            title: type === "sales" ? "Total" : "Refunded",
            dataIndex: "grossPaise",
            align: "right",
            render: money,
          },
          { title: "Status", dataIndex: "status", render: (status: string) => <Tag>{status}</Tag> },
        ]}
      />
    </div>
  );
}
