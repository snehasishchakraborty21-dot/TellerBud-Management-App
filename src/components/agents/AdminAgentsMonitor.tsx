import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
} from 'lucide-react';
import {
  LIVE_ADMIN_AGENTS_BUSINESS_GATE_NOTE,
  LIVE_ADMIN_AGENTS_SCOPE_LABEL,
  adminAgentAccountStatusLabel,
  adminAgentAvailabilityPreferenceLabel,
  adminAgentEffectiveAvailabilityLabel,
  formatAdminAgentCurrentPlacement,
  mapAdminAgentsError,
} from '../../auth/adminAgents';
import { listAdminAgentsPage } from '../../services/adminAgentsService';
import { listAllAdminBusinesses } from '../../services/adminBusinessesService';
import type { AdminBusinessListItem } from '../../types/adminBusinesses';
import type {
  AdminAgentAccountStatus,
  AdminAgentView,
} from '../../types/adminAgents';
import {
  ADMIN_AGENT_STATUS_ACTIVE,
  ADMIN_AGENT_STATUS_INACTIVE,
  ADMIN_AGENT_STATUS_SUSPENDED,
  DEFAULT_ADMIN_AGENTS_PAGE_SIZE,
} from '../../types/adminAgents';

const SA_AGENTS_BUSINESS_STORAGE_KEY = 'sa_agents_selected_business_id';

type StatusFilter = AdminAgentAccountStatus | 'ALL';

/**
 * Live Firebase Super Admin Agent roster.
 * Requires an explicit selected businessId from listAdminBusinesses.
 * Never uses Owner Agent callables or demo Agent records.
 */
