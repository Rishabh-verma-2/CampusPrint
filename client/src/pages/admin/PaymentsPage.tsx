import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CreditCard,
  RefreshCw,
  Search,
  ShieldCheck,
  Receipt,
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { Spinner } from '../../components/ui';
import { AdminErrorState } from '../../components/admin/AdminErrorState';

interface PaymentItem {
  _id: string;
  printJobId?: { _id: string; publicToken: string };
  studentId?: { name: string; email: string; phone: string; enrollmentNumber?: string };
  amount: number;
  currency: string;
  gateway?: string;
  paymentMethod?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  status: string;
  createdAt: string;
}

const statusFilters = ['ALL', 'SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'];

const statusStyle = (status: string) => {
  if (status === 'SUCCESS') return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  if (status === 'PENDING' || status === 'CREATED') return 'bg-amber-50 text-amber-700 border border-amber-200';
  if (status === 'REFUNDED' || status === 'PARTIALLY_REFUNDED') return 'bg-blue-50 text-blue-700 border border-blue-200';
  return 'bg-rose-50 text-rose-700 border border-rose-200';
};

const PaymentsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const {
    data,
    isLoading,
    isRefetching,
    refetch,
    error,
  } = useQuery({
    queryKey: ['adminPayments', search, statusFilter],
    queryFn: () =>
      adminApi
        .getPayments({
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          search: search.trim() || undefined,
        })
        .then((r) => r.data.data),
  });

  const { data: settingsData } = useQuery({
    queryKey: ['adminSettings'],
    queryFn: () => adminApi.getSettings().then((r) => r.data.data),
  });

  const payments: PaymentItem[] = data?.payments || [];
  const total = data?.total ?? payments.length;
  const summary = data?.summary || {
    grossProcessed: 0,
    successCount: 0,
    pendingCount: 0,
    failedCount: 0,
    refundedCount: 0,
  };
  const platformFee = settingsData?.settings?.platformFee ?? 2;

  return (
    <div className="space-y-6 text-left animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-2">
            <ShieldCheck size={12} />
            <span>Cashfree Payment Gateway Active</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Payments &amp; Transactions
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            CampusPrint financial ledger, UPI/card collections, and platform convenience fee accounting
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isRefetching}
          className="self-start sm:self-auto px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw size={14} className={isRefetching ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Transactions
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{total}</p>
          <span className="text-[11px] text-slate-400">Matching current filter</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Gross Collected
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1 font-mono">
            ₹{Number(summary.grossProcessed || 0).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-400">
            {summary.successCount} successful payments
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Convenience Fee
          </p>
          <p className="text-2xl font-bold text-blue-600 mt-1 font-mono">
            ₹{Number(platformFee).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-400">Per print order</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Gateway Breakdown
          </p>
          <div className="flex items-center gap-2 mt-1.5 text-xs font-semibold">
            <span className="text-amber-600">{summary.pendingCount} pending</span>
            <span className="text-slate-300">•</span>
            <span className="text-rose-600">{summary.failedCount} failed</span>
          </div>
          <span className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
            <CreditCard size={11} /> Cashfree PG
          </span>
        </div>
      </div>

      {/* Filter / Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <input
            type="text"
            placeholder="Search by order ID, token, or student..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400"
          />
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
        </div>

        <div className="flex flex-wrap gap-1.5 w-full md:w-auto">
          {statusFilters.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === st
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger List / Table */}
      {error ? (
        <AdminErrorState title="Unable to load payments" onRetry={() => refetch()} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-12 flex flex-col items-center justify-center gap-3">
              <Spinner />
              <p className="text-xs text-slate-500">Loading payment ledger...</p>
            </div>
          ) : payments.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
                <Receipt size={20} />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">No Payment Records</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                {search || statusFilter !== 'ALL'
                  ? 'No transactions match your current search or status filter.'
                  : 'Online payment transactions from Cashfree will appear here as students place orders.'}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {payments.map((p) => (
                  <div key={p._id} className="p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-slate-900 truncate">
                        {p.gatewayPaymentId || p.gatewayOrderId || p._id}
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusStyle(p.status)}`}>
                        {p.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate">
                          {p.studentId?.name || 'Student'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Token: <span className="font-mono font-semibold text-blue-700">{p.printJobId?.publicToken || '—'}</span>
                          {p.paymentMethod ? ` • ${p.paymentMethod.toUpperCase()}` : ''}
                        </div>
                      </div>
                      <span className="font-bold font-mono text-slate-900 flex-shrink-0">
                        ₹{Number(p.amount || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(p.createdAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4">Transaction / Gateway Order ID</th>
                      <th className="py-3 px-4">Order Token</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Method</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p._id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                          <div>{p.gatewayPaymentId || p.gatewayOrderId || p._id}</div>
                          {p.gatewayPaymentId && p.gatewayOrderId && (
                            <div className="text-[10px] font-normal text-slate-400">
                              {p.gatewayOrderId}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-blue-700">
                          {p.printJobId?.publicToken || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          <div className="font-medium text-slate-900">{p.studentId?.name || 'Student'}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {p.studentId?.enrollmentNumber || p.studentId?.phone || ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 uppercase text-[11px]">
                          {p.paymentMethod || p.gateway || 'CASHFREE'}
                        </td>
                        <td className="py-3 px-4 font-bold font-mono text-slate-900">
                          ₹{Number(p.amount || 0).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusStyle(p.status)}`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500 text-[11px]">
                          {new Date(p.createdAt).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default PaymentsPage;
