import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
} from 'lucide-react';
import {
  LIVE_OWNER_AGENTS_SCOPE_LABEL,
  formatOwnerAgentCurrentPlacement,
  mapBusinessOwnerAgentsError,
  ownerAgentAccountStatusLabel,
  ownerAgentAvailabilityPreferenceLabel,
  ownerAgentEffectiveAvailabilityLabel,
} from '../../auth/businessOwnerAgents';
import { listBusinessOwnerAgentsPage } from '../../services/businessOwnerAgentsService';
import type {
  BusinessOwnerAgentView,
  OwnerAgentAccountStatus,
} from '../../types/businessOwnerAgents';
import {
  DEFAULT_OWNER_AGENTS_PAGE_SIZE,
  OWNER_AGENT_STATUS_ACTIVE,
  OWNER_AGENT_STATUS_INACTIVE,
  OWNER_AGENT_STATUS_SUSPENDED,
} from '../../types/businessOwnerAgents';

type StatusFilter = OwnerAgentAccountStatus | 'ALL';

export const OwnerAgentsMonitor: React.FC = () => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [agents, setAgents] = useState<BusinessOwnerAgentView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_OWNER_AGENTS_PAGE_SIZE);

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
        const page = await listBusinessOwnerAgentsPage({
          status: statusFilter === 'ALL' ? null : statusFilter,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== listRequestIdRef.current) return;
        setAgents(page.agents);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) setPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return;
        setAgents([]);
        setNextPageToken(null);
        setLoadError(mapBusinessOwnerAgentsError(err).message);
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

  const handleRefresh = () => {
    setIsRefreshing(true);
    void loadPage({
      pageToken: pageTokenStack[pageIndex] ?? null,
      pageIndex,
    });
  };

  const handleStatusChange = (next: StatusFilter) => {
    setStatusFilter(next);
    setPageIndex(0);
    setPageTokenStack([null]);
    setNextPageToken(null);
  };

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">Agents</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_OWNER_AGENTS_SCOPE_LABEL}. Create, provision, and booth
              assign stay in Users &amp; Roles.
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

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="owner-agents-status">
            Account status filter
          </label>
          <select
            id="owner-agents-status"
            value={statusFilter}
            onChange={(e) =>
              handleStatusChange(e.target.value as StatusFilter)
            }
            aria-label="Agent account status filter"
            className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
          >
            <option value="ALL">All account statuses</option>
            <option value={OWNER_AGENT_STATUS_ACTIVE}>Active</option>
            <option value={OWNER_AGENT_STATUS_INACTIVE}>Inactive</option>
            <option value={OWNER_AGENT_STATUS_SUSPENDED}>Suspended</option>
          </select>
        </div>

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
              {isLoading ? (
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
                      {LIVE_OWNER_AGENTS_SCOPE_LABEL}. Try another account-status
                      filter or refresh. Provision Agents in Users &amp; Roles.
                    </p>
                  </td>
                </tr>
              ) : (
                agents.map((row) => (
                  <tr
                    key={row.publicAgentId}
                    className="hover:bg-cyan-50/20 cursor-pointer"
                    onClick={() =>
                      navigate(`/business-owner/agents/${row.publicAgentId}`)
                    }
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
                      {ownerAgentAccountStatusLabel(row.accountStatus)}
                    </td>
                    <td className="py-3 px-3.5">
                      {row.authProvisioned ? 'Provisioned' : 'Unprovisioned'}
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[180px]">
                      {formatOwnerAgentCurrentPlacement(row)}
                    </td>
                    <td className="py-3 px-3.5">
                      {ownerAgentAvailabilityPreferenceLabel(
                        row.availabilityPreference
                      )}
                    </td>
                    <td className="py-3 px-3.5">
                      {ownerAgentEffectiveAvailabilityLabel(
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
                        onClick={() =>
                          navigate(
                            `/business-owner/agents/${row.publicAgentId}`
                          )
                        }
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

        {(agents.length > 0 || nextPageToken || pageIndex > 0) && (
          <div className="shrink-0 border-t border-gray-200 px-3 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
            <div className="flex items-center gap-3">
              <span>
                Showing <strong className="text-gray-800">{agents.length}</strong>{' '}
                on this page
                {nextPageToken ? ' (more available)' : ''}
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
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
