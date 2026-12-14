import { Alert } from "antd";
import Link from "next/link";
import type { PaymentsSummary } from "@/app/services/ezprep-api";
import { formatMoney } from "./helpers";

/** Anything that would make a filing disagree with the money received. */
export function ChecksBanner({ summary }: { summary: PaymentsSummary }) {
  const { checks } = summary;
  return (
    <div className="space-y-2">
      {checks.uninvoicedOrders > 0 ? (
        <Alert
          type="warning"
          showIcon
          message={`${checks.uninvoicedOrders} paid order(s) worth ${formatMoney(checks.uninvoicedPaise)} have no invoice`}
          description={
            <>
              They are not in the GST figures or the sales register.{" "}
              <Link href="/admin/orders?flag=uninvoiced">Review uninvoiced orders</Link>
            </>
          }
        />
      ) : null}
      {checks.collectedVsInvoicedPaise !== 0 ? (
        <Alert
          type="info"
          showIcon
          message={`Collected and invoiced differ by ${formatMoney(checks.collectedVsInvoicedPaise)}`}
          description={`Invoiced in this period: ${formatMoney(checks.invoicedPaise)}. Check for orders without an invoice, or payments captured on a different day from the order.`}
        />
      ) : null}
      {checks.duplicateCaptures > 0 ? (
        <Alert
          type="info"
          showIcon
          message={`${checks.duplicateCaptures} duplicate capture(s) worth ${formatMoney(checks.duplicateCapturePaise)}`}
          description={`Not counted as revenue. ${formatMoney(checks.duplicateRefundedPaise)} of duplicate captures was refunded in this period.`}
        />
      ) : null}
    </div>
  );
}
