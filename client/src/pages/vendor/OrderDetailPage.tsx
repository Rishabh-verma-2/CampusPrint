import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Download,
  Phone,
  User as UserIcon,
  Hash,
  FileText,
  CheckCircle2,
  Printer,
  Clock,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { printJobApi } from '../../api/printJobApi';
import { StatusBadge, Spinner, ErrorState } from '../../components/ui';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { Modal } from '../../components/common/Modal';
import { buildAuthenticatedFileUrl } from '../../utils/authStorage';
import { toast } from 'sonner';
import type { PrintJob } from '../../types';

const WORKFLOW_STEPS = [
  { key: 'QUEUED', label: 'Queued' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'PRINTING', label: 'Printing' },
  { key: 'READY', label: 'Ready' },
  { key: 'COLLECTED', label: 'Collected' },
] as const;

const VendorOrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [pickupTokenInput, setPickupTokenInput] = useState('');
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [showProblemModal, setShowProblemModal] = useState(false);
  const [problemNote, setProblemNote] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['vendorJob', id],
    queryFn: () => printJobApi.getById(id!).then((r) => r.data.data),
    enabled: !!id,
    refetchInterval: 15000,
  });

  const job: PrintJob | undefined = data?.job;
  const documentUrl: string | undefined = data?.documentUrl;

  const actionMutation = useMutation({
    mutationFn: ({ action, printWindow }: { action: string; printWindow?: Window | null }) => {
      const actions: Record<string, () => Promise<any>> = {
        accept: () => printJobApi.accept(id!),
        start: () => printJobApi.start(id!),
        ready: () => printJobApi.markReady(id!),
      };
      return actions[action]();
    },
    onSuccess: (response: any, variables) => {
      qc.invalidateQueries({ queryKey: ['vendorJob', id] });
      qc.invalidateQueries({ queryKey: ['vendorQueue'] });
      qc.invalidateQueries({ queryKey: ['vendorDashboard'] });

      if (variables.action === 'start') {
        const docUrl =
          buildAuthenticatedFileUrl(response?.data?.data?.documentUrl) || targetFileUrl;
        const printWin = variables.printWindow;
        if (docUrl) {
          if (printWin && !printWin.closed) {
            printWin.location.href = docUrl;
          } else {
            window.open(docUrl, '_blank', 'noopener,noreferrer');
          }
          toast.success('Printing started! Document opened in new tab.');
        } else {
          if (printWin && !printWin.closed) printWin.close();
          toast.success('Printing started');
        }
      } else {
        toast.success('Order status updated');
      }
    },
    onError: (_err, variables) => {
      if (variables.printWindow && !variables.printWindow.closed) {
        variables.printWindow.close();
      }
      toast.error('Action failed');
    },
  });

  const handleStartPrinting = () => {
    // Open a blank tab synchronously within user gesture to prevent popup blockers
    const printWindow = window.open('about:blank', '_blank');
    actionMutation.mutate({ action: 'start', printWindow });
  };

  const collectMutation = useMutation({
    mutationFn: (token: string) => printJobApi.collect(id!, token),
    onSuccess: () => {
      toast.success('Pickup confirmed and order completed!');
      setShowHandoverModal(false);
      qc.invalidateQueries({ queryKey: ['vendorJob', id] });
      qc.invalidateQueries({ queryKey: ['vendorQueue'] });
      qc.invalidateQueries({ queryKey: ['vendorDashboard'] });
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.message || 'Invalid token or pickup confirmation failed'),
  });

  const reportProblemMutation = useMutation({
    mutationFn: (note: string) => printJobApi.reportProblem(id!, note),
    onSuccess: () => {
      toast.success('Issue reported and order marked as failed');
      setShowProblemModal(false);
      setProblemNote('');
      qc.invalidateQueries({ queryKey: ['vendorJob', id] });
      qc.invalidateQueries({ queryKey: ['vendorQueue'] });
      qc.invalidateQueries({ queryKey: ['vendorDashboard'] });
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.message || 'Failed to report problem'),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <ErrorState
        message="Print order not found or deleted."
        onRetry={() => qc.invalidateQueries({ queryKey: ['vendorJob', id] })}
      />
    );
  }

  const doc =
    job.documentId && typeof job.documentId === 'object'
      ? (job.documentId as { _id?: string; originalName: string; pageCount: number; fileSize?: number; fileUrl?: string })
      : null;
  const studentObj =
    typeof job.studentId === 'object'
      ? (job.studentId as { name?: string; phone?: string; enrollmentNumber?: string })
      : null;

  const docs =
    Array.isArray(job.documentIds) && job.documentIds.length > 0
      ? (job.documentIds as Array<{ _id?: string; originalName: string; pageCount: number; fileSize?: number; fileUrl?: string }>)
      : doc
      ? [doc]
      : [];

  const customerName = job.customerName || studentObj?.name || 'Walk-in Student';
  const customerPhone = job.customerPhone || studentObj?.phone;
  const customerIdentifier =
    job.customerIdentifier || studentObj?.enrollmentNumber || customerPhone || '';
  const isCompleted = job.status === 'COLLECTED';
  const rawTargetUrl =
    !isCompleted
      ? (documentUrl || doc?.fileUrl || (job?._id ? `/api/print-jobs/${job._id}/file` : undefined))
      : undefined;

  const targetFileUrl = buildAuthenticatedFileUrl(rawTargetUrl);
  const currentStepIdx = WORKFLOW_STEPS.findIndex((s) => s.key === job.status);
  const canReportProblem = ['QUEUED', 'ACCEPTED', 'PRINTING'].includes(job.status);

  return (
    <ErrorBoundary fallbackTitle="Could not display order details">
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in text-left pb-12">
      {/* ─── Back Navigation ─────────────────────────────────────────────────── */}
      <button
        type="button"
        onClick={() => navigate('/vendor/queue')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
      >
        <ArrowLeft size={16} />
        <span>Back to Print Queue</span>
      </button>

      {/* ─── Top Token Card & Progress Stepper ───────────────────────────────── */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Pickup Number
            </span>
            <div className="text-4xl font-extrabold text-blue-600 font-mono tracking-wider mt-1">
              {job.publicToken}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
              <Clock size={13} />
              <span>Ordered on {new Date(job.createdAt).toLocaleString()}</span>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2">
            <StatusBadge status={job.status} />
            <div className="text-xs font-medium text-slate-500">
              Order Total: <span className="font-mono font-bold text-slate-800">₹{job.pricing?.total ?? 0}</span>
              {' · '}
              Your Payout:{' '}
              <span className="font-mono font-bold text-emerald-600">
                ₹{job.pricing?.vendorAmount ?? job.pricing?.subtotal ?? job.pricing?.total ?? 0}
              </span>
            </div>
          </div>
        </div>

        {/* Stepper */}
        {currentStepIdx >= 0 && (
          <div className="pt-4 border-t border-slate-100 grid grid-cols-5 gap-1.5 sm:gap-2">
            {WORKFLOW_STEPS.map((step, idx) => {
              const reached = idx <= currentStepIdx;
              const isCurrent = idx === currentStepIdx;
              return (
                <div key={step.key} className="space-y-1.5">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      reached ? 'bg-blue-600' : 'bg-slate-200'
                    }`}
                  />
                  <div
                    className={`text-[10px] sm:text-[11px] text-center font-semibold truncate ${
                      isCurrent
                        ? 'text-blue-700 font-bold'
                        : reached
                        ? 'text-slate-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {step.label}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── Customer Details Card ───────────────────────────────────────────── */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
          Student Information
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
              <UserIcon size={16} />
            </div>
            <div>
              <div className="text-[11px] text-slate-500 font-medium">Customer Name</div>
              <div className="text-sm font-bold text-slate-900">{customerName}</div>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
              <Hash size={16} />
            </div>
            <div>
              <div className="text-[11px] text-slate-500 font-medium">Enrollment / Mobile</div>
              <div className="text-sm font-bold font-mono text-slate-900">
                {customerIdentifier || '—'}
              </div>
            </div>
          </div>

          {customerPhone && (
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-100 sm:col-span-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                <Phone size={16} />
              </div>
              <div>
                <div className="text-[11px] text-slate-500 font-medium">Direct Phone Number</div>
                <a
                  href={`tel:${customerPhone}`}
                  className="text-sm font-bold text-blue-600 hover:underline"
                >
                  {customerPhone}
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── Document & Download File Card ───────────────────────────────────── */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
            Document{docs.length > 1 ? `s (${docs.length})` : ''} to Print
          </h2>
          {isCompleted ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold border border-slate-200">
              <CheckCircle2 size={14} className="text-emerald-600" />
              <span>PDF deleted after pickup</span>
            </div>
          ) : targetFileUrl ? (
            <a
              href={targetFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors flex-shrink-0"
            >
              <Download size={14} />
              <span>Open / Download PDF</span>
              <ExternalLink size={12} />
            </a>
          ) : null}
        </div>

        <div className="space-y-2.5">
          {docs.length > 0 ? (
            docs.map((item, idx) => (
              <div
                key={item._id || idx}
                className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-100 flex items-center gap-3 min-w-0"
              >
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
                  <FileText size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {item.originalName || 'Document.pdf'}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                    <span>{item.pageCount || job.printConfig?.totalPages || 1} pages</span>
                    {typeof item.fileSize === 'number' && (
                      <>
                        <span>·</span>
                        <span>{(item.fileSize / 1024).toFixed(0)} KB</span>
                      </>
                    )}
                    {idx === 0 && (
                      <>
                        <span>·</span>
                        <span>
                          {job.printConfig?.pageRanges === 'all' || !job.printConfig?.pageRanges
                            ? 'All pages'
                            : `Pages: ${job.printConfig.pageRanges}`}
                        </span>
                      </>
                    )}
                    {idx === 0 &&
                      (job.isCustomPdf ||
                        (job.printConfig?.pageRanges && job.printConfig.pageRanges !== 'all')) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          Custom PDF
                        </span>
                      )}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
              Document metadata unavailable
            </div>
          )}
        </div>

        {(job.isCustomPdf || (job.printConfig?.pageRanges && job.printConfig.pageRanges !== 'all')) && !isCompleted && (
          <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
            <span className="text-base">📄</span>
            <span>
              <strong>Ready to print directly:</strong> This PDF contains only the student's selected pages ({job.printConfig?.pageRanges}). No need to configure page ranges on your printer.
            </span>
          </div>
        )}

        {isCompleted && (
          <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100">
            <ShieldCheck size={16} className="text-emerald-600 flex-shrink-0" />
            <span>Document file was permanently deleted from cloud storage upon verified handover for privacy.</span>
          </div>
        )}
      </div>

      {/* ─── Print Specifications & Pricing ──────────────────────────────────── */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
          Print Specifications
        </h2>

        <div className="divide-y divide-slate-100 text-xs">
          <div className="py-2.5 flex justify-between items-center">
            <span className="text-slate-500">Color Mode</span>
            <span className="font-bold text-slate-900">
              {job.printConfig?.colorMode === 'BW' ? 'Black & White' : 'Color'}
            </span>
          </div>

          <div className="py-2.5 flex justify-between items-center">
            <span className="text-slate-500">Page Layout</span>
            <span className="font-bold text-slate-900">
              {job.printConfig?.sides === 'DOUBLE' ? 'Double-sided (Duplex)' : 'Single-sided'}
            </span>
          </div>

          <div className="py-2.5 flex justify-between items-center">
            <span className="text-slate-500">Copies</span>
            <span className="font-bold text-slate-900">{job.printConfig?.copies || 1} copies</span>
          </div>

          <div className="py-2.5 flex justify-between items-center">
            <span className="text-slate-500">Pages per Copy</span>
            <span className="font-bold text-slate-900">
              {job.printConfig?.totalPages || 1} pages
            </span>
          </div>

          <div className="py-2.5 flex justify-between items-center">
            <span className="text-slate-500">Total Print Sheets</span>
            <span className="font-bold text-slate-900">
              {job.printConfig?.sides === 'DOUBLE'
                ? Math.ceil((job.printConfig?.totalPages || 1) / 2) * (job.printConfig?.copies || 1)
                : (job.printConfig?.totalPages || 1) * (job.printConfig?.copies || 1)}{' '}
              sheets
            </span>
          </div>

          <div className="py-3 flex justify-between items-center text-sm font-bold text-slate-900 pt-3">
            <span>Total Order Paid</span>
            <span className="text-blue-600 text-base">₹{job.pricing?.total ?? 0}</span>
          </div>
        </div>
      </div>

      {/* ─── Workflow Processing Action Bar ──────────────────────────────────── */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
          Process Print Order
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            {job.status === 'QUEUED' && (
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() => actionMutation.mutate({ action: 'accept' })}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Accept Print Job
              </button>
            )}

            {job.status === 'ACCEPTED' && (
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() => handleStartPrinting()}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Printer size={15} />
                <span>Start Printing Now</span>
              </button>
            )}

            {job.status === 'PRINTING' && (
              <button
                type="button"
                disabled={actionMutation.isPending}
                onClick={() => actionMutation.mutate({ action: 'ready' })}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 size={15} />
                <span>Mark Ready for Pickup</span>
              </button>
            )}

            {job.status === 'READY' && (
              <button
                type="button"
                onClick={() => setShowHandoverModal(true)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 size={15} />
                <span>Verify &amp; Complete Handover</span>
              </button>
            )}

            {job.status === 'COLLECTED' && (
              <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-200">
                <CheckCircle2 size={18} />
                <span>Order Handed Over &amp; Completed</span>
              </div>
            )}

            {job.status === 'FAILED' && (
              <div className="flex items-center gap-2 text-rose-700 font-bold text-sm bg-rose-50 px-4 py-2 rounded-xl border border-rose-200">
                <AlertTriangle size={18} />
                <span>Marked Failed{job.problemNote ? `: ${job.problemNote}` : ''}</span>
              </div>
            )}
          </div>

          {canReportProblem && (
            <button
              type="button"
              onClick={() => setShowProblemModal(true)}
              className="px-4 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <AlertTriangle size={14} />
              <span>Report Problem</span>
            </button>
          )}
        </div>
      </div>

      {/* ─── Handover Confirmation Modal ─────────────────────────────────────── */}
      <Modal
        isOpen={showHandoverModal}
        onClose={() => setShowHandoverModal(false)}
        size="md"
        title="Confirm Order Handover"
        subtitle={
          <>
            Ask student for their token number (e.g.{' '}
            <strong className="font-mono text-blue-600">{job.publicToken}</strong>).
          </>
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowHandoverModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!pickupTokenInput || collectMutation.isPending}
              onClick={() => collectMutation.mutate(pickupTokenInput)}
              className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {collectMutation.isPending ? <Spinner size="sm" /> : 'Confirm Handover'}
            </button>
          </>
        }
      >
        <input
          type="text"
          inputMode="text"
          placeholder={`Enter ${job.publicToken}`}
          value={pickupTokenInput}
          onChange={(e) => setPickupTokenInput(e.target.value.trim())}
          onKeyDown={(e) => e.key === 'Enter' && pickupTokenInput && collectMutation.mutate(pickupTokenInput)}
          className="w-full text-center text-3xl font-extrabold tracking-widest font-mono py-3 px-4 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900"
          autoFocus
        />
      </Modal>

      {/* ─── Report Problem Modal ─────────────────────────────────────────────── */}
      <Modal
        isOpen={showProblemModal}
        onClose={() => setShowProblemModal(false)}
        size="md"
        title="Report Printing Problem"
        subtitle="Flag corrupted PDFs or printer issues for this order"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowProblemModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!problemNote.trim() || reportProblemMutation.isPending}
              onClick={() => reportProblemMutation.mutate(problemNote.trim())}
              className="px-5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {reportProblemMutation.isPending ? <Spinner size="sm" /> : 'Submit Issue'}
            </button>
          </>
        }
      >
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Describe the issue
          </label>
          <textarea
            rows={4}
            value={problemNote}
            onChange={(e) => setProblemNote(e.target.value)}
            placeholder="e.g. Uploaded PDF appears corrupted / blank pages..."
            className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
          />
        </div>
      </Modal>
      </div>
    </ErrorBoundary>
  );
};

export default VendorOrderDetailPage;
