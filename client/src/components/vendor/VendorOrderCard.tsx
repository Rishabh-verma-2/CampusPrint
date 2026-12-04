import React from 'react';
import {
  User as UserIcon,
  Hash,
  FileText,
  Printer,
  Check,
  CheckCircle2,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { StatusBadge } from '../ui';
import { buildAuthenticatedFileUrl } from '../../utils/authStorage';
import type { PrintJob } from '../../types';

interface VendorOrderCardProps {
  job: PrintJob;
  isActionPending: boolean;
  onAction: (action: 'accept' | 'start' | 'ready', id: string) => void;
  onVerifyReady: (job: PrintJob) => void;
  onView: (id: string) => void;
  idPrefix?: string;
}

export const VendorOrderCard: React.FC<VendorOrderCardProps> = ({
  job,
  isActionPending,
  onAction,
  onVerifyReady,
  onView,
  idPrefix = 'order',
}) => {
  const docList = Array.isArray(job.documentIds) ? (job.documentIds as any[]) : [];
  const primaryDoc =
    docList.length > 0 && typeof docList[0] === 'object'
      ? (docList[0] as { originalName?: string; pageCount?: number })
      : job.documentId && typeof job.documentId === 'object'
      ? (job.documentId as { originalName?: string; pageCount?: number })
      : null;

  const extraDocCount = Math.max(0, docList.length - 1);
  const studentObj =
    typeof job.studentId === 'object'
      ? (job.studentId as { name?: string; phone?: string; enrollmentNumber?: string })
      : null;
  const customerName = job.customerName || studentObj?.name || 'Walk-in Student';
  const customerIdentifier =
    job.customerIdentifier || studentObj?.enrollmentNumber || studentObj?.phone || '';

  const isCustomPages = Boolean(
    job.isCustomPdf || (job.printConfig?.pageRanges && job.printConfig.pageRanges !== 'all')
  );
  const canOpenFile = ['ACCEPTED', 'PRINTING', 'READY'].includes(job.status);
  const fileUrl = canOpenFile ? buildAuthenticatedFileUrl(`/api/print-jobs/${job._id}/file`) : undefined;
  const payout = job.pricing?.vendorAmount ?? job.pricing?.subtotal ?? job.pricing?.total ?? 0;

  return (
    <div
      className={`bg-white rounded-2xl border p-4 sm:p-5 transition-all flex flex-col justify-between shadow-2xs hover:shadow-sm ${
        job.status === 'QUEUED'
          ? 'border-amber-200/90 bg-amber-50/15'
          : job.status === 'READY'
          ? 'border-emerald-200/90 bg-emerald-50/15'
          : job.status === 'PRINTING'
          ? 'border-indigo-200/90 bg-indigo-50/10'
          : 'border-slate-200'
      }`}
    >
      <div>
        {/* Card Header: Token + Timestamp + Status */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onView(job._id)}
              className="px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm sm:text-base tracking-wider shadow-2xs font-mono transition-colors cursor-pointer"
              title="Open Order Details"
            >
              {job.publicToken}
            </button>
            <div className="text-xs text-slate-500 font-medium truncate">
              {new Date(job.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </div>
          <StatusBadge status={job.status} />
        </div>

        {/* Customer Information */}
        <div className="space-y-1 mb-3.5">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <UserIcon size={14} className="text-slate-400 flex-shrink-0" />
            <span className="truncate">{customerName}</span>
          </div>
          {customerIdentifier && (
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
              <Hash size={13} className="text-slate-400 flex-shrink-0" />
              <span className="truncate">{customerIdentifier}</span>
            </div>
          )}
        </div>

        {/* Document & Print Specifications */}
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70 space-y-2 mb-4 text-xs">
          <div className="flex items-center justify-between gap-2 font-medium text-slate-700">
            <div className="flex items-center gap-2 min-w-0">
              <FileText size={14} className="text-blue-500 flex-shrink-0" />
              <span className="truncate font-semibold text-slate-800" title={primaryDoc?.originalName}>
                {primaryDoc?.originalName || 'Document.pdf'}
              </span>
              {extraDocCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-bold flex-shrink-0">
                  +{extraDocCount}
                </span>
              )}
            </div>
            {isCustomPages && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 flex-shrink-0">
                Custom PDF
              </span>
            )}
          </div>

          <div className="flex items-center justify-between text-slate-600 pt-1.5 border-t border-slate-200/60">
            <span>
              {job.printConfig?.totalPages || primaryDoc?.pageCount || 1} pgs ×{' '}
              {job.printConfig?.copies || 1} {(job.printConfig?.copies || 1) === 1 ? 'copy' : 'copies'}
            </span>
            <span className="font-semibold text-slate-800">
              {job.printConfig?.colorMode === 'BW' ? 'B&W' : 'Color'} ·{' '}
              {job.printConfig?.sides === 'DOUBLE' ? 'Duplex' : 'Single'}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-900 pt-1 border-t border-slate-200/60">
            <span className="text-slate-500">Order / Payout</span>
            <div className="flex items-center gap-1.5 font-mono">
              <span className="text-slate-600 text-xs">₹{job.pricing?.total ?? 0}</span>
              <span className="text-slate-300">/</span>
              <span className="text-emerald-600 font-bold text-sm">₹{payout}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Workflow Actions */}
      <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100">
        {job.status === 'QUEUED' && (
          <button
            type="button"
            disabled={isActionPending}
            onClick={() => onAction('accept', job._id)}
            className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
            id={`${idPrefix}-accept-${job._id}`}
          >
            Accept Order
          </button>
        )}

        {job.status === 'ACCEPTED' && (
          <button
            type="button"
            disabled={isActionPending}
            onClick={() => onAction('start', job._id)}
            className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-2xs flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            id={`${idPrefix}-start-${job._id}`}
          >
            <Printer size={14} />
            <span>Start Printing</span>
          </button>
        )}

        {job.status === 'PRINTING' && (
          <button
            type="button"
            disabled={isActionPending}
            onClick={() => onAction('ready', job._id)}
            className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-2xs flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            id={`${idPrefix}-ready-${job._id}`}
          >
            <Check size={14} />
            <span>Mark Ready</span>
          </button>
        )}

        {job.status === 'READY' && (
          <button
            type="button"
            onClick={() => onVerifyReady(job)}
            className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
            id={`${idPrefix}-collect-${job._id}`}
          >
            <CheckCircle2 size={14} />
            <span>Verify &amp; Hand Over</span>
          </button>
        )}

        {job.status === 'COLLECTED' && (
          <div className="flex-1 py-2 px-3 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold flex items-center justify-center gap-1.5">
            <CheckCircle2 size={14} className="text-emerald-600" />
            <span>Completed</span>
          </div>
        )}

        {job.status === 'FAILED' && (
          <div className="flex-1 py-2 px-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold flex items-center justify-center gap-1.5">
            <AlertTriangle size={14} />
            <span>Issue Reported</span>
          </div>
        )}

        {fileUrl && (
          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open PDF in new tab"
            className="p-2 rounded-xl border border-slate-200 text-blue-600 hover:bg-blue-50 hover:border-blue-200 transition-colors flex-shrink-0"
          >
            <ExternalLink size={15} />
          </a>
        )}

        <button
          type="button"
          onClick={() => onView(job._id)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
        >
          View
        </button>
      </div>
    </div>
  );
};
