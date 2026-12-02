import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Phone,
  CreditCard,
  Loader2,
  Clock,
  Users,
  CheckCircle2,
  Sparkles,
  Copy,
  Check,
  FileText,
  Store,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { printJobApi } from '../../api/printJobApi';
import { paymentApi } from '../../api/paymentApi';
import { StatusBadge, Spinner, ErrorState } from '../../components/ui';
import { useSocket } from '../../context/SocketContext';
import { toast } from 'sonner';
import type { PrintJob, PrintJobStatus } from '../../types';

const PAID_STEPS: PrintJobStatus[] = ['QUEUED', 'ACCEPTED', 'PRINTING', 'READY', 'COLLECTED'];
const ALL_STEPS: PrintJobStatus[] = ['PAYMENT_PENDING', ...PAID_STEPS];

const STEP_LABELS: Record<string, string> = {
  PAYMENT_PENDING: 'Payment',
  QUEUED: 'Queued',
  ACCEPTED: 'Accepted',
  PRINTING: 'Printing',
  READY: 'Ready',
  COLLECTED: 'Collected',
};

const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { socket } = useSocket();

  const fromPayment = Boolean((location.state as { fromPayment?: boolean } | null)?.fromPayment);

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['job', id],
    queryFn: () => printJobApi.getById(id!).then((r) => r.data.data),
    enabled: !!id,
    refetchInterval: 30000,
  });

  const job: PrintJob | undefined = data?.job;

  const activeStatuses = ['QUEUED', 'ACCEPTED', 'PRINTING'];
  const isActive = Boolean(job && activeStatuses.includes(job.status));

  const { data: queueData, refetch: refetchQueue } = useQuery({
    queryKey: ['queuePosition', id],
    queryFn: () => printJobApi.getQueuePosition(id!).then((r) => r.data.data),
    enabled: !!id && isActive,
    refetchInterval: 30000,
    staleTime: 10000,
  });

  const [isPayingNow, setIsPayingNow] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  useEffect(() => {
    if (!socket) return;

    const handleJobUpdate = () => {
      qc.invalidateQueries({ queryKey: ['job', id] });
      qc.invalidateQueries({ queryKey: ['queuePosition', id] });
    };

    const handleQueueUpdate = () => {
      refetchQueue();
    };

    socket.on('printJob:updated', handleJobUpdate);
    socket.on('queue:updated', handleQueueUpdate);

    return () => {
      socket.off('printJob:updated', handleJobUpdate);
      socket.off('queue:updated', handleQueueUpdate);
    };
  }, [socket, id, qc, refetchQueue]);

  const loadCashfreeSDK = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      if ((window as any).Cashfree) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Cashfree SDK'));
      document.head.appendChild(script);
    });
  };

  const handlePayNow = async () => {
    if (!job?._id) return;
    setIsPayingNow(true);
    try {
      const orderRes = await paymentApi.createOrder(job._id, true);
      const { paymentSessionId } = orderRes.data.data;
      if (!paymentSessionId) throw new Error('No payment session');
      await loadCashfreeSDK();
      const cashfreeMode = (import.meta.env.VITE_CASHFREE_ENV ?? 'sandbox').toLowerCase();
      const cashfree = (window as any).Cashfree({ mode: cashfreeMode });
      cashfree.checkout({ paymentSessionId, redirectTarget: '_self' }).then((result: any) => {
        if (result?.error) {
          toast.error(result.error.message || 'Payment could not be completed. Please try again.');
          setIsPayingNow(false);
        }
      });
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to initiate payment. Please try again.');
      setIsPayingNow(false);
    }
  };

  const handleSimulatePayment = async () => {
    if (!job?._id) return;
    setIsPayingNow(true);
    try {
      await paymentApi.simulateSuccess(job._id);
      toast.success('Payment simulated successfully! Order moved to queue.');
      qc.invalidateQueries({ queryKey: ['job', id] });
      qc.invalidateQueries({ queryKey: ['queuePosition', id] });
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Simulation failed');
    } finally {
      setIsPayingNow(false);
    }
  };

  const handleCopyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedToken(true);
    toast.success('Pickup token copied');
    window.setTimeout(() => setCopiedToken(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <ErrorState
          message="Order not found."
          onRetry={() => qc.invalidateQueries({ queryKey: ['job', id] })}
        />
      </div>
    );
  }

  const doc =
    typeof job.documentId === 'object'
      ? (job.documentId as { _id?: string; originalName: string; pageCount: number; fileSize: number })
      : null;
  const docsList =
    Array.isArray(job.documentIds) && job.documentIds.length > 0
      ? job.documentIds.filter((d): d is { _id: string; originalName: string; pageCount: number; fileSize: number; fileType: string; createdAt: string } => typeof d === 'object' && d !== null)
      : doc
      ? [doc]
      : [];
  const vendor =
    typeof job.vendorId === 'object'
      ? (job.vendorId as { shopName: string; address: string; phone: string })
      : null;

  const isCancelled = job.status === 'CANCELLED' || job.status === 'FAILED';
  const isReady = job.status === 'READY';
  const isPaymentPending = job.status === 'PAYMENT_PENDING';
  const isCollected = job.status === 'COLLECTED';

  const steps = isPaymentPending ? ALL_STEPS : PAID_STEPS;
  const currentStepIdx = steps.indexOf(job.status);

  const tokenCardTheme =
    isReady || isCollected
      ? 'from-emerald-600 to-teal-600'
      : isCancelled
      ? 'from-slate-700 to-slate-800'
      : isPaymentPending
      ? 'from-amber-500 to-orange-600'
      : 'from-blue-600 to-indigo-600';

  const qp = queueData;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-4 sm:space-y-5 animate-fade-in text-left">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() =>
            fromPayment
              ? navigate('/student', { replace: true })
              : navigate('/student/orders')
          }
          className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>{fromPayment ? 'Dashboard' : 'Back to Orders'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            refetch();
            if (isActive) refetchQueue();
          }}
          disabled={isRefetching}
          className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RefreshCw size={13} className={isRefetching ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Hero Token Card */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className={`bg-gradient-to-r ${tokenCardTheme} p-5 sm:p-6 text-white`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/85">
              {isReady
                ? 'Ready for Counter Pickup'
                : isCollected
                ? 'Order Collected'
                : isCancelled
                ? 'Order Closed'
                : isPaymentPending
                ? 'Awaiting Payment'
                : 'Your Pickup Token'}
            </span>
            <StatusBadge status={job.status} />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="text-3xl sm:text-4xl font-extrabold font-mono tracking-widest">
              {job.publicToken}
            </div>
            <button
              type="button"
              onClick={() => handleCopyToken(job.publicToken)}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer flex-shrink-0"
            >
              {copiedToken ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedToken ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <p className="text-xs text-white/85 mt-2">
            {isReady
              ? `Show token ${job.publicToken} at ${vendor?.shopName || 'the shop counter'} to collect your prints.`
              : isCollected
              ? 'This print job has been handed over and uploaded PDFs were permanently deleted.'
              : isCancelled
              ? 'This order was cancelled and will not be printed.'
              : isPaymentPending
              ? 'Complete payment below to send this print job to the vendor.'
              : 'Share this token number at the counter once your order is ready.'}
          </p>
        </div>

        {/* Payment Pending CTA */}
        {isPaymentPending && (
          <div className="p-5 bg-amber-50/60 border-t border-amber-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Payment Required</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Complete online payment to queue your document at the print shop.
                </p>
              </div>
              <button
                id="pay-now-order-detail-btn"
                type="button"
                onClick={handlePayNow}
                disabled={isPayingNow}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer flex-shrink-0"
              >
                {isPayingNow ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Preparing...</span>
                  </>
                ) : (
                  <>
                    <CreditCard size={16} />
                    <span>Pay ₹{job.pricing.total}</span>
                  </>
                )}
              </button>
            </div>

            {import.meta.env.DEV && (
              <div className="pt-1">
                <button
                  type="button"
                  id="simulate-payment-btn"
                  onClick={handleSimulatePayment}
                  disabled={isPayingNow}
                  className="px-3 py-1.5 rounded-lg bg-white border border-dashed border-blue-400 text-blue-700 text-xs font-semibold cursor-pointer"
                >
                  Simulate Payment Success (Dev)
                </button>
              </div>
            )}
          </div>
        )}

        {/* Cancelled Notice */}
        {isCancelled && (
          <div className="p-4 bg-rose-50/70 border-t border-rose-200/80 flex items-start gap-2.5 text-xs text-rose-800">
            <XCircle size={16} className="text-rose-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Order {job.status.toLowerCase()}</span>
              {(job as any).cancellationReason && (
                <span className="block text-rose-700 mt-0.5">
                  Reason: {(job as any).cancellationReason}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live Queue Position */}
      {isActive && qp && (
        <div
          className={`rounded-2xl p-4 sm:p-5 border shadow-xs ${
            qp.position === 1
              ? 'bg-emerald-50/80 border-emerald-200'
              : 'bg-blue-50/70 border-blue-200'
          }`}
        >
          <div className="flex items-center gap-3 mb-3.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0 ${
                qp.position === 1 ? 'bg-emerald-600' : 'bg-blue-600'
              }`}
            >
              {qp.position === 1 ? <Sparkles size={18} /> : <Users size={18} />}
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {qp.position === 1 ? "You're up next!" : `Queue Position #${qp.position}`}
              </h2>
              <p className="text-xs text-slate-600">{qp.message}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="bg-white/90 border border-slate-200/80 rounded-xl p-2.5">
              <div className="text-lg sm:text-xl font-extrabold text-blue-700 font-mono">
                {qp.jobsAhead}
              </div>
              <div className="text-[11px] text-slate-500">Jobs ahead</div>
            </div>
            <div className="bg-white/90 border border-slate-200/80 rounded-xl p-2.5">
              <div className="text-lg sm:text-xl font-extrabold text-blue-700 font-mono inline-flex items-center justify-center gap-1">
                <Clock size={14} />
                <span>~{qp.estimatedMinutes || '<3'}m</span>
              </div>
              <div className="text-[11px] text-slate-500">Est. wait</div>
            </div>
            <div className="bg-white/90 border border-slate-200/80 rounded-xl p-2.5 flex flex-col justify-center">
              <div className="text-xs sm:text-sm font-bold text-slate-900 capitalize inline-flex items-center justify-center gap-1">
                <CheckCircle2
                  size={14}
                  className={job.status === 'PRINTING' ? 'text-emerald-600' : 'text-blue-600'}
                />
                <span>{job.status.toLowerCase()}</span>
              </div>
              <div className="text-[11px] text-slate-500">Live status</div>
            </div>
          </div>
        </div>
      )}

      {/* Order Progress Stepper */}
      {!isCancelled && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4">
            Order Progress
          </h2>
          <div className="flex items-start justify-between relative">
            {steps.map((step, idx) => {
              const done = idx < currentStepIdx;
              const active = idx === currentStepIdx;
              return (
                <div key={step} className="flex-1 flex flex-col items-center relative">
                  {idx > 0 && (
                    <div
                      className={`absolute -left-1/2 right-1/2 top-3 h-0.5 transition-colors ${
                        done || active ? 'bg-blue-600' : 'bg-slate-200'
                      }`}
                    />
                  )}
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold relative z-10 transition-all ${
                      done
                        ? 'bg-blue-600 text-white'
                        : active
                        ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                        : 'bg-slate-100 text-slate-400 border border-slate-200'
                    }`}
                  >
                    {done ? <Check size={12} /> : idx + 1}
                  </div>
                  <span
                    className={`text-[10px] sm:text-[11px] mt-1.5 text-center leading-tight ${
                      done || active ? 'font-semibold text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {STEP_LABELS[step]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Print Details */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3 text-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <FileText size={14} className="text-blue-600" />
            <span>Print Details</span>
          </h2>

          <div className="space-y-2.5">
            <div>
              <span className="text-slate-500 block mb-1">
                {docsList.length > 1 ? `Documents (${docsList.length})` : 'Document'}
              </span>
              {docsList.length > 0 ? (
                <div className="space-y-1">
                  {docsList.map((d, i) => (
                    <div
                      key={d._id || i}
                      className="font-semibold text-slate-900 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5 truncate"
                    >
                      {d.originalName}
                    </div>
                  ))}
                </div>
              ) : (
                <span className="font-semibold text-slate-900">Document.pdf</span>
              )}
            </div>

            <div className="flex justify-between gap-2 pt-1 border-t border-slate-100">
              <span className="text-slate-500">Pages</span>
              <span className="font-semibold text-slate-900">
                {job.printConfig?.pageRanges && job.printConfig.pageRanges !== 'all'
                  ? `${job.printConfig.totalPages} pages (${job.printConfig.pageRanges})`
                  : `${job.printConfig?.totalPages ?? 1} pages (All)`}
              </span>
            </div>

            <div className="flex justify-between gap-2 pt-1 border-t border-slate-100">
              <span className="text-slate-500">Copies</span>
              <span className="font-semibold text-slate-900">{job.printConfig?.copies ?? 1}</span>
            </div>

            <div className="flex justify-between gap-2 pt-1 border-t border-slate-100">
              <span className="text-slate-500">Color Mode</span>
              <span className="font-semibold text-slate-900">
                {job.printConfig?.colorMode === 'COLOR' ? 'Color' : 'Black & White'}
              </span>
            </div>

            <div className="flex justify-between gap-2 pt-1 border-t border-slate-100">
              <span className="text-slate-500">Sides</span>
              <span className="font-semibold text-slate-900">
                {job.printConfig?.sides === 'DOUBLE' ? 'Double-sided' : 'Single-sided'}
              </span>
            </div>
          </div>
        </div>

        {/* Price & Vendor */}
        <div className="space-y-4">
          {/* Price Breakdown */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2.5 text-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1">
              <CreditCard size={14} className="text-blue-600" />
              <span>Price Breakdown</span>
            </h2>

            <div className="flex justify-between text-slate-600">
              <span>Print charges</span>
              <span className="font-mono font-medium text-slate-900">₹{job.pricing?.subtotal ?? 0}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Platform fee</span>
              <span className="font-mono font-medium text-slate-900">₹{job.pricing?.platformFee ?? 0}</span>
            </div>
            {(job.pricing?.tax ?? 0) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Tax</span>
                <span className="font-mono font-medium text-slate-900">₹{job.pricing.tax}</span>
              </div>
            )}
            <div className="border-t border-slate-200 pt-2.5 flex justify-between items-center font-bold text-sm">
              <span className="text-slate-900">Total</span>
              <span className="text-blue-600 font-mono">₹{job.pricing?.total ?? 0}</span>
            </div>
          </div>

          {/* Vendor Info */}
          {vendor && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3 text-xs">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Store size={14} className="text-blue-600" />
                <span>Print Shop</span>
              </h2>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 text-sm truncate">{vendor.shopName}</div>
                  {vendor.address && (
                    <div className="text-slate-500 text-[11px] mt-0.5">{vendor.address}</div>
                  )}
                </div>
                {vendor.phone && (
                  <a
                    href={`tel:${vendor.phone}`}
                    className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1.5 flex-shrink-0 transition-colors"
                  >
                    <Phone size={13} />
                    <span>Call</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2.5 text-xs">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-1">
          <Clock size={14} className="text-blue-600" />
          <span>Timeline</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
          {[
            { label: 'Ordered', ts: job.createdAt },
            { label: 'Accepted', ts: job.acceptedAt },
            { label: 'Printing started', ts: job.printingStartedAt },
            { label: 'Ready for pickup', ts: job.readyAt },
            { label: 'Collected', ts: job.collectedAt },
            { label: 'Cancelled', ts: job.cancelledAt },
          ]
            .filter((t) => t.ts)
            .map((t) => (
              <div key={t.label} className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">{t.label}</span>
                <span className="font-medium text-slate-800">
                  {new Date(t.ts!).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};

export default OrderDetailPage;
