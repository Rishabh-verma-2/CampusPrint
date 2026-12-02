import React from 'react';
import { PolicyPageShell } from '../../components/common/PolicyPageShell';

const RefundPolicyPage: React.FC = () => {
  return (
    <PolicyPageShell
      title="Refund & Cancellation Policy"
      subtitle="Clear guidelines for order cancellations, failed transactions, and refunds."
      lastUpdated="September 2026"
    >
      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          1. Cancellations Before Printing
        </h2>
        <p>
          If your order is still queued and the print vendor has not yet accepted or started printing it, eligible cancellations receive a full refund back to the original payment method.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          2. Orders Already Printing or Ready
        </h2>
        <p>
          Because every document is custom-printed on demand, orders that are already in progress, printed and packed, or collected cannot be cancelled or refunded—except in cases of verified print defects or incorrect fulfillment by the vendor.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          3. Vendor Cancellations & Unfulfilled Orders
        </h2>
        <p>
          If a campus print shop declines or cannot complete your paid order (for example, due to printer downtime or shop closure), your order is marked cancelled and a full refund is initiated.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          4. Failed or Interrupted Payments
        </h2>
        <p>
          If funds are debited during a failed or timed-out payment attempt without order confirmation, the payment gateway automatically reconciles and reverses the amount to your source account.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          5. Refund Processing Timeline
        </h2>
        <p>
          Approved refunds are processed to your original UPI ID, card, or bank account and typically reflect within <strong>5–7 business days</strong> depending on your bank or payment provider. For assistance, email{' '}
          <a
            href="mailto:support@campusprint.in"
            className="text-blue-600 hover:underline font-medium"
          >
            support@campusprint.in
          </a>{' '}
          with your 4-digit pickup token or order ID.
        </p>
      </section>
    </PolicyPageShell>
  );
};

export default RefundPolicyPage;
