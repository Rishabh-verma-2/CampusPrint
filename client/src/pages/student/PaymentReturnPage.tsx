import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  ArrowRight,
  RefreshCw,
  Copy,
  Check,
  Store,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { paymentApi } from '../../api/paymentApi';
import { BrandLogo } from '../../components/common/BrandLogo';

type VerifyState = 'loading' | 'success' | 'failed' | 'pending' | 'dropped' | 'error';

interface PaymentResult {
  status: string;
  amount: number;
  gatewayOrderId?: string;
  paidAt?: string;
  printJob: {
    _id: string;
    publicToken: string;
    status: string;
    vendor?: {
      shopName: string;
      address?: string;
    } | null;
  } | null;
}

const PaymentReturnPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [verifyState, setVerifyState] = useState<VerifyState>('loading');
  const [result, setResult] = useState<PaymentResult | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const retryTimerRef = useRef<number | null>(null);
  const orderId = searchParams.get('order_id');

  const verifyPayment = useCallback(
    async function runVerify(attempt = 0, showSpinner = false) {
      if (!orderId) return;

      if (showSpinner) {
        setVerifyState('loading');
      }

      try {
        const res = await paymentApi.getStatus(orderId);
        const { payment, printJob } = res.data.data;

        setResult({
          status: payment.status,
          amount: payment.amount,
          gatewayOrderId: payment.gatewayOrderId,
          paidAt: payment.paidAt,
          printJob,
        });

        switch (payment.status) {
          case 'SUCCESS':
            setVerifyState('success');
            break;
          case 'FAILED':
            setVerifyState('failed');
            break;
          case 'USER_DROPPED':
          case 'CANCELLED':
            setVerifyState('dropped');
            break;
          case 'PENDING':
          case 'CREATED':
            if (attempt < 3) {
              retryTimerRef.current = window.setTimeout(() => {
                runVerify(attempt + 1);
              }, 3000);
            } else {
              setVerifyState('pending');
            }
            break;
          default:
            setVerifyState('pending');
        }
      } catch {
        setVerifyState('error');
      }
    },
    [orderId]
  );

  useEffect(() => {
    if (!orderId) return;
    verifyPayment(0);
    return () => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, [orderId, verifyPayment]);

  const activeState: VerifyState = !orderId ? 'error' : verifyState;

  // Prevent browser back navigation once payment is confirmed
  useEffect(() => {
    if (activeState !== 'success') return;
    window.history.pushState(null, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [activeState]);

  const handleCopyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedToken(true);
    toast.success('Pickup token copied');
    window.setTimeout(() => setCopiedToken(false), 2000);
  };

  return (
    <div className="min-h-dvh w-full bg-slate-50 flex flex-col items-center justify-center px-4 py-8 selection:bg-blue-100 selection:text-blue-900">
      <div className="mb-5">
        <BrandLogo size="sm" />
      </div>

      {/* Loading */}
      {activeState === 'loading' && (
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-7 sm:p-8 shadow-sm text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Verifying Payment
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Confirming your transaction with the payment gateway. Please do not close this window.
            </p>
          </div>
        </div>
      )}

      {/* Success */}
      {activeState === 'success' && result && (
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg shadow-slate-200/60 overflow-hidden animate-slide-up">
          {/* Top Emerald Banner */}
          <div className="bg-gradient-to-b from-emerald-50/90 via-emerald-50/30 to-white px-6 pt-7 pb-5 border-b border-slate-100 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-3 shadow-2xs">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100/80 text-emerald-800 border border-emerald-200 mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Payment Confirmed</span>
            </span>

            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
              Payment Successful
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Sent to the print shop queue. Collect using your token below.
            </p>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {/* Hero-style Gradient Pickup Token Ticket */}
            {result.printJob && (
              <div className="p-4 sm:p-5 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl text-white shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-blue-100 uppercase tracking-wider">
                    Pickup Token
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyToken(result.printJob!.publicToken)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    {copiedToken ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedToken ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="text-3xl sm:text-4xl font-extrabold tracking-widest font-mono">
                  {result.printJob.publicToken}
                </div>

                <p className="text-[11px] text-blue-100">
                  Show this token at the shop counter to collect your prints
                </p>
              </div>
            )}

            {/* Receipt Summary */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2 text-xs">
              {result.printJob?.vendor?.shopName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-blue-600" />
                    <span>Print Shop</span>
                  </span>
                  <span className="font-semibold text-slate-900 text-right truncate max-w-[200px]">
                    {result.printJob.vendor.shopName}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-bold font-mono text-slate-900">
                  ₹{Number(result.amount || 0).toFixed(2)}
                </span>
              </div>

              {result.paidAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Paid At</span>
                  <span className="text-slate-700 font-medium">
                    {new Date(result.paidAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              )}

              {result.gatewayOrderId && (
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
                  <span className="text-slate-400 text-[11px]">Ref ID</span>
                  <span className="font-mono text-[11px] text-slate-500 truncate max-w-[200px]">
                    {result.gatewayOrderId}
                  </span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="space-y-2.5 pt-1">
              {result.printJob && (
                <button
                  id="view-order-btn"
                  type="button"
                  onClick={() =>
                    navigate(`/student/orders/${result.printJob!._id}`, {
                      replace: true,
                      state: { fromPayment: true },
                    })
                  }
                  className="w-full py-3.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-bold shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Track Print Job</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                id="dashboard-btn"
                type="button"
                onClick={() => navigate('/student', { replace: true })}
                className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Failed */}
      {activeState === 'failed' && (
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <XCircle className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Payment Failed
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Your payment could not be processed. No amount has been deducted.
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              id="retry-payment-btn"
              type="button"
              onClick={() => navigate(-1)}
              className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              Try Again
            </button>
            <button
              id="failed-dashboard-btn"
              type="button"
              onClick={() => navigate('/student')}
              className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Dropped / Cancelled */}
      {activeState === 'dropped' && (
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Payment Not Completed
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              You closed or cancelled the payment. No amount was deducted—you can retry from your order.
            </p>
          </div>
          <div className="space-y-2.5">
            {result?.printJob && (
              <button
                id="retry-dropped-btn"
                type="button"
                onClick={() => navigate(`/student/orders/${result.printJob!._id}`)}
                className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                View Order &amp; Retry
              </button>
            )}
            <button
              id="dropped-dashboard-btn"
              type="button"
              onClick={() => navigate('/student')}
              className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Pending */}
      {activeState === 'pending' && (
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mx-auto">
            <Clock className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Payment Pending
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Your payment is still processing. You will be notified as soon as it is confirmed.
            </p>
            {orderId && (
              <p className="text-[11px] text-slate-400 font-mono pt-1">
                Order ID: {orderId}
              </p>
            )}
          </div>
          <div className="space-y-2.5">
            <button
              id="check-again-btn"
              type="button"
              onClick={() => verifyPayment(0, true)}
              className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Check Again</span>
            </button>
            <button
              id="pending-dashboard-btn"
              type="button"
              onClick={() => navigate('/student')}
              className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Error */}
      {activeState === 'error' && (
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Verification Error
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              We could not verify your payment status right now. Please check your orders or contact support.
            </p>
            {!orderId && (
              <p className="text-xs text-rose-500 pt-1">Missing order ID in URL.</p>
            )}
          </div>
          <div className="space-y-2.5">
            <button
              id="orders-page-btn"
              type="button"
              onClick={() => navigate('/student/orders')}
              className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              View My Orders
            </button>
            <button
              id="error-dashboard-btn"
              type="button"
              onClick={() => navigate('/student')}
              className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentReturnPage;
