import React from 'react';
import { Keyboard, CheckCircle2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Spinner } from '../ui';
import type { PrintJob } from '../../types';

interface VerifyPickupModalProps {
  isOpen: boolean;
  onClose: () => void;
  pickupToken: string;
  onTokenChange: (val: string) => void;
  verifyResult: { job: PrintJob } | null;
  onResetVerify: () => void;
  onVerify: (token: string) => void;
  onCollect: (id: string, token: string) => void;
  isVerifying: boolean;
  isCollecting: boolean;
}

export const VerifyPickupModal: React.FC<VerifyPickupModalProps> = ({
  isOpen,
  onClose,
  pickupToken,
  onTokenChange,
  verifyResult,
  onResetVerify,
  onVerify,
  onCollect,
  isVerifying,
  isCollecting,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="Verify Pickup Token"
      subtitle="Ask the student for their token number, then type it below"
      headerIcon={
        <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
          <Keyboard size={18} />
        </div>
      }
      footer={
        !verifyResult ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!pickupToken || isVerifying}
              onClick={() => onVerify(pickupToken)}
              className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              {isVerifying ? <Spinner size="sm" /> : 'Verify Code'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onResetVerify}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              disabled={isCollecting}
              onClick={() => onCollect(verifyResult.job._id, verifyResult.job.publicToken)}
              className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isCollecting ? <Spinner size="sm" /> : 'Confirm Handover'}
            </button>
          </>
        )
      }
    >
      {!verifyResult ? (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Student Token Number
            </label>
            <p className="mb-2.5 text-xs text-slate-500">
              Student can share <span className="font-mono font-bold text-slate-700">"CP-03"</span> or just{' '}
              <span className="font-mono font-bold text-slate-700">"3"</span> /{' '}
              <span className="font-mono font-bold text-slate-700">"03"</span>
            </p>
            <input
              type="text"
              inputMode="text"
              placeholder="e.g. 3 or 03 or CP-03"
              value={pickupToken}
              onChange={(e) => onTokenChange(e.target.value.trim())}
              onKeyDown={(e) => e.key === 'Enter' && pickupToken && onVerify(pickupToken)}
              className="w-full text-center text-3xl font-extrabold tracking-widest font-mono py-3 px-4 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900"
              autoFocus
            />
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs">
            <CheckCircle2 size={16} />
            <span>Verified: Order Ready for Pickup!</span>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Student Name</span>
              <span className="font-bold text-slate-900 text-right">
                {verifyResult.job.customerName ||
                  (typeof verifyResult.job.studentId === 'object'
                    ? (verifyResult.job.studentId as { name?: string })?.name
                    : 'Student')}
              </span>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Token</span>
              <span className="font-mono font-bold text-emerald-700">
                {verifyResult.job.publicToken}
              </span>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Pages &amp; Copies</span>
              <span className="font-medium text-slate-800">
                {verifyResult.job.printConfig?.totalPages} pages × {verifyResult.job.printConfig?.copies}
              </span>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Print Type</span>
              <span className="font-medium text-slate-800">
                {verifyResult.job.printConfig?.colorMode === 'BW' ? 'B&W' : 'Color'} ·{' '}
                {verifyResult.job.printConfig?.sides === 'DOUBLE' ? 'Duplex' : 'Single'}
              </span>
            </div>

            <div className="flex justify-between pt-1.5 border-t border-emerald-200/70 font-bold">
              <span className="text-slate-700">Total Paid</span>
              <span className="font-mono text-emerald-700">₹{verifyResult.job.pricing?.total}</span>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};
