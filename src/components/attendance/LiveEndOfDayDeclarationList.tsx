import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, RotateCcw } from 'lucide-react';
import {
  LIVE_EOD_DECLARATION_LIST_NOTICE,
  declarationPresenceHasDocument,
  endOfDayDeclarationStatusLabel,
  formatEndOfDayDeclaredCount,
  mapEndOfDayDeclarationError,
  subscribeEndOfDayDeclarationsChanged,
} from '../../auth/endOfDayDeclaration';
import { formatOwnerWorkShiftClockTime } from '../../auth/businessOwnerAgentWorkShift';
import type { EndOfDayDeclarationPresence } from '../../types/endOfDayDeclarationPresence';
import type {
  EndOfDayDeclarationStatus,
  EndOfDayDeclarationView,
  ListEndOfDayDeclarationsInput,
  ListEndOfDayDeclarationsResponse,
} from '../../types/endOfDayDeclaration';
import {
  DEFAULT_END_OF_DAY_DECLARATION_PAGE_SIZE,
  END_OF_DAY_DECLARATION_STATUS_ACKNOWLEDGED,
  END_OF_DAY_DECLARATION_STATUS_EXCEPTION,
  END_OF_DAY_DECLARATION_STATUS_SUBMITTED,
} from '../../types/endOfDayDeclaration';
import { AGENT_PUBLIC_ID_PATTERN } from '../../types/businessOwnerAgentWorkShift';
import { isAfricaLusakaCivilDate } from '../../services/endOfDayDeclarationRequest';

export function LiveDeclarationStateCell({
  presence,
  onView,
}: {
  presence: EndOfDayDeclarationPresence | null | undefined;
  onView?: () => void;
}) {
  const label = presence?.declarationStateLabel;
  return (
    <div className="flex flex-col items-start gap-1">
      <span>{label || '—'}</span>
      {declarationPresenceHasDocument(presence) && onView && (
        <button
          type="button"
          className="text-[11px] font-semibold text-[#0D93AA] underline"
          onClick={(event) => {
            event.stopPropagation();
            onView();
          }}
        >
          View declaration
        </button>
      )}
    </div>
  );
}

