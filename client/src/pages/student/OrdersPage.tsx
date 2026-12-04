import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Search, Inbox, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { printJobApi } from '../../api/printJobApi';
import { StatusBadge, Skeleton, ErrorState } from '../../components/ui';
import type { PrintJob } from '../../types';

const TABS = [
  { key: '', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'COLLECTED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

const ACTIVE_STATUSES = ['PAYMENT_PENDING', 'PAID', 'QUEUED', 'ACCEPTED', 'PRINTING', 'READY'];

const formatSpecs = (job: PrintJob, fallbackPages?: number) => {
  const cfg = job.printConfig;
  const pages = cfg?.totalPages || fallbackPages;
  const parts: string[] = [];
  if (pages) parts.push(`${pages}p`);
  parts.push(cfg?.colorMode === 'COLOR' ? 'Color' : 'B&W');
  parts.push(cfg?.sides === 'DOUBLE' ? 'Double-sided' : 'Single-sided');
  const copies = cfg?.copies || 1;
  if (copies > 1) parts.push(`${copies} copies`);
  return parts.join(' · ');
};

const StudentOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('');
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const statusParam = tab === 'active' ? undefined : tab || undefined;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['myJobs', 'list', user?._id, tab],
    queryFn: () => printJobApi.getMyJobs({ status: statusParam, limit: 50 }).then((r) => r.data.data),
    enabled: Boolean(user?._id),
  });

  useEffect(() => {
    if (!socket) return;
    const handleRefresh = () => {
      queryClient.invalidateQueries({ queryKey: ['myJobs'] });
    };
    socket.on('printJob:updated', handleRefresh);
    socket.on('printJob:created', handleRefresh);
    return () => {
      socket.off('printJob:updated', handleRefresh);
      socket.off('printJob:created', handleRefresh);
    };
  }, [socket, queryClient]);

  let jobs: PrintJob[] = data?.jobs ?? [];

  if (tab === 'active') {
    jobs = jobs.filter((j) => ACTIVE_STATUSES.includes(j.status));
  }

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    jobs = jobs.filter((j) => {
      const doc = typeof j.documentId === 'object' ? (j.documentId as { originalName?: string }) : null;
      const vendor = typeof j.vendorId === 'object' ? (j.vendorId as { shopName?: string }) : null;
      return (
        j.publicToken.toLowerCase().includes(q) ||
        (doc?.originalName || '').toLowerCase().includes(q) ||
        (vendor?.shopName || '').toLowerCase().includes(q)
      );
    });
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-5 animate-fade-in text-left">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Orders
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {data?.total ?? 0} total {data?.total === 1 ? 'order' : 'orders'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/print')}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer flex-shrink-0"
        >
          <Plus size={15} />
          <span>New Print</span>
        </button>
      </div>

      {/* Controls: Filter Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg w-full sm:w-auto overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.key
                  ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            id="order-search"
            type="text"
            placeholder="Search token, file, shop..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-blue-500"
          />
        </div>
      </div>

      {/* Orders List */}
      {error ? (
        <ErrorState message="Unable to load your orders." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-4 space-y-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center space-y-3">
          <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Inbox size={20} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {search || tab ? 'No matching orders' : 'No print orders yet'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {search || tab
                ? 'Try clearing your search or switching tabs.'
                : 'Upload a PDF to place your first print order.'}
            </p>
          </div>
          {!search && !tab && (
            <button
              type="button"
              onClick={() => navigate('/print')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Start Printing</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
          {jobs.map((job) => {
            const doc =
              typeof job.documentId === 'object'
                ? (job.documentId as { originalName?: string; pageCount?: number })
                : null;
            const vendor =
              typeof job.vendorId === 'object'
                ? (job.vendorId as { shopName?: string })
                : null;
            const extraDocs = (job.documentIds?.length || 1) - 1;
            const docName = doc?.originalName || 'Document.pdf';
            const vendorName = vendor?.shopName || 'Campus Stationery';
            const dateStr = new Date(job.createdAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <button
                key={job._id}
                type="button"
                onClick={() => navigate(`/student/orders/${job._id}`)}
                className="w-full px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 active:bg-slate-100/60 transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-blue-600 flex-shrink-0">
                      #{job.publicToken}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {docName}
                    </span>
                    {extraDocs > 0 && (
                      <span className="text-[11px] font-medium text-slate-500 flex-shrink-0">
                        +{extraDocs}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-500 truncate">
                    {formatSpecs(job, doc?.pageCount)} · {vendorName} · {dateStr}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={job.status} showIcon={false} />
                    <span className="text-xs font-semibold font-mono text-slate-900">
                      ₹{job.pricing?.total ?? 0}
                    </span>
                  </div>
                  <ChevronRight size={16} className="text-slate-300 hidden sm:block" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StudentOrdersPage;
