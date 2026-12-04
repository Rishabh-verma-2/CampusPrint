import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Printer,
  Search,
  RefreshCw,
  Eye,
  Filter,
  FileText,
  Building2,
  User,
  Layers,
  CreditCard,
  Clock,
  Download,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '../../api/adminApi';
import { StatusBadge, Spinner } from '../../components/ui';
import { AdminErrorState } from '../../components/admin/AdminErrorState';
import { Modal } from '../../components/common/Modal';

interface AdminOrder {
  _id: string;
  publicToken: string;
  studentId?: {
    _id: string;
    name: string;
    email: string;
    phone: string;
    enrollmentNumber?: string;
  };
  customerName?: string;
  customerPhone?: string;
  customerEnrollment?: string;
  vendorId?: {
    _id: string;
    shopName: string;
    phone?: string;
    address?: string;
  };
  documentId?: {
    _id: string;
    originalName: string;
    fileSize: number;
    pageCount: number;
    fileType?: string;
    isDeleted?: boolean;
  } | null;
  documentIds?: Array<{
    _id: string;
    originalName: string;
    fileSize: number;
    pageCount: number;
    fileType?: string;
    isDeleted?: boolean;
  }>;
  documentSnapshots?: Array<{
    originalName: string;
    fileSize?: number;
    pageCount?: number;
  }>;
  printConfig: {
    colorMode: 'BW' | 'COLOR';
    sides?: 'SINGLE' | 'DOUBLE';
    copies: number;
    totalPages: number;
    pageRanges?: string;
  };
  pricing: {
    subtotal: number;
    platformFee: number;
    vendorAmount?: number;
    total: number;
  };
  status: string;
  createdAt: string;
  acceptedAt?: string;
  readyAt?: string;
  collectedAt?: string;
  updatedAt?: string;
}

