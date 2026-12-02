import React from 'react';
import { RefreshCw } from 'lucide-react';

interface AdminErrorStateProps {
  title?: string;
  message?: string;
  onRetry: () => void;
}

export const AdminErrorState: React.FC<AdminErrorStateProps> = ({
  title = 'Unable to load data',
  message = 'Please check your network or server connection and try again.',
  onRetry,
}) => (
  <div className="p-8 bg-white border border-slate-200 rounded-2xl text-center space-y-3 shadow-xs">
    <div className="text-rose-600 font-bold text-sm sm:text-base">{title}</div>
    <p className="text-xs text-slate-500 max-w-sm mx-auto">{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
    >
      <RefreshCw size={13} />
      <span>Retry</span>
    </button>
  </div>
);
