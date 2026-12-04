import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Search, Keyboard, RefreshCw, ArrowUpDown } from 'lucide-react';
import { vendorApi } from '../../api/vendorApi';
import { printJobApi } from '../../api/printJobApi';
import { Spinner, EmptyState, ErrorState } from '../../components/ui';
import { VendorOrderCard } from '../../components/vendor/VendorOrderCard';
import { VerifyPickupModal } from '../../components/vendor/VerifyPickupModal';
import { useSocket } from '../../context/SocketContext';
import { buildAuthenticatedFileUrl } from '../../utils/authStorage';
import { filterAndDedupeVendorJobs } from '../../utils/vendorJobs';
import { toast } from 'sonner';
import type { PrintJob } from '../../types';

const QUEUE_TABS = [
  { key: 'all', label: 'All Active' },
  { key: 'new', label: 'New / Pending' },
  { key: 'printing', label: 'Printing' },
  { key: 'ready', label: 'Ready for Pickup' },
  { key: 'completed', label: 'Completed' },
];

const VendorQueuePage: React.FC = () => {
  const [tab, setTab] = useState('all');
  const [sortOrder, setSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [searchTerm, setSearchTerm] = useState('');
  const [pickupModal, setPickupModal] = useState(false);
  const [pickupToken, setPickupToken] = useState('');
  const [verifyResult, setVerifyResult] = useState<{ job: PrintJob } | null>(null);

  const navigate = useNavigate();
  const qc = useQueryClient();
  const { socket } = useSocket();

  const { data: dashData } = useQuery({
    queryKey: ['vendorDashboard'],
    queryFn: () => vendorApi.getDashboard().then((r) => r.data.data),
    refetchInterval: 20000,
  });

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['vendorQueue', tab, sortOrder],
    queryFn: () =>
      vendorApi.getQueue({ status: tab, sort: sortOrder, limit: 100 }).then((r) => r.data.data),
    refetchInterval: 15000,
  });

  const jobs: PrintJob[] = data?.jobs ?? [];
  const stats = dashData?.stats;

  React.useEffect(() => {
    if (!socket) return;
    const refresh = () => {
      qc.invalidateQueries({ queryKey: ['vendorQueue'] });
      qc.invalidateQueries({ queryKey: ['vendorDashboard'] });
    };

    const handleConnect = () => {
      refresh();
    };

    socket.on('connect', handleConnect);
    socket.on('printJob:new', refresh);
    socket.on('printJob:updated', refresh);
    return () => {
      socket.off('connect', handleConnect);
      socket.off('printJob:new', refresh);
      socket.off('printJob:updated', refresh);
    };
  }, [socket, qc]);

  const actionMutation = useMutation({
    mutationFn: ({ action, id }: { action: string; id: string; printWindow?: Window | null }) => {
      const actions: Record<string, (jobId: string) => Promise<any>> = {
        accept: printJobApi.accept,
        start: printJobApi.start,
        ready: printJobApi.markReady,
      };
      return actions[action](id);
    },
    onSuccess: (response: any, variables) => {
      qc.invalidateQueries({ queryKey: ['vendorQueue'] });
      qc.invalidateQueries({ queryKey: ['vendorDashboard'] });

      if (variables.action === 'start') {
        const docUrl = buildAuthenticatedFileUrl(response?.data?.data?.documentUrl);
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

  const handleCardAction = (action: 'accept' | 'start' | 'ready', id: string) => {
    if (action === 'start') {
      const printWindow = window.open('about:blank', '_blank');
      actionMutation.mutate({ action, id, printWindow });
    } else {
      actionMutation.mutate({ action, id });
    }
  };

  const verifyMutation = useMutation({
    mutationFn: (token: string) => printJobApi.verifyToken(token).then((r) => r.data.data),
    onSuccess: (res) => setVerifyResult(res as { job: PrintJob }),
    onError: (err: any) =>
      toast.error(err.response?.data?.message || 'Invalid token or job is not ready for pickup'),
  });

  const collectMutation = useMutation({
    mutationFn: ({ id, token }: { id: string; token: string }) => printJobApi.collect(id, token),
    onSuccess: () => {
      toast.success('Order handed over successfully! Accrued to earnings.');
      setPickupModal(false);
      setVerifyResult(null);
      setPickupToken('');
      qc.invalidateQueries({ queryKey: ['vendorQueue'] });
      qc.invalidateQueries({ queryKey: ['vendorDashboard'] });
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.message || 'Confirmation failed. Please verify token.'),
  });

  const filteredJobs = filterAndDedupeVendorJobs(jobs, searchTerm);
  const tabCounts: Record<string, number | undefined> = {
    all: (stats?.pending ?? 0) + (stats?.printing ?? 0) + (stats?.ready ?? 0),
    new: stats?.pending,
    printing: stats?.printing,
    ready: stats?.ready,
    completed: stats?.completed,
  };

  const openVerifyModal = (job?: PrintJob) => {
    setPickupToken(job?.publicToken ?? '');
    setVerifyResult(job ? { job } : null);
    setPickupModal(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in text-left pb-8">
      {/* ─── Top Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Print Order Queue
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            Manage incoming orders, open print files, update statuses, and verify student pickups.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={isRefetching ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => openVerifyModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 shadow-xs transition-colors cursor-pointer"
            id="verify-pickup-btn"
          >
            <Keyboard size={16} />
            <span>Verify Token</span>
          </button>
        </div>
      </div>

      {/* ─── Filter Tabs, Sort & Search Bar ──────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {QUEUE_TABS.map((t) => {
            const count = tabCounts[t.key];
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                  tab === t.key
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{t.label}</span>
                {typeof count === 'number' && count > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      tab === t.key ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search token, student, file..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
            />
          </div>

          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowUpDown size={13} />
            <span>{sortOrder === 'oldest' ? 'Oldest First' : 'Newest First'}</span>
          </button>
        </div>
      </div>

      {/* ─── Order Cards Grid ────────────────────────────────────────────────── */}
      {error ? (
        <ErrorState message="Unable to load print queue." onRetry={() => refetch()} />
      ) : filteredJobs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-2xs">
          <EmptyState
            title="No print jobs match this filter"
            description="Incoming student orders will appear automatically in real-time."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredJobs.map((job) => (
            <VendorOrderCard
              key={job._id}
              job={job}
              idPrefix="queue"
              isActionPending={actionMutation.isPending}
              onAction={handleCardAction}
              onVerifyReady={(j) => openVerifyModal(j)}
              onView={(id) => navigate(`/vendor/orders/${id}`)}
            />
          ))}
        </div>
      )}

      <VerifyPickupModal
        isOpen={pickupModal}
        onClose={() => {
          setPickupModal(false);
          setVerifyResult(null);
          setPickupToken('');
        }}
        pickupToken={pickupToken}
        onTokenChange={setPickupToken}
        verifyResult={verifyResult}
        onResetVerify={() => {
          setVerifyResult(null);
          setPickupToken('');
        }}
        onVerify={(token) => verifyMutation.mutate(token)}
        onCollect={(id, token) => collectMutation.mutate({ id, token })}
        isVerifying={verifyMutation.isPending}
        isCollecting={collectMutation.isPending}
      />
    </div>
  );
};

export default VendorQueuePage;