const statusOptions = [
  { label: 'All Statuses', value: 'ALL' },
  { label: 'Queued', value: 'QUEUED' },
  { label: 'Accepted', value: 'ACCEPTED' },
  { label: 'Printing', value: 'PRINTING' },
  { label: 'Ready', value: 'READY' },
  { label: 'Collected', value: 'COLLECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

const OrdersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const statusFilter = searchParams.get('status') || 'ALL';

  const [search, setSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [confirmCleanupTarget, setConfirmCleanupTarget] = useState<'ALL' | string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    orderId: string;
    docId?: string;
    name: string;
    pageCount?: number;
  } | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [downloadingDocKey, setDownloadingDocKey] = useState<string | null>(null);

  useEffect(() => {
    if (!previewDoc) {
      setPreviewBlobUrl(null);
      setPreviewError(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setPreviewLoading(true);
    setPreviewError(null);

    adminApi
      .fetchOrderPdfBlob(previewDoc.orderId, previewDoc.docId)
      .then((res) => {
        if (cancelled) return;
        const blob = new Blob([res.data], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(blob);
        setPreviewBlobUrl(objectUrl);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setPreviewError(
          err?.response?.data?.message || 'Unable to load PDF preview. It may have been deleted.'
        );
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewDoc]);

  const handleDownloadPdf = async (orderId: string, name: string, docId?: string) => {
    const key = docId || orderId;
    setDownloadingDocKey(key);
    try {
      const res = await adminApi.fetchOrderPdfBlob(orderId, docId);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name || 'document.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Unable to download PDF');
    } finally {
      setDownloadingDocKey(null);
    }
  };

  const cleanupMutation = useMutation({
    mutationFn: (orderId?: string) => adminApi.deleteCompletedOrderPdfs(orderId),
    onSuccess: (res) => {
      toast.success(res.data?.message || 'Completed order PDFs deleted');
      setConfirmCleanupTarget(null);
      queryClient.invalidateQueries({ queryKey: ['adminOrders'] });
      if (selectedOrderId) {
        queryClient.invalidateQueries({ queryKey: ['adminOrderSingle', selectedOrderId] });
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to delete completed PDFs');
    },
  });

  const handleStatusChange = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'ALL') {
      next.delete('status');
    } else {
      next.set('status', value);
    }
    setSearchParams(next, { replace: true });
  };

  const {
    data,
    isLoading,
    isRefetching,
    refetch,
    error,
  } = useQuery({
    queryKey: ['adminOrders', search, statusFilter],
    queryFn: () =>
      adminApi
        .getOrders({
          search: search.trim() || undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
        })
        .then((r) => r.data.data),
  });

  const { data: singleOrderData, isLoading: isLoadingSingle } = useQuery({
    queryKey: ['adminOrderSingle', selectedOrderId],
    queryFn: () =>
      selectedOrderId ? adminApi.getOrderById(selectedOrderId).then((r) => r.data.data) : null,
    enabled: !!selectedOrderId,
  });

  const jobs: AdminOrder[] = data?.jobs || [];
  const total = data?.total ?? jobs.length;
  const pendingCompletedPdfsCount: number = data?.pendingCompletedPdfsCount ?? 0;

  const completedCount = jobs.filter((j) => j.status === 'COLLECTED').length;
  const inProgressCount = jobs.filter((j) =>
    ['QUEUED', 'ACCEPTED', 'PRINTING', 'READY'].includes(j.status)
  ).length;
  const cancelledCount = jobs.filter((j) => j.status === 'CANCELLED').length;

  const selectedOrder = singleOrderData?.job || jobs.find((j) => j._id === selectedOrderId);

  const selectedLiveDocs = selectedOrder
    ? selectedOrder.documentIds && selectedOrder.documentIds.length > 0
      ? selectedOrder.documentIds.filter((d: any) => d && !d.isDeleted)
      : selectedOrder.documentId && !selectedOrder.documentId.isDeleted
      ? [selectedOrder.documentId]
      : []
    : [];

  const selectedSnapshotDocs = selectedOrder?.documentSnapshots || [];

  return (
    <div className="space-y-6 text-left animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-2">
            <Printer size={12} />
            <span>Parul University Print Stream</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Print Orders
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Monitor, audit, and inspect student print jobs across campus print stores
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setConfirmCleanupTarget('ALL')}
            className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Trash2 size={14} />
            <span>Delete Completed PDFs</span>
            {pendingCompletedPdfsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                {pendingCompletedPdfsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={isRefetching ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Orders
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{total}</p>
          <span className="text-[11px] text-slate-400">Matching current filter</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            In Progress
          </p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{inProgressCount}</p>
          <span className="text-[11px] text-slate-400">Queued or being printed</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Completed
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{completedCount}</p>
          <span className="text-[11px] text-slate-400">Collected by students</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Cancelled
          </p>
          <p className="text-2xl font-bold text-rose-600 mt-1">{cancelledCount}</p>
          <span className="text-[11px] text-slate-400">Voided or declined</span>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full lg:w-80">
          <input
            type="text"
            placeholder="Search by 4-digit token, student, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400"
          />
          <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
        </div>

        <div className="flex items-start sm:items-center gap-2 w-full lg:w-auto">
          <Filter size={14} className="text-slate-400 shrink-0 mt-1.5 sm:mt-0" />
          <div className="flex flex-wrap gap-1.5">
            {statusOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleStatusChange(opt.value)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === opt.value
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Orders List / Table */}
      {error ? (
        <AdminErrorState title="Unable to load print orders" onRetry={() => refetch()} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-12 flex flex-col items-center justify-center gap-3">
              <Spinner />
              <p className="text-xs text-slate-500">Loading print orders...</p>
            </div>
          ) : jobs.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
                <FileText size={20} />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">No Orders Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                {search || statusFilter !== 'ALL'
                  ? 'No print orders match the selected filters.'
                  : 'No student print jobs recorded in the system yet.'}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {jobs.map((job) => {
                  const studentName = job.studentId?.name || job.customerName || 'Student';
                  const shopName = job.vendorId?.shopName || 'Campus Store';
                  const isDouble = job.printConfig?.sides === 'DOUBLE';

                  return (
                    <div key={job._id} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-blue-700 text-sm">
                          #{job.publicToken}
                        </span>
                        <StatusBadge status={job.status as any} showIcon={false} />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{studentName}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {shopName} • {job.printConfig?.totalPages || 1}p × {job.printConfig?.copies || 1} ({job.printConfig?.colorMode === 'COLOR' ? 'Color' : 'B&W'}, {isDouble ? 'Double' : 'Single'})
                          </div>
                        </div>
                        <div className="font-bold font-mono text-slate-900 flex-shrink-0">
                          ₹{job.pricing?.total ?? 0}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-400">
                          {new Date(job.createdAt).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(job._id)}
                          className="px-2.5 py-1 text-blue-600 bg-blue-50 rounded-lg inline-flex items-center gap-1 font-semibold"
                        >
                          <Eye size={13} />
                          <span>View</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4">Token</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Vendor Shop</th>
                      <th className="py-3 px-4">Specs &amp; Pages</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4">Date &amp; Time</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {jobs.map((job) => {
                      const studentName = job.studentId?.name || job.customerName || 'Student';
                      const studentPhone = job.studentId?.phone || job.customerPhone || '';
                      const studentEnrollment =
                        job.studentId?.enrollmentNumber || job.customerEnrollment || '';
                      const shopName = job.vendorId?.shopName || 'Campus Store';
                      const isDouble = job.printConfig?.sides === 'DOUBLE';

                      return (
                        <tr key={job._id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-blue-700">
                            {job.publicToken}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{studentName}</div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {studentEnrollment || studentPhone || '—'}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-800">{shopName}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">
                              {job.printConfig?.totalPages || 1} pages × {job.printConfig?.copies || 1}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {job.printConfig?.colorMode === 'COLOR' ? 'Color' : 'B&W'} •{' '}
                              {isDouble ? 'Double-sided' : 'Single-sided'}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900 font-mono">
                            ₹{job.pricing?.total ?? 0}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <StatusBadge status={job.status as any} showIcon={false} />
                          </td>
                          <td className="py-3 px-4 text-slate-500 text-[11px]">
                            <div>
                              {new Date(job.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {new Date(job.createdAt).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedOrderId(job._id)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors inline-flex items-center gap-1 text-xs font-semibold"
                            >
                              <Eye size={14} />
                              <span>View</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Order Details Modal */}
      <Modal
        isOpen={Boolean(selectedOrderId)}
        onClose={() => setSelectedOrderId(null)}
        size="lg"
        title={
          selectedOrder?.publicToken
            ? `Order Details — ${selectedOrder.publicToken}`
            : 'Order Details'
        }
        subtitle="Order audit record & fulfillment breakdown"
        headerExtra={
          selectedOrder ? (
            <StatusBadge status={selectedOrder.status as any} showIcon={false} />
          ) : undefined
        }
        footer={
          <button
            type="button"
            onClick={() => setSelectedOrderId(null)}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Close
          </button>
        }
      >
        {isLoadingSingle ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2.5">
            <Spinner />
            <p className="text-xs text-slate-500">Loading order details...</p>
          </div>
        ) : selectedOrder ? (
          <>
            {/* Status & Total Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div>
                <span className="text-[11px] font-medium text-slate-500 block">Submitted</span>
                <span className="text-xs font-semibold text-slate-900 mt-0.5 inline-flex items-center gap-1.5">
                  <Clock size={13} className="text-slate-400" />
                  {new Date(selectedOrder.createdAt).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-medium text-slate-500 block">Total Charged</span>
                <span className="text-lg font-extrabold font-mono text-blue-700">
                  ₹{selectedOrder.pricing?.total ?? 0}
                </span>
              </div>
            </div>

            {/* Student & Store 2-Column Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Student Info */}
              <div className="space-y-2 min-w-0">
                <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <User size={13} /> Student Details
                </h4>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 flex-shrink-0">Name</span>
                    <span className="font-semibold text-slate-900 text-right truncate">
                      {selectedOrder.studentId?.name || selectedOrder.customerName || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 flex-shrink-0">Enrollment</span>
                    <span className="font-mono font-medium text-slate-900 text-right">
                      {selectedOrder.studentId?.enrollmentNumber ||
                        selectedOrder.customerEnrollment ||
                        '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 flex-shrink-0">Contact</span>
                    <span className="font-mono text-slate-900 text-right">
                      {selectedOrder.studentId?.phone || selectedOrder.customerPhone || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Store Info */}
              <div className="space-y-2 min-w-0">
                <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 size={13} /> Assigned Print Store
                </h4>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 flex-shrink-0">Shop Name</span>
                    <span className="font-semibold text-slate-900 text-right truncate">
                      {selectedOrder.vendorId?.shopName || 'Campus Store'}
                    </span>
                  </div>
                  {selectedOrder.vendorId?.address && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 flex-shrink-0">Location</span>
                      <span className="text-slate-700 text-right break-words">
                        {selectedOrder.vendorId.address}
                      </span>
                    </div>
                  )}
                  {selectedOrder.vendorId?.phone && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 flex-shrink-0">Shop Phone</span>
                      <span className="font-mono text-slate-700 text-right">
                        {selectedOrder.vendorId.phone}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Print Configuration */}
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Layers size={13} /> Print Specifications
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[11px] text-slate-500 block">Color Mode</span>
                  <span className="font-semibold text-slate-900 mt-0.5 block">
                    {selectedOrder.printConfig?.colorMode === 'COLOR' ? 'Full Color' : 'B&W'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[11px] text-slate-500 block">Sides</span>
                  <span className="font-semibold text-slate-900 mt-0.5 block">
                    {selectedOrder.printConfig?.sides === 'DOUBLE' ? 'Double-Sided' : 'Single-Sided'}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[11px] text-slate-500 block">Copies</span>
                  <span className="font-semibold text-slate-900 mt-0.5 block">
                    {selectedOrder.printConfig?.copies || 1}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-[11px] text-slate-500 block">Total Pages</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">
                    {selectedOrder.printConfig?.totalPages || 1} pages
                  </span>
                </div>
              </div>
              {selectedOrder.printConfig?.pageRanges &&
                selectedOrder.printConfig.pageRanges !== 'all' && (
                  <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Custom Page Selection: <span className="font-mono font-semibold">{selectedOrder.printConfig.pageRanges}</span>
                  </div>
                )}
            </div>

            {/* Documents List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText size={13} /> Documents
                </h4>
                {selectedLiveDocs.length > 0 &&
                  ['COLLECTED', 'CANCELLED', 'FAILED'].includes(selectedOrder.status) && (
                    <button
                      type="button"
                      onClick={() => setConfirmCleanupTarget(selectedOrder._id)}
                      className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={12} />
                      <span>Delete PDF from Storage</span>
                    </button>
                  )}
              </div>

              <div className="space-y-2">
                {selectedLiveDocs.length > 0 ? (
                  selectedLiveDocs.map((doc: any, idx: number) => (
                    <div
                      key={doc._id || idx}
                      className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900 truncate">
                          {doc.originalName || 'Document.pdf'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {doc.pageCount || 1} pages
                          {typeof doc.fileSize === 'number'
                            ? ` • ${(doc.fileSize / 1024).toFixed(0)} KB`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({
                              orderId: selectedOrder._id,
                              docId: doc._id,
                              name: doc.originalName || 'Document.pdf',
                              pageCount: doc.pageCount,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Eye size={13} />
                          <span>View PDF</span>
                        </button>
                        <button
                          type="button"
                          disabled={downloadingDocKey === (doc._id || selectedOrder._id)}
                          onClick={() =>
                            handleDownloadPdf(
                              selectedOrder._id,
                              doc.originalName || 'Document.pdf',
                              doc._id
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
                          title="Download PDF"
                        >
                          {downloadingDocKey === (doc._id || selectedOrder._id) ? (
                            <Spinner size="sm" />
                          ) : (
                            <Download size={13} />
                          )}
                          <span>Download</span>
                        </button>
                      </div>
                    </div>
                  ))
                ) : selectedSnapshotDocs.length > 0 ? (
                  selectedSnapshotDocs.map((snap: any, idx: number) => (
                    <div
                      key={`${snap.originalName}-${idx}`}
                      className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900 truncate">
                          {snap.originalName}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {snap.pageCount ? `${snap.pageCount} pages` : ''}
                          {snap.pageCount && typeof snap.fileSize === 'number' ? ' • ' : ''}
                          {typeof snap.fileSize === 'number'
                            ? `${(snap.fileSize / 1024).toFixed(0)} KB • `
                            : ''}
                          PDF deleted from storage
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic bg-slate-50 border border-slate-200 rounded-xl p-3">
                    PDF deleted from storage
                  </p>
                )}
              </div>
            </div>

            {/* Pricing Breakdown */}
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <CreditCard size={13} /> Pricing Breakdown
              </h4>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Printing Subtotal</span>
                  <span className="font-medium font-mono text-slate-900">
                    ₹{selectedOrder.pricing?.subtotal ?? 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Platform Convenience Fee</span>
                  <span className="font-medium font-mono text-slate-900">
                    ₹{selectedOrder.pricing?.platformFee ?? 2}
                  </span>
                </div>
                {typeof selectedOrder.pricing?.vendorAmount === 'number' && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Vendor Payout</span>
                    <span className="font-medium font-mono text-emerald-700">
                      ₹{selectedOrder.pricing.vendorAmount}
                    </span>
                  </div>
                )}
                <div className="border-t border-slate-200 pt-2 flex justify-between font-bold">
                  <span className="text-slate-900">Total Charged</span>
                  <span className="font-mono text-blue-700">₹{selectedOrder.pricing?.total ?? 0}</span>
                </div>
              </div>
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-500 text-center py-6">Order not found</p>
        )}
      </Modal>

      {/* PDF Preview Modal */}
      <Modal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        size="xl"
        title={previewDoc?.name || 'PDF Preview'}
        subtitle={
          previewDoc?.pageCount ? `${previewDoc.pageCount} pages` : 'Document preview'
        }
        bodyClassName="p-4 bg-slate-50"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {previewBlobUrl && previewDoc && (
                <a
                  href={previewBlobUrl}
                  download={previewDoc.name}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download size={14} />
                  <span>Download PDF</span>
                </a>
              )}
              {previewBlobUrl && (
                <a
                  href={previewBlobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink size={13} />
                  <span>Open in Tab</span>
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPreviewDoc(null)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        }
      >
        {previewLoading ? (
          <div className="h-[55dvh] flex flex-col items-center justify-center gap-3">
            <Spinner size="lg" />
            <p className="text-xs text-slate-500">Loading PDF preview...</p>
          </div>
        ) : previewError ? (
          <div className="h-[40dvh] flex flex-col items-center justify-center text-center p-6 space-y-2">
            <p className="text-sm font-semibold text-rose-600">Preview Unavailable</p>
            <p className="text-xs text-slate-500 max-w-sm">{previewError}</p>
          </div>
        ) : previewBlobUrl ? (
          <iframe
            title={previewDoc?.name || 'PDF Preview'}
            src={previewBlobUrl}
            className="w-full h-[65dvh] sm:h-[72dvh] rounded-xl border border-slate-200 bg-white"
          />
        ) : null}
      </Modal>

      {/* Delete Completed PDFs Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmCleanupTarget)}
        onClose={() => setConfirmCleanupTarget(null)}
        size="sm"
        title={
          confirmCleanupTarget === 'ALL'
            ? 'Delete Completed Orders PDFs?'
            : 'Delete Order PDF from Storage?'
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmCleanupTarget(null)}
              className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={cleanupMutation.isPending}
              onClick={() =>
                cleanupMutation.mutate(
                  confirmCleanupTarget === 'ALL' ? undefined : (confirmCleanupTarget as string)
                )
              }
              className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {cleanupMutation.isPending && <Spinner size="sm" />}
              <span>Delete PDFs</span>
            </button>
          </>
        }
      >
        <p className="text-xs text-slate-600 leading-relaxed">
          {confirmCleanupTarget === 'ALL'
            ? `This will permanently delete stored PDFs for all completed (COLLECTED) orders (${pendingCompletedPdfsCount} order(s) currently have stored PDFs) from Cloudinary and the database, while keeping only the document names on the order history.`
            : 'This will permanently delete this order’s stored PDF file(s) from Cloudinary and the database while keeping only the document name in the order record.'}
        </p>
      </Modal>
    </div>
  );
};

export default OrdersPage;