export const LiveEndOfDayDeclarationList: React.FC<{
  businessDate: string;
  loadPage: (
    input: ListEndOfDayDeclarationsInput
  ) => Promise<ListEndOfDayDeclarationsResponse>;
  onView: (declaration: EndOfDayDeclarationView) => void;
}> = ({ businessDate, loadPage, onView }) => {
  const [filters, setFilters] = useState({
    businessDate,
    publicAgentId: '',
    status: 'ALL' as EndOfDayDeclarationStatus | 'ALL',
  });
  const [declarations, setDeclarations] = useState<EndOfDayDeclarationView[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([null]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_END_OF_DAY_DECLARATION_PAGE_SIZE);
  const requestIdRef = useRef(0);
  const pageIndexRef = useRef(0);
  const pageTokenStackRef = useRef<Array<string | null>>([null]);

  useEffect(() => {
    setFilters((prev) =>
      prev.businessDate === businessDate ? prev : { ...prev, businessDate }
    );
  }, [businessDate]);

  const fetchPage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
    }) => {
      const requestId = ++requestIdRef.current;
      setIsLoading(true);
      setLoadError(null);
      const date = filters.businessDate.trim();
      const agent = filters.publicAgentId.trim();
      if (!isAfricaLusakaCivilDate(date)) {
        if (requestId !== requestIdRef.current) return;
        setDeclarations([]);
        setNextPageToken(null);
        setLoadError('businessDate must be a valid Africa/Lusaka YYYY-MM-DD date.');
        setIsLoading(false);
        return;
      }
      if (agent && !AGENT_PUBLIC_ID_PATTERN.test(agent)) {
        if (requestId !== requestIdRef.current) return;
        setDeclarations([]);
        setNextPageToken(null);
        setLoadError('publicAgentId must be a TB-AGT-###### id.');
        setIsLoading(false);
        return;
      }
      try {
        const page = await loadPage({
          businessDate: date,
          publicAgentId: agent || null,
          status: filters.status === 'ALL' ? null : filters.status,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== requestIdRef.current) return;
        setDeclarations(page.declarations);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        pageIndexRef.current = opts.pageIndex;
        if (opts.replaceStack) {
          const stack = [opts.pageToken];
          setPageTokenStack(stack);
          pageTokenStackRef.current = stack;
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setDeclarations([]);
        setNextPageToken(null);
        setLoadError(mapEndOfDayDeclarationError(err).message);
      } finally {
        if (requestId === requestIdRef.current) setIsLoading(false);
      }
    },
    [filters, loadPage, pageSize]
  );

  useEffect(() => {
    void fetchPage({ pageToken: null, pageIndex: 0, replaceStack: true });
  }, [fetchPage]);

  useEffect(() => {
    return subscribeEndOfDayDeclarationsChanged(() => {
      void fetchPage({
        pageToken: pageTokenStackRef.current[pageIndexRef.current] ?? null,
        pageIndex: pageIndexRef.current,
      });
    });
  }, [fetchPage]);

  const retry = () => {
    void fetchPage({
      pageToken: pageTokenStack[pageIndex] ?? null,
      pageIndex,
    });
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col border-t border-gray-200">
      <div className="shrink-0 px-3 sm:px-4 pt-3 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-[#102025]">Cash declarations</h2>
          <p className="text-xs text-gray-600 mt-1">{LIVE_EOD_DECLARATION_LIST_NOTICE}</p>
        </div>
        {loadError && (
          <div
            role="alert"
            className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load cash declarations</p>
              <p className="mt-0.5">{loadError}</p>
            </div>
            <button type="button" onClick={retry} className="text-xs font-semibold underline">
              Retry
            </button>
          </div>
        )}
        <div className="bg-white px-3 sm:px-4 py-2.5 rounded-xl border border-gray-200">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 min-w-0">
              <input
                type="date"
                value={filters.businessDate}
                aria-label="Declaration business date"
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, businessDate: event.target.value }))
                }
                className="w-full h-[36px] px-3 text-xs bg-gray-50/70 border border-gray-200 rounded-lg"
              />
              <input
                type="text"
                value={filters.publicAgentId}
                aria-label="Declaration agent filter"
                placeholder="Agent ID (TB-AGT-######)"
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, publicAgentId: event.target.value }))
                }
                className="w-full h-[36px] px-3 text-xs bg-gray-50/70 border border-gray-200 rounded-lg font-mono"
              />
              <select
                value={filters.status}
                aria-label="Declaration review status"
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    status: event.target.value as EndOfDayDeclarationStatus | 'ALL',
                  }))
                }
                className="w-full h-[36px] px-3 text-xs bg-gray-50/70 border border-gray-200 rounded-lg"
              >
                <option value="ALL">All declarations</option>
                <option value={END_OF_DAY_DECLARATION_STATUS_SUBMITTED}>Submitted</option>
                <option value={END_OF_DAY_DECLARATION_STATUS_ACKNOWLEDGED}>
                  Acknowledged
                </option>
                <option value={END_OF_DAY_DECLARATION_STATUS_EXCEPTION}>Exception</option>
              </select>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label="Clear declaration filters"
                onClick={() =>
                  setFilters({
                    businessDate,
                    publicAgentId: '',
                    status: 'ALL',
                  })
                }
                className="inline-flex items-center gap-1.5 h-[36px] px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white"
              >
                <RotateCcw size={13} />
                Clear
              </button>
              <button
                type="button"
                aria-label="Refresh cash declarations"
                onClick={retry}
                className="inline-flex items-center gap-1.5 h-[36px] px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white"
              >
                <RefreshCw size={13} />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 bg-[#F9FAFB] text-[11px] font-bold text-gray-500 uppercase tracking-wider">
            <tr className="border-b border-gray-200 h-[44px]">
              <th className="py-2 px-3.5">Agent</th>
              <th className="py-2 px-3.5">Agent ID</th>
              <th className="py-2 px-3.5">Shift</th>
              <th className="py-2 px-3.5">Declaration</th>
              <th className="py-2 px-3.5">Submitted</th>
              <th className="py-2 px-3.5">Declared count</th>
              <th className="py-2 px-3.5">Revision</th>
              <th className="py-2 px-3.5">Review status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-gray-500">
                  Loading cash declarations...
                </td>
              </tr>
            ) : loadError ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-xs text-gray-500">
                  Cash declarations were not loaded.
                </td>
              </tr>
            ) : declarations.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center">
                  <h3 className="text-sm font-semibold text-gray-800">No cash declarations</h3>
                </td>
              </tr>
            ) : (
              declarations.map((declaration) => (
                <tr
                  key={declaration.declarationId}
                  className="hover:bg-cyan-50/20 cursor-pointer"
                  onClick={() => onView(declaration)}
                >
                  <td className="py-3 px-3.5 font-semibold text-gray-900">
                    {declaration.agentDisplayName?.trim() || declaration.publicAgentId}
                  </td>
                  <td className="py-3 px-3.5 font-mono text-gray-600">
                    {declaration.publicAgentId}
                  </td>
                  <td className="py-3 px-3.5 font-mono text-gray-600">{declaration.shiftId}</td>
                  <td className="py-3 px-3.5 font-mono text-gray-600">
                    {declaration.declarationId}
                  </td>
                  <td className="py-3 px-3.5 font-mono">
                    {formatOwnerWorkShiftClockTime(declaration.submittedAt)}
                  </td>
                  <td className="py-3 px-3.5 font-mono">
                    {formatEndOfDayDeclaredCount(declaration.declaredCash)}
                  </td>
                  <td className="py-3 px-3.5 font-mono">{declaration.revision}</td>
                  <td className="py-3 px-3.5">
                    {endOfDayDeclarationStatusLabel(declaration.status)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {(declarations.length > 0 || nextPageToken || pageIndex > 0) && (
        <div className="shrink-0 border-t border-gray-200 bg-white px-3 sm:px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-gray-500">
          <span>
            Showing <strong className="text-gray-800">{declarations.length}</strong> on this page
            {nextPageToken ? ' (more available)' : ''}
          </span>
          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1.5">
              <span className="text-gray-400">Rows:</span>
              <select
                aria-label="Declaration rows per page"
                value={pageSize}
                onChange={(event) => setPageSize(Number(event.target.value))}
                className="px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </label>
            <button
              type="button"
              aria-label="Previous declarations"
              disabled={pageIndex <= 0 || isLoading}
              onClick={() => {
                if (pageIndex <= 0) return;
                const prevIndex = pageIndex - 1;
                void fetchPage({
                  pageToken: pageTokenStack[prevIndex] ?? null,
                  pageIndex: prevIndex,
                });
              }}
              className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg disabled:opacity-40 inline-flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <span className="px-2 font-semibold text-gray-700">Page {pageIndex + 1}</span>
            <button
              type="button"
              aria-label="Next declarations"
              disabled={!nextPageToken || isLoading}
              onClick={() => {
                if (!nextPageToken) return;
                const nextIndex = pageIndex + 1;
                setPageTokenStack((prev) => {
                  const next = prev.slice(0, pageIndex + 1);
                  next.push(nextPageToken);
                  pageTokenStackRef.current = next;
                  return next;
                });
                void fetchPage({ pageToken: nextPageToken, pageIndex: nextIndex });
              }}
              className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg disabled:opacity-40 inline-flex items-center gap-1"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
