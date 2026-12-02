import React from 'react';
import { PolicyPageShell } from '../../components/common/PolicyPageShell';

const PrivacyPage: React.FC = () => {
  return (
    <PolicyPageShell
      title="Privacy Policy"
      subtitle="How CampusPrint handles your personal details, uploaded PDFs, and payment data."
      lastUpdated="September 2026"
    >
      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          1. Information We Collect
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li><strong>Student details:</strong> Full name and enrollment number or mobile number used to identify your print orders.</li>
          <li><strong>Order metadata:</strong> Selected print shop, page count, print preferences, pickup token, and order status history.</li>
          <li><strong>Uploaded PDFs:</strong> Documents submitted for printing (including page-sliced print files).</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          2. Automatic Document Deletion
        </h2>
        <p>
          Your privacy matters. Uploaded PDF files are stored securely solely to transmit your print job to your chosen campus print shop. Once your order handover is verified at the counter—or when an order is cancelled or closed—the document file is permanently deleted from storage.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          3. Payment Security
        </h2>
        <p>
          Online payments via UPI, cards, or wallets are processed through encrypted payment gateway infrastructure (Cashfree). CampusPrint never collects or stores your card numbers, CVV, UPI PIN, or bank account credentials.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          4. How Information Is Shared
        </h2>
        <p>
          We do not sell or rent user data. Order details and your print file are shared only with the specific campus stationery shop fulfilling your order, payment providers processing your transaction, and campus administrators handling support or refund inquiries.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          5. Contact for Privacy Requests
        </h2>
        <p>
          For questions about your order data or privacy practices, contact us at{' '}
          <a
            href="mailto:support@campusprint.in"
            className="text-blue-600 hover:underline font-medium"
          >
            support@campusprint.in
          </a>
          .
        </p>
      </section>
    </PolicyPageShell>
  );
};

export default PrivacyPage;
