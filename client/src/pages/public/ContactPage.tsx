import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Clock, MessageSquare, ArrowRight } from 'lucide-react';
import { PolicyPageShell } from '../../components/common/PolicyPageShell';

const ContactPage: React.FC = () => {
  return (
    <PolicyPageShell
      title="Contact & Support"
      subtitle="Need help with an order, payment, or campus print counter? Reach out below."
      lastUpdated="September 2026"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <Mail className="w-4 h-4 text-blue-600" />
            <span>Support Email</span>
          </div>
          <p className="text-xs text-slate-500">
            For order issues, payment queries, or refund support:
          </p>
          <a
            href="mailto:support@campusprint.in"
            className="inline-block text-sm font-semibold text-blue-600 hover:underline break-all"
          >
            support@campusprint.in
          </a>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <MapPin className="w-4 h-4 text-blue-600" />
            <span>Campus Pickup Counters</span>
          </div>
          <p className="text-xs text-slate-500">
            Authorized CampusPrint stationery shops at Parul University campus.
          </p>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 pt-0.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>During campus shop working hours</span>
          </div>
        </div>
      </div>

      <section className="space-y-2 pt-1">
        <h2 className="!text-base sm:!text-lg font-bold text-slate-900 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-blue-600" />
          <span>Before You Email Us</span>
        </h2>
        <p>
          To help us resolve your request quickly, please include the following details in your message:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Your <strong>full name</strong> and <strong>enrollment or mobile number</strong>.</li>
          <li>Your <strong>4-digit pickup token</strong> or <strong>order ID</strong> (if an order was created).</li>
          <li>A brief note or screenshot if you encountered a payment or print quality issue.</li>
        </ul>
      </section>

      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <span className="text-xs text-slate-500">
          Already placed an order? Check live status in your dashboard.
        </span>
        <Link
          to="/login"
          className="px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors flex-shrink-0"
        >
          <span>Go to Student Login</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </PolicyPageShell>
  );
};

export default ContactPage;
