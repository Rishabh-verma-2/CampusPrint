import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

type PortalRole = 'student' | 'vendor' | 'admin';

interface AuthPageShellProps {
  role: PortalRole;
  title: string;
  subtitle: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}

const portalLinks: { role: PortalRole; label: string; to: string }[] = [
  { role: 'student', label: 'Student Login', to: '/login' },
  { role: 'vendor', label: 'Vendor Portal', to: '/vendor/login' },
  { role: 'admin', label: 'Admin Console', to: '/admin/login' },
];

/**
 * Shared responsive shell for public authentication pages (Student, Vendor, Admin).
 * Keeps navigation in normal document flow to avoid overlaps on small mobile screens.
 */
export const AuthPageShell: React.FC<AuthPageShellProps> = ({
  role,
  title,
  subtitle,
  badge,
  children,
}) => {
  const otherPortals = portalLinks.filter((p) => p.role !== role);

  return (
    <div className="w-full min-h-dvh bg-slate-50 flex flex-col justify-between px-4 py-6 sm:py-8 selection:bg-blue-100 selection:text-blue-900">
      {/* Top Bar */}
      <div className="w-full max-w-md mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to CampusPrint</span>
        </Link>
      </div>

      {/* Main Content */}
      <div className="w-full max-w-md mx-auto my-auto py-6 sm:py-8">
        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center mb-3 hover:opacity-90 transition-opacity"
          >
            <BrandLogo size="lg" />
          </Link>

          {badge && <div className="mt-1 mb-2.5 flex justify-center">{badge}</div>}

          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600">{subtitle}</p>
        </div>

        <div className="mt-6 bg-white border border-slate-200/90 py-6 px-5 sm:py-8 sm:px-8 rounded-2xl shadow-sm">
          {children}
        </div>
      </div>

      {/* Bottom Portal Switcher */}
      <div className="w-full max-w-md mx-auto text-center pt-2">
        <div className="inline-flex items-center gap-3 text-xs text-slate-500">
          {otherPortals.map((portal, idx) => (
            <React.Fragment key={portal.role}>
              {idx > 0 && <span className="text-slate-300">•</span>}
              <Link
                to={portal.to}
                className="hover:text-blue-600 font-medium transition-colors"
              >
                {portal.label}
              </Link>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
