import React, { useState, useCallback, useRef } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  Printer,
  CheckCircle2,
  ListOrdered,
  IndianRupee,
  TrendingUp,
  ArrowRight,
  Search,
  Calendar,
  Keyboard,
  RefreshCw,
  Volume2,
  VolumeX,
  ArrowUpDown,
} from 'lucide-react';
import { vendorApi } from '../../api/vendorApi';
import { printJobApi } from '../../api/printJobApi';
import { Spinner, EmptyState, ErrorState } from '../../components/ui';
import { VendorOrderCard } from '../../components/vendor/VendorOrderCard';
import { VerifyPickupModal } from '../../components/vendor/VerifyPickupModal';
import { useSocket } from '../../context/SocketContext';
import { buildAuthenticatedFileUrl } from '../../utils/authStorage';
import { filterAndDedupeVendorJobs, playVendorAlertChime } from '../../utils/vendorJobs';
import { toast } from 'sonner';
import type { PrintJob } from '../../types';

const QUEUE_TABS = [
  { key: 'all', label: 'All Active' },
  { key: 'new', label: 'New / Pending' },
  { key: 'printing', label: 'Printing' },
  { key: 'ready', label: 'Ready for Pickup' },
  { key: 'completed', label: 'Completed' },
];

const VendorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { socket } = useSocket();

  const [tab, setTab] = useState('all');
  const [sortOrder, setSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [searchTerm, setSearchTerm] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pickupModal, setPickupModal] = useState(false);
  const [pickupToken, setPickupToken] = useState('');
  const [verifyResult, setVerifyResult] = useState<{ job: PrintJob } | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const {
    data: dashData,
    isLoading: dashLoading,
    error: dashError,
    refetch: refetchDash,
  } = useQuery({
    queryKey: ['vendorDashboard'],
    queryFn: () => vendorApi.getDashboard().then((r) => r.data.data),
    refetchInterval: 20000,
  });

  const {
    data: queueData,
    isLoading: queueLoading,
    isRefetching: queueRefetching,
    error: queueError,
    refetch: refetchQueue,
  } = useQuery({
    queryKey: ['vendorQueue', tab, sortOrder],
    queryFn: () =>
      vendorApi.getQueue({ status: tab, sort: sortOrder, limit: 100 }).then((r) => r.data.data),
    refetchInterval: 15000,
  });

  const jobs: PrintJob[] = queueData?.jobs ?? [];

  const playSound = useCallback(() => {
    if (soundEnabled) playVendorAlertChime(audioCtxRef);
  }, [soundEnabled]);

  React.useEffect(() => {
    if (!socket) return;

    const refresh = () => {
      qc.invalidateQueries({ queryKey: ['vendorDashboard'] });
      qc.invalidateQueries({ queryKey: ['vendorQueue'] });
    };

    const handleNewOrder = () => {
      refresh();
      toast.success('New Print Order received!', {
        duration: 6000,
        description: 'A new paid order has arrived in your queue.',
      });
      playSound();
    };

    const handleConnect = () => {
      refresh();
    };

    socket.on('connect', handleConnect);
    socket.on('printJob:new', handleNewOrder);
    socket.on('printJob:updated', refresh);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('printJob:new', handleNewOrder);
      socket.off('printJob:updated', refresh);
    };
  }, [socket, qc, playSound]);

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
      toast.error('Action failed. Please try again.');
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
      toast.success('Order handed over successfully!');
      setPickupModal(false);
      setVerifyResult(null);
      setPickupToken('');
      qc.invalidateQueries({ queryKey: ['vendorQueue'] });
      qc.invalidateQueries({ queryKey: ['vendorDashboard'] });
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.message || 'Confirmation failed. Please verify token.'),
  });

  if (dashLoading && queueLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner size="lg" />
      </div>
    );
  }

  if (dashError) {
    return <ErrorState message="Unable to load store dashboard." onRetry={() => refetchDash()} />;
  }

  const stats = dashData?.stats;
  const vendor = dashData?.vendor;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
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

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      playVendorAlertChime(audioCtxRef);
      toast.success('Order sound alerts enabled');
    } else {
      toast.info('Order sound alerts muted');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-left pb-8">
      {/* ─── Welcome & Quick Actions Header ───────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {greeting}, {vendor?.ownerName || 'Partner'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-700">{vendor?.shopName}</span>
            {vendor?.campus?.name && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-blue-600 font-semibold">{vendor.campus.name}</span>
              </>
            )}
            {vendor?.operatingHours?.open && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500">
                  {vendor.operatingHours.open} – {vendor.operatingHours.close}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleSound}
            title={soundEnabled ? 'Mute new-order chime' : 'Enable new-order chime'}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              soundEnabled
                ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
            }`}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span className="hidden sm:inline">{soundEnabled ? 'Alerts On' : 'Muted'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/vendor/analytics')}
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200 hover:bg-emerald-50 transition-colors cursor-pointer"
            title="View Analytics & Earnings"
          >
            <IndianRupee size={15} className="text-emerald-600" />
            <div className="text-left">
              <div className="text-[10px] uppercase font-bold text-emerald-700/80 leading-none">
                Today's Revenue
              </div>
              <div className="text-sm font-extrabold text-emerald-700 font-mono mt-0.5 leading-none">
                ₹{(stats?.todayRevenue ?? 0).toFixed(2)}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/vendor/queue')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 shadow-xs transition-all cursor-pointer"
            id="view-queue-btn"
          >
            <ListOrdered size={16} />
            <span>Open Queue</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* ─── 5 Operational Metric Cards ──────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <button
          type="button"
          onClick={() => setTab('all')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-blue-300 hover:shadow-xs transition-all cursor-pointer group text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-blue-600 transition-colors">
              Today
            </span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Calendar size={14} />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5 font-mono">
            {stats?.totalToday ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Total submissions</div>
        </button>

        <button
          type="button"
          onClick={() => setTab('new')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-amber-300 hover:shadow-xs transition-all cursor-pointer group text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-amber-600 transition-colors">
              Queued
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock size={14} />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1.5 font-mono">
            {stats?.pending ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Needs acceptance</div>
        </button>

        <button
          type="button"
          onClick={() => setTab('printing')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-indigo-300 hover:shadow-xs transition-all cursor-pointer group text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-indigo-600 transition-colors">
              Printing
            </span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Printer size={14} />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-indigo-600 mt-1.5 font-mono">
            {stats?.printing ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Accepted / in press</div>
        </button>

        <button
          type="button"
          onClick={() => setTab('ready')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-emerald-300 hover:shadow-xs transition-all cursor-pointer group text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-emerald-600 transition-colors">
              Ready
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 size={14} />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1.5 font-mono">
            {stats?.ready ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Awaiting collection</div>
        </button>

        <button
          type="button"
          onClick={() => setTab('completed')}
          className="col-span-2 sm:col-span-1 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 hover:shadow-xs transition-all cursor-pointer group text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-slate-800 transition-colors">
              Collected
            </span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <TrendingUp size={14} />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5 font-mono">
            {stats?.completed ?? 0}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Handed over today</div>
        </button>
      </div>

      {/* ─── Live Print Queue Section ────────────────────────────────────────── */}
      <div className="space-y-4">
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
            <div className="relative flex-1 sm:flex-initial min-w-[180px]">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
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
              title="Toggle queue sort order"
            >
              <ArrowUpDown size={13} />
              <span>{sortOrder === 'oldest' ? 'Oldest First' : 'Newest First'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                refetchDash();
                refetchQueue();
              }}
              disabled={queueRefetching}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              title="Refresh queue"
            >
              <RefreshCw size={13} className={queueRefetching ? 'animate-spin' : ''} />
            </button>

            <button
              type="button"
              onClick={() => openVerifyModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors flex-shrink-0 cursor-pointer"
              title="Verify Pickup Token"
            >
              <Keyboard size={14} />
              <span>Verify Token</span>
            </button>
          </div>
        </div>

        {queueError ? (
          <ErrorState message="Unable to load print queue." onRetry={() => refetchQueue()} />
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
                idPrefix="dash"
                isActionPending={actionMutation.isPending}
                onAction={handleCardAction}
                onVerifyReady={(j) => openVerifyModal(j)}
                onView={(id) => navigate(`/vendor/orders/${id}`)}
              />
            ))}
          </div>
        )}
      </div>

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

export default VendorDashboard;
