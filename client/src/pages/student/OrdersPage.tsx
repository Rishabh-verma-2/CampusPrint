import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search, Inbox, FileText, Plus, RefreshCw } from 'lucide-react';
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
  if (pages) parts.push(`${pages} ${pages === 1 ? 'page' : 'pages'}`);
  parts.push(cfg?.colorMode === 'COLOR' ? 'Color' : 'B&W');
  parts.push(cfg?.sides === 'DOUBLE' ? 'Double-sided' : 'Single-sided');
  const copies = cfg?.copies || 1;
  if (copies > 1) parts.push(`${copies} copies`);
  return parts.join(' • ');
};

const StudentOrdersPage: React.FC = () => {
  const [tab, setTab] = useState('');
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const statusParam = tab === 'active' ? undefined : tab || undefined;

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['myJobs', tab],
    queryFn: () => printJobApi.getMyJobs({ status: statusParam, limit: 50 }).then((r) => r.data.data),
  });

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
    <div className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-5 animate-fade-in text-left">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            My Orders
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {data?.total ?? 0} total print {data?.total === 1 ? 'order' : 'orders'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={isRefetching ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/print')}
            className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            <span>New Print</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            id="order-search"
            type="text"
            placeholder="Search by token, file name, or shop..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === t.key
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {error ? (
        <ErrorState message="Unable to load your orders." onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center shadow-xs space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Inbox size={22} />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              {search || tab ? 'No matching orders' : 'No print orders yet'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm mx-auto">
              {search || tab
                ? 'Try clearing your search or switching status filters.'
                : 'Upload a PDF document to place your first campus print order.'}
            </p>
          </div>
          {!search && !tab && (
            <button
              type="button"
              onClick={() => navigate('/print')}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-lg shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} />
              <span>Start New Print</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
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
            const formattedDate = new Date(job.createdAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={job._id}
                onClick={() => navigate(`/student/orders/${job._id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/student/orders/${job._id}`);
                  }
                }}
                role="button"
                tabIndex={0}
                className="bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 shadow-xs hover:shadow-sm transition-all cursor-pointer text-left"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  {/* Left Info */}
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <FileText size={19} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {docName}
                        </h3>
                        {extraDocs > 0 && (
                          <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded flex-shrink-0">
                            +{extraDocs}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {formatSpecs(job, doc?.pageCount)}
                      </p>
                      <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-700">{vendorName}</span>
                        <span className="text-slate-300">•</span>
                        <span>{formattedDate}</span>
                      </p>
                    </div>
                  </div>

                  {/* Right Status, Token & Action */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-100 flex-shrink-0">
                    <StatusBadge status={job.status} />
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                        Token: {job.publicToken}
                      </span>
                      <span className="text-sm font-bold text-slate-900 font-mono">
                        ₹{job.pricing?.total ?? 0}
                      </span>
                      <ArrowRight size={15} className="text-slate-400 hidden sm:inline-block" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StudentOrdersPage;