export const AdminAgentsMonitor: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [businesses, setBusinesses] = useState<AdminBusinessListItem[]>([]);
  const [businessesLoading, setBusinessesLoading] = useState(true);
  const [businessesError, setBusinessesError] = useState<string | null>(null);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(() => {
    const fromQuery = (searchParams.get('businessId') || '').trim();
    if (fromQuery) return fromQuery;
    try {
      return sessionStorage.getItem(SA_AGENTS_BUSINESS_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [agents, setAgents] = useState<AdminAgentView[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_AGENTS_PAGE_SIZE);

  const listRequestIdRef = useRef(0);
  const selectedBusinessIdRef = useRef(selectedBusinessId);
  selectedBusinessIdRef.current = selectedBusinessId;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setBusinessesLoading(true);
      setBusinessesError(null);
      try {
        const rows = await listAllAdminBusinesses();
        if (cancelled) return;
        setBusinesses(rows);
        if (
          selectedBusinessId &&
          !rows.some((b) => b.businessId === selectedBusinessId)
        ) {
          listRequestIdRef.current += 1;
          setSelectedBusinessId('');
          setAgents([]);
          try {
            sessionStorage.removeItem(SA_AGENTS_BUSINESS_STORAGE_KEY);
          } catch {
            /* ignore */
          }
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('businessId');
          setSearchParams(nextParams, { replace: true });
        }
      } catch (err) {
        if (cancelled) return;
        setBusinesses([]);
        setBusinessesError(
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: string }).message)
            : 'Unable to load Business directory.'
        );
      } finally {
        if (!cancelled) setBusinessesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
      businessId: string;
    }) => {
      if (!opts.businessId) {
        setAgents([]);
        setNextPageToken(null);
        setLoadError(null);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }
      const requestId = ++listRequestIdRef.current;
      const businessIdAtStart = opts.businessId;
      setIsLoading(true);
      setLoadError(null);
      try {
        const page = await listAdminAgentsPage({
          businessId: opts.businessId,
          status: statusFilter === 'ALL' ? null : statusFilter,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== listRequestIdRef.current) return;
        if (selectedBusinessIdRef.current !== businessIdAtStart) return;
        setAgents(page.agents);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) setPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return;
        if (selectedBusinessIdRef.current !== businessIdAtStart) return;
        setAgents([]);
        setNextPageToken(null);
        setLoadError(mapAdminAgentsError(err).message);
      } finally {
        if (
          requestId === listRequestIdRef.current &&
          selectedBusinessIdRef.current === businessIdAtStart
        ) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [statusFilter, pageSize]
  );

  useEffect(() => {
    if (!selectedBusinessId) {
      listRequestIdRef.current += 1;
      setAgents([]);
      setNextPageToken(null);
      setPageIndex(0);
      setPageTokenStack([null]);
      setLoadError(null);
      setIsLoading(false);
      return;
    }
    void loadPage({
      pageToken: null,
      pageIndex: 0,
      replaceStack: true,
      businessId: selectedBusinessId,
    });
  }, [selectedBusinessId, loadPage]);

  const handleBusinessChange = (nextId: string) => {
    listRequestIdRef.current += 1;
    setSelectedBusinessId(nextId);
    setAgents([]);
    setNextPageToken(null);
    setPageIndex(0);
    setPageTokenStack([null]);
    setLoadError(null);
    try {
      if (nextId) {
        sessionStorage.setItem(SA_AGENTS_BUSINESS_STORAGE_KEY, nextId);
      } else {
        sessionStorage.removeItem(SA_AGENTS_BUSINESS_STORAGE_KEY);
      }
    } catch {
      /* ignore */
    }
    const nextParams = new URLSearchParams(searchParams);
    if (nextId) nextParams.set('businessId', nextId);
    else nextParams.delete('businessId');
    setSearchParams(nextParams, { replace: true });
  };

  const handleStatusChange = (next: StatusFilter) => {
    listRequestIdRef.current += 1;
    setStatusFilter(next);
    setAgents([]);
    setPageIndex(0);
    setPageTokenStack([null]);
    setNextPageToken(null);
    setLoadError(null);
  };

  const handleRefresh = () => {
    if (!selectedBusinessId) return;
    setIsRefreshing(true);
    void loadPage({
      pageToken: pageTokenStack[pageIndex] ?? null,
      pageIndex,
      businessId: selectedBusinessId,
    });
  };

  const openDetail = (publicAgentId: string) => {
    if (!selectedBusinessId) return;
    navigate(
      `/super-admin/people/agents/${encodeURIComponent(publicAgentId)}?businessId=${encodeURIComponent(selectedBusinessId)}`
    );
  };

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">Agents</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_ADMIN_AGENTS_SCOPE_LABEL}. Read-only roster — balances,
              operational history, and activity feeds are not shown here.
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              {LIVE_ADMIN_AGENTS_BUSINESS_GATE_NOTE}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={
              !selectedBusinessId ||
              isRefreshing ||
              isLoading ||
              businessesLoading
            }
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
            />
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[220px] flex-1">
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="admin-agents-business"
            >
              Business
            </label>
            <select
              id="admin-agents-business"
              value={selectedBusinessId}
              onChange={(e) => handleBusinessChange(e.target.value)}
              disabled={businessesLoading}
              aria-label="Agents Business selector"
              className="w-full h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer disabled:opacity-60"
            >
              <option value="">
                {businessesLoading
                  ? 'Loading businesses…'
                  : 'Select a Business…'}
              </option>
              {businesses.map((b) => (
                <option key={b.businessId} value={b.businessId}>
                  {b.name} ({b.businessId})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="admin-agents-status"
            >
              Account status
            </label>
            <select
              id="admin-agents-status"
              value={statusFilter}
              onChange={(e) =>
                handleStatusChange(e.target.value as StatusFilter)
              }
              disabled={!selectedBusinessId}
              aria-label="Agent account status filter"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer disabled:opacity-60"
            >
              <option value="ALL">All account statuses</option>
              <option value={ADMIN_AGENT_STATUS_ACTIVE}>Active</option>
              <option value={ADMIN_AGENT_STATUS_INACTIVE}>Inactive</option>
              <option value={ADMIN_AGENT_STATUS_SUSPENDED}>Suspended</option>
            </select>
          </div>
        </div>

        {businessesError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{businessesError}</p>
          </div>
        )}

        {loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load Agents</p>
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

        {!selectedBusinessId && !businessesLoading && (
          <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
            <p>
              Select a Business to load its Agent roster. No demo Agents or
              balances are shown until a directory Business is chosen.
            </p>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#F9FAFB] shadow-[0_1px_0_0_#E5E7EB]">
              <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-2.5 px-3.5">Agent</th>
                <th className="py-2.5 px-3.5">Account</th>
                <th className="py-2.5 px-3.5">Auth</th>
                <th className="py-2.5 px-3.5">Current booth</th>
                <th className="py-2.5 px-3.5">Preference</th>
                <th className="py-2.5 px-3.5">Effective</th>
                <th className="py-2.5 px-3.5">Open shift</th>
                <th className="py-2.5 px-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {!selectedBusinessId ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-gray-500">
                    Select a Business to view Agents
                  </td>
                </tr>
              ) : isLoading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-gray-500">
                    Loading Agents…
                  </td>
                </tr>
              ) : agents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center">
                    <h4 className="text-sm font-semibold text-gray-800">
                      No Agents
                    </h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                      No Agent staff rows for this Business and filter. Try
                      another account-status filter or refresh.
                    </p>
                  </td>
                </tr>
              ) : (
                agents.map((row) => (
                  <tr
                    key={row.publicAgentId}
                    className="hover:bg-cyan-50/20 cursor-pointer"
                    onClick={() => openDetail(row.publicAgentId)}
                  >
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-gray-900">
                        {row.displayName}
                      </div>
                      <div className="font-mono text-[11px] text-[#0D93AA]">
                        {row.publicAgentId}
                      </div>
                    </td>
                    <td className="py-3 px-3.5">
                      {adminAgentAccountStatusLabel(row.accountStatus)}
                    </td>
                    <td className="py-3 px-3.5">
                      {row.authProvisioned ? 'Provisioned' : 'Unprovisioned'}
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[180px]">
                      {formatAdminAgentCurrentPlacement(row)}
                    </td>
                    <td className="py-3 px-3.5">
                      {adminAgentAvailabilityPreferenceLabel(
                        row.availabilityPreference
                      )}
                    </td>
                    <td className="py-3 px-3.5">
                      {adminAgentEffectiveAvailabilityLabel(
                        row.effectiveAvailable
                      )}
                    </td>
                    <td className="py-3 px-3.5">
                      {row.openShift
                        ? `Open · ${row.openShift.businessDate}`
                        : 'No open shift'}
                    </td>
                    <td
                      className="py-3 px-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openDetail(row.publicAgentId)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] cursor-pointer"
                        aria-label={`View ${row.publicAgentId}`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {selectedBusinessId &&
          (agents.length > 0 || nextPageToken || pageIndex > 0) && (
            <div className="shrink-0 border-t border-gray-200 px-3 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
              <div className="flex items-center gap-3">
                <span>
                  Showing{' '}
                  <strong className="text-gray-800">{agents.length}</strong> on
                  this page
                  {nextPageToken ? ' (more available)' : ''}
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    listRequestIdRef.current += 1;
                    setPageSize(Number(e.target.value));
                    setAgents([]);
                    setPageIndex(0);
                    setPageTokenStack([null]);
                    setNextPageToken(null);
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
                      businessId: selectedBusinessId,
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
                      businessId: selectedBusinessId,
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
