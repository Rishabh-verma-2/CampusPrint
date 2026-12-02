import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Phone,
  CreditCard,
  Loader2,
  Check,
  Copy,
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
  PAYMENT_PENDING: 'Pay',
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

  const { data, isLoading, error } = useQuery({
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
      <div className="max-w-2xl mx-auto px-4 py-8">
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
      ? job.documentIds.filter(
          (d): d is { _id: string; originalName: string; pageCount: number; fileSize: number; fileType: string; createdAt: string } =>
            typeof d === 'object' && d !== null
        )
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
  const qp = queueData;

  const timelineItems = [
    { label: 'Ordered', ts: job.createdAt },
    { label: 'Accepted', ts: job.acceptedAt },
    { label: 'Printing started', ts: job.printingStartedAt },
    { label: 'Ready for pickup', ts: job.readyAt },
    { label: 'Collected', ts: job.collectedAt },
    { label: 'Cancelled', ts: job.cancelledAt },
  ].filter((t) => t.ts);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 sm:py-8 space-y-4 animate-fade-in text-left">
      {/* Top Bar */}
      <div className="flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={() =>
            fromPayment
              ? navigate('/student', { replace: true })
              : navigate('/student/orders')
          }
          className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>{fromPayment ? 'Back to Dashboard' : 'All Orders'}</span>
        </button>

        <span className="text-slate-400">
          {new Date(job.createdAt).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      </div>

      {/* Unified Order Sheet */}
      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden shadow-2xs">
        {/* 1. Token & Status Header */}
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-medium text-slate-500 block">Pickup Token</span>
              <div className="flex items-center gap-2.5 mt-1">
                <span className="text-3xl sm:text-4xl font-extrabold font-mono tracking-tight text-slate-900">
                  {job.publicToken}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyToken(job.publicToken)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Copy token"
                >
                  {copiedToken ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                </button>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <StatusBadge status={job.status} />
              <span className="text-base font-bold font-mono text-slate-900">
                ₹{job.pricing?.total ?? 0}
              </span>
            </div>
          </div>

          {isReady && (
            <p className="mt-4 text-xs sm:text-sm text-emerald-700 bg-emerald-50 border border-emerald-200/80 rounded-lg px-3.5 py-2.5 font-medium">
              Your prints are ready. Tell token <span className="font-mono font-bold">{job.publicToken}</span> at the counter.
            </p>
          )}

          {isCollected && (
            <p className="mt-4 text-xs text-slate-500">
              Collected and completed. Uploaded document files have been deleted for privacy.
            </p>
          )}

          {isCancelled && (
            <p className="mt-4 text-xs sm:text-sm text-rose-700 bg-rose-50 border border-rose-200/80 rounded-lg px-3.5 py-2.5">
              This order was {job.status.toLowerCase()}.
              {(job as any).cancellationReason ? ` Reason: ${(job as any).cancellationReason}` : ''}
            </p>
          )}

          {isPaymentPending && (
            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                Complete payment to send this job to the print queue.
              </p>
              <div className="flex items-center gap-2">
                <button
                  id="pay-now-order-detail-btn"
                  type="button"
                  onClick={handlePayNow}
                  disabled={isPayingNow}
                  className="w-full sm:w-auto px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isPayingNow ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Preparing...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard size={14} />
                      <span>Pay ₹{job.pricing.total}</span>
                    </>
                  )}
                </button>
                {import.meta.env.DEV && (
                  <button
                    type="button"
                    id="simulate-payment-btn"
                    onClick={handleSimulatePayment}
                    disabled={isPayingNow}
                    className="px-3 py-2 rounded-lg border border-slate-200 text-slate-600 text-xs font-medium cursor-pointer"
                  >
                    Simulate
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 2. Live Queue Strip */}
        {isActive && qp && (
          <div className="px-5 sm:px-6 py-3 bg-blue-50/50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900">
              {qp.position === 1 ? 'You are next in queue' : `Queue position #${qp.position}`}
            </span>
            <span className="text-slate-600">
              {qp.jobsAhead} {qp.jobsAhead === 1 ? 'job' : 'jobs'} ahead · ~{qp.estimatedMinutes || '<3'} min wait
            </span>
          </div>
        )}

        {/* 3. Progress Stepper */}
        {!isCancelled && (
          <div className="px-5 sm:px-6 py-5">
            <div className="flex items-start justify-between relative">
              {steps.map((step, idx) => {
                const done = idx < currentStepIdx;
                const active = idx === currentStepIdx;
                return (
                  <div key={step} className="flex-1 flex flex-col items-center relative">
                    {idx > 0 && (
                      <div
                        className={`absolute -left-1/2 right-1/2 top-2.5 h-0.5 ${
                          done || active ? 'bg-blue-600' : 'bg-slate-200'
                        }`}
                      />
                    )}
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center relative z-10 ${
                        done || active
                          ? 'bg-blue-600 text-white'
                          : 'bg-white border-2 border-slate-200'
                      }`}
                    >
                      {done ? (
                        <Check size={11} />
                      ) : active ? (
                        <span className="w-2 h-2 rounded-full bg-white" />
                      ) : null}
                    </div>
                    <span
                      className={`text-[11px] mt-1.5 text-center ${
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

        {/* 4. Print Specifications */}
        <div className="p-5 sm:p-6 space-y-3 text-xs sm:text-sm">
          <p className="text-xs font-semibold text-slate-400">Print details</p>

          <div className="space-y-2">
            <div className="flex items-start justify-between gap-4">
              <span className="text-slate-500">
                {docsList.length > 1 ? `Documents (${docsList.length})` : 'Document'}
              </span>
              <div className="text-right font-medium text-slate-900 min-w-0 max-w-[65%]">
                {docsList.length > 0 ? (
                  docsList.map((d, i) => (
                    <div key={d._id || i} className="truncate">
                      {d.originalName}
                    </div>
                  ))
                ) : (
                  <span>Document.pdf</span>
                )}
              </div>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Pages</span>
              <span className="font-medium text-slate-900">
                {job.printConfig?.pageRanges && job.printConfig.pageRanges !== 'all'
                  ? `${job.printConfig.totalPages} pages (${job.printConfig.pageRanges})`
                  : `${job.printConfig?.totalPages ?? 1} pages (All)`}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Format</span>
              <span className="font-medium text-slate-900">
                {job.printConfig?.colorMode === 'COLOR' ? 'Color' : 'B&W'} ·{' '}
                {job.printConfig?.sides === 'DOUBLE' ? 'Double-sided' : 'Single-sided'} ·{' '}
                {job.printConfig?.copies ?? 1}{' '}
                {(job.printConfig?.copies ?? 1) === 1 ? 'copy' : 'copies'}
              </span>
            </div>
          </div>
        </div>

        {/* 5. Print Shop */}
        {vendor && (
          <div className="p-5 sm:p-6 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-400 mb-1">Pickup shop</p>
              <div className="text-sm font-semibold text-slate-900 truncate">{vendor.shopName}</div>
              {vendor.address && (
                <div className="text-xs text-slate-500 mt-0.5">{vendor.address}</div>
              )}
            </div>
            {vendor.phone && (
              <a
                href={`tel:${vendor.phone}`}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 flex-shrink-0 transition-colors"
              >
                <Phone size={13} />
                <span>Call</span>
              </a>
            )}
          </div>
        )}

        {/* 6. Payment & Timeline */}
        <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-sm">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-400 mb-2">Payment summary</p>
            <div className="flex justify-between text-slate-600">
              <span>Print charges</span>
              <span className="font-mono text-slate-900">₹{job.pricing?.subtotal ?? 0}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Platform fee</span>
              <span className="font-mono text-slate-900">₹{job.pricing?.platformFee ?? 0}</span>
            </div>
            {(job.pricing?.tax ?? 0) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Tax</span>
                <span className="font-mono text-slate-900">₹{job.pricing.tax}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-slate-900 pt-1.5 border-t border-slate-100">
              <span>Total paid</span>
              <span className="font-mono">₹{job.pricing?.total ?? 0}</span>
            </div>
          </div>

          {timelineItems.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
              <p className="text-xs font-semibold text-slate-400 mb-1.5">Activity</p>
              {timelineItems.map((t) => (
                <div key={t.label} className="flex justify-between text-slate-500">
                  <span>{t.label}</span>
                  <span className="text-slate-700">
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
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderDetailPage;
