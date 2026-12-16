import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Link2,
  RefreshCw,
  Repeat2,
  Unlink,
} from 'lucide-react';
import {
  LIVE_BA_DEVICES_PLACEMENT_NOTE,
  LIVE_BA_DEVICES_READ_ONLY_NOTE,
  LIVE_BA_DEVICES_SCOPE_LABEL,
  canBusinessAdminAssignDevice,
  canBusinessAdminReassignOrUnmapDevice,
  formatBaDeviceAssignment,
  formatBusinessAdminUnmapSuccessMessage,
  formatBaDeviceIdentifiers,
  formatBaDevicePlacement,
  mapBusinessAdminDevicesError,
} from '../../auth/businessAdminDevices';
import { listBusinessAdminDevicesPage } from '../../services/businessAdminDevicesService';
import type {
  BusinessAdminDeviceStatus,
  BusinessAdminDeviceView,
} from '../../types/businessAdminDevices';
import {
  BA_DEVICE_LIST_STATUSES,
  DEFAULT_BA_DEVICES_PAGE_SIZE,
} from '../../types/businessAdminDevices';
import { formatWithdrawalDate } from '../../utils/formatters';
import {
  BusinessAdminDeviceMutationModal,
  type BusinessAdminDeviceMutationMode,
} from './BusinessAdminDeviceMutationModal';

type StatusFilter = BusinessAdminDeviceStatus | 'ALL';

