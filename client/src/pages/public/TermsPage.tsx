import React from 'react';
import { PolicyPageShell } from '../../components/common/PolicyPageShell';

const TermsPage: React.FC = () => {
  return (
    <PolicyPageShell
      title="Terms & Conditions"
      subtitle="Rules and guidelines for using the CampusPrint document printing platform."
      lastUpdated="September 2026"
    >
      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          1. Platform Overview
        </h2>
        <p>
          CampusPrint provides an online print ordering system connecting campus students with authorized campus stationery and print vendors. By accessing or placing an order through CampusPrint, you agree to these terms.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          2. Account Access & Eligibility
        </h2>
        <p>
          Students sign in using their full name and valid enrollment number or mobile number. You are responsible for providing accurate details so print vendors can verify and hand over your order. Vendor and Administrator portals are restricted to authorized personnel only.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          3. Document Uploads & Acceptable Use
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Only upload valid PDF documents intended for lawful academic or personal printing.</li>
          <li>You confirm that you have the right to print the uploaded files and that the content does not violate copyright or applicable laws.</li>
          <li>CampusPrint and partner print shops reserve the right to reject or cancel orders containing prohibited, harmful, or corrupted files.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          4. Pricing & Payments
        </h2>
        <p>
          Print charges are calculated transparently before checkout based on page count, print color (Black &amp; White or Color), single/double-sided selection, copies, and any applicable platform convenience fee. Payments are settled online prior to print queueing.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          5. Order Collection & Pickup Token
        </h2>
        <p>
          Upon successful payment, a 4-digit pickup token is generated for your order. You must present this pickup token at the selected campus print counter to collect your printed documents during shop operating hours.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900">
          6. Service Availability & Updates
        </h2>
        <p>
          CampusPrint may update print limits, fees, or these terms as campus operations evolve. Continued use of the service after updates indicates acceptance of the revised terms.
        </p>
      </section>
    </PolicyPageShell>
  );
};

export default TermsPage;
