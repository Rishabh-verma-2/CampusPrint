import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';

const portalLinks = [
  { label: 'Student Login', to: '/login' },
  { label: 'Vendor Portal', to: '/vendor/login' },
  { label: 'Admin Console', to: '/admin/login' },
];

const legalLinks = [
  { label: 'Terms & Conditions', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Refund Policy', to: '/refund-policy' },
  { label: 'Contact & Support', to: '/contact' },
];

export const Footer: React.FC = () => {
  return (
    <footer className="bg-slate-50 border-t border-slate-200 text-slate-600 text-xs pt-10 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-200/80">
          {/* Brand Summary */}
          <div className="md:col-span-5 space-y-2.5">
            <Link to="/" className="inline-flex hover:opacity-90 transition-opacity">
              <BrandLogo size="xs" />
            </Link>
            <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
              Queue-free campus printing. Upload PDFs, pay online, and collect with a 4-digit pickup token.
            </p>
          </div>

          {/* Link Columns: 2 side-by-side columns on phone, aligned right on laptop */}
          <div className="md:col-span-7 grid grid-cols-2 gap-6 sm:gap-8">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-900 mb-3">
                Portals
              </p>
              <ul className="space-y-2">
                {portalLinks.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-xs text-slate-500 hover:text-blue-600 transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-900 mb-3">
                Legal &amp; Support
              </p>
              <ul className="space-y-2">
                {legalLinks.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-xs text-slate-500 hover:text-blue-600 transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Row */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
          <p>© {new Date().getFullYear()} CampusPrint. All rights reserved.</p>
          <a
            href="mailto:support@campusprint.in"
            className="hover:text-slate-600 transition-colors"
          >
            support@campusprint.in
          </a>
        </div>
      </div>
    </footer>
  );
};