export const BusinessAdminDevicesMonitor: React.FC = () => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [devices, setDevices] = useState<BusinessAdminDeviceView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_BA_DEVICES_PAGE_SIZE);
  const [mutationTarget, setMutationTarget] = useState<{
    device: BusinessAdminDeviceView;
    mode: BusinessAdminDeviceMutationMode;
  } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const listRequestIdRef = useRef(0);

  const loadPage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
    }) => {
      const requestId = ++listRequestIdRef.current;
      setIsLoading(true);
      setLoadError(null);
      try {
        const page = await listBusinessAdminDevicesPage({
          status: statusFilter === 'ALL' ? null : statusFilter,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== listRequestIdRef.current) return;
        setDevices(page.devices);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) setPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return;
        setDevices([]);
        setNextPageToken(null);
        setLoadError(mapBusinessAdminDevicesError(err).message);
      } finally {
        if (requestId === listRequestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [statusFilter, pageSize]
  );

  useEffect(() => {
    void loadPage({ pageToken: null, pageIndex: 0, replaceStack: true });
  }, [loadPage]);

  const resetCursors = () => {
    setPageIndex(0);
    setPageTokenStack([null]);
    setNextPageToken(null);
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    void loadPage({
      pageToken: pageTokenStack[pageIndex] ?? null,
      pageIndex,
    });
  };

  const openDetail = (deviceId: string) => {
    navigate(
      `/business-owner/organization/devices/${encodeURIComponent(deviceId)}`
    );
  };

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      {mutationTarget && (
        <BusinessAdminDeviceMutationModal
          mode={mutationTarget.mode}
          device={mutationTarget.device}
          onClose={() => setMutationTarget(null)}
          onSuccess={(updated, created) => {
            setDevices((prev) =>
              prev.map((row) =>
                row.deviceId === updated.deviceId ? updated : row
              )
            );
            setMutationTarget(null);
            const verb =
              mutationTarget.mode === 'assign'
                ? created
                  ? 'assigned'
                  : 'already matched assign for'
                : mutationTarget.mode === 'reassign'
                  ? created
                    ? 'reassigned'
                    : 'already matched reassign for'
                  : created
                    ? 'unmapped'
                    : 'already matched unmap for';
            setFeedback(
              mutationTarget.mode === 'unmap'
                ? formatBusinessAdminUnmapSuccessMessage(updated.deviceId)
                : `Device ${updated.deviceId} ${verb} ${formatBaDeviceAssignment(updated)}.`
            );
            void loadPage({
              pageToken: pageTokenStack[pageIndex] ?? null,
              pageIndex,
            });
          }}
        />
      )}

      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              Device Management
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_BA_DEVICES_SCOPE_LABEL} {LIVE_BA_DEVICES_READ_ONLY_NOTE}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              {LIVE_BA_DEVICES_PLACEMENT_NOTE}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
            />
            Refresh
          </button>
        </div>

        {feedback && (
          <div className="flex items-start gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <p className="font-medium flex-1">{feedback}</p>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-emerald-700 font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="ba-devices-status"
            >
              Status
            </label>
            <select
              id="ba-devices-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StatusFilter);
                resetCursors();
              }}
              aria-label="Device status filter"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            >
              <option value="ALL">All</option>
              {BA_DEVICE_LIST_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load devices</p>
              <p className="mt-0.5">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="underline font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#F9FAFB] shadow-[0_1px_0_0_#E5E7EB]">
              <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-2.5 px-3.5">Device</th>
                <th className="py-2.5 px-3.5">Type &amp; IDs</th>
                <th className="py-2.5 px-3.5">Status</th>
                <th className="py-2.5 px-3.5">Assigned Staff</th>
                <th className="py-2.5 px-3.5">Current placement</th>
                <th className="py-2.5 px-3.5">Updated</th>
                <th className="py-2.5 px-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-gray-500">
                    Loading devices…
                  </td>
                </tr>
              ) : devices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center">
                    <h4 className="text-sm font-semibold text-gray-800">
                      No devices
                    </h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                      {LIVE_BA_DEVICES_SCOPE_LABEL} Try another filter or
                      refresh.
                    </p>
                  </td>
                </tr>
              ) : (
                devices.map((row) => (
                  <tr
                    key={row.deviceId}
                    className="hover:bg-cyan-50/20 cursor-pointer"
                    onClick={() => openDetail(row.deviceId)}
                  >
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-gray-900 truncate max-w-[180px]">
                        {row.deviceName}
                      </div>
                      <div className="font-mono text-[11px] text-[#0D93AA]">
                        {row.deviceId}
                      </div>
                    </td>
                    <td className="py-3 px-3.5 text-gray-600 truncate max-w-[220px]">
                      {formatBaDeviceIdentifiers(row)}
                    </td>
                    <td className="py-3 px-3.5">{row.status}</td>
                    <td className="py-3 px-3.5 truncate max-w-[140px]">
                      {formatBaDeviceAssignment(row)}
                      {row.assignedStaffId &&
                        row.assignedStaffName?.trim() && (
                          <div className="font-mono text-[11px] text-gray-400">
                            {row.assignedStaffId}
                          </div>
                        )}
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[180px]">
                      {formatBaDevicePlacement(row)}
                    </td>
                    <td className="py-3 px-3.5 font-mono text-gray-600">
                      {row.updatedAt
                        ? formatWithdrawalDate(row.updatedAt)
                        : '—'}
                    </td>
                    <td
                      className="py-3 px-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2 whitespace-nowrap flex-wrap">
                        <button
                          type="button"
                          onClick={() => openDetail(row.deviceId)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] cursor-pointer"
                          aria-label={`View ${row.deviceId}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                        {canBusinessAdminAssignDevice(row) && (
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback(null);
                              setMutationTarget({
                                device: row,
                                mode: 'assign',
                              });
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] cursor-pointer"
                            aria-label={`Assign ${row.deviceId}`}
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            Assign
                          </button>
                        )}
                        {canBusinessAdminReassignOrUnmapDevice(row) && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setFeedback(null);
                                setMutationTarget({
                                  device: row,
                                  mode: 'reassign',
                                });
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] cursor-pointer"
                              aria-label={`Reassign ${row.deviceId}`}
                            >
                              <Repeat2 className="w-3.5 h-3.5" />
                              Reassign
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setFeedback(null);
                                setMutationTarget({
                                  device: row,
                                  mode: 'unmap',
                                });
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] cursor-pointer"
                              aria-label={`Unmap ${row.deviceId}`}
                            >
                              <Unlink className="w-3.5 h-3.5" />
                              Unmap
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {(devices.length > 0 || nextPageToken || pageIndex > 0) && (
          <div className="shrink-0 border-t border-gray-200 px-3 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
            <div className="flex items-center gap-3">
              <span>
                Showing{' '}
                <strong className="text-gray-800">{devices.length}</strong> on
                this page
                {nextPageToken ? ' (more available)' : ''}
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  resetCursors();
                }}
                aria-label="Rows per page"
                className="px-2 py-1 border border-gray-200 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pageIndex <= 0 || isLoading}
                onClick={() => {
                  const prev = pageIndex - 1;
                  void loadPage({
                    pageToken: pageTokenStack[prev] ?? null,
                    pageIndex: prev,
                  });
                }}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <span className="px-2 font-semibold text-gray-700">
                Page {pageIndex + 1}
              </span>
              <button
                type="button"
                disabled={!nextPageToken || isLoading}
                onClick={() => {
                  const next = pageIndex + 1;
                  setPageTokenStack((prev) => {
                    const stack = prev.slice(0, pageIndex + 1);
                    stack.push(nextPageToken);
                    return stack;
                  });
                  void loadPage({
                    pageToken: nextPageToken,
                    pageIndex: next,
                  });
                }}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
