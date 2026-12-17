import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Info,
  RefreshCw,
} from 'lucide-react';
import {
  LIVE_OWNER_CASH_PICKUP_CHAT_METADATA_NOTE,
  LIVE_OWNER_CASH_PICKUP_CHAT_SCAN_CAPPED_NOTE,
  LIVE_OWNER_CASH_PICKUP_CHAT_SCOPE_LABEL,
  LIVE_OWNER_CASH_PICKUP_CHAT_SORT_NOTE,
  formatOwnerCashPickupConversationAgent,
  formatOwnerCashPickupConversationInstant,
  formatOwnerCashPickupConversationPlacement,
  mapBusinessOwnerCashPickupChatError,
  ownerCashPickupConversationStatusLabel,
} from '../../auth/businessOwnerCashPickupChat';
import { listBusinessOwnerCashPickupConversationsPage } from '../../services/businessOwnerCashPickupChatService';
import type { BusinessOwnerCashPickupConversationView } from '../../types/businessOwnerCashPickupChat';
import { DEFAULT_OWNER_CASH_PICKUP_CHAT_PAGE_SIZE } from '../../types/businessOwnerCashPickupChat';

/**
 * Live Firebase Owner Cash Pickup conversation directory.
 */
export const OwnerCashPickupConversationsMonitor: React.FC = () => {
  const [conversations, setConversations] = useState<
    BusinessOwnerCashPickupConversationView[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [parentScanCapped, setParentScanCapped] = useState(false);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_OWNER_CASH_PICKUP_CHAT_PAGE_SIZE);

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
        const page = await listBusinessOwnerCashPickupConversationsPage({
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== listRequestIdRef.current) return;
        setConversations(page.conversations);
        setNextPageToken(page.nextPageToken);
        setParentScanCapped(page.parentScanCapped);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) setPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return;
        setConversations([]);
        setNextPageToken(null);
        setParentScanCapped(false);
        setLoadError(mapBusinessOwnerCashPickupChatError(err).message);
      } finally {
        if (requestId === listRequestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [pageSize]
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

  const showPaginationFooter =
    conversations.length > 0 ||
    !!nextPageToken ||
    pageIndex > 0 ||
    parentScanCapped;

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              Cash Pickup Conversations
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_OWNER_CASH_PICKUP_CHAT_SCOPE_LABEL}.{' '}
              {LIVE_OWNER_CASH_PICKUP_CHAT_METADATA_NOTE}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              {LIVE_OWNER_CASH_PICKUP_CHAT_SORT_NOTE}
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

        {loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load conversations</p>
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

        {parentScanCapped && !loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{LIVE_OWNER_CASH_PICKUP_CHAT_SCAN_CAPPED_NOTE}</p>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#F9FAFB] shadow-[0_1px_0_0_#E5E7EB]">
              <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-2.5 px-3.5">Request</th>
                <th className="py-2.5 px-3.5">Parent status</th>
                <th className="py-2.5 px-3.5">Agent</th>
                <th className="py-2.5 px-3.5">Store / booth snapshot</th>
                <th className="py-2.5 px-3.5">Assigned</th>
                <th className="py-2.5 px-3.5">First message</th>
                <th className="py-2.5 px-3.5">Last message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-gray-500">
                    Loading Cash Pickup Conversations…
                  </td>
                </tr>
              ) : conversations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center">
                    <h4 className="text-sm font-semibold text-gray-800">
                      {nextPageToken || parentScanCapped
                        ? 'No qualifying conversations on this page'
                        : 'No Cash Pickup Conversations'}
                    </h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-md mx-auto">
                      {nextPageToken || parentScanCapped
                        ? 'This scanned batch had no saved chats with qualifying metadata. Continue with Next when available — this is not a claim that no conversations exist.'
                        : `${LIVE_OWNER_CASH_PICKUP_CHAT_SCOPE_LABEL}. Only requests with at least one saved chat message appear here.`}
                    </p>
                  </td>
                </tr>
              ) : (
                conversations.map((row) => (
                  <tr key={row.conversationId} className="hover:bg-gray-50/60">
                    <td className="py-3 px-3.5">
                      <Link
                        to={`/business-owner/communication/chat-report/${encodeURIComponent(row.requestId)}`}
                        className="font-mono text-[11px] text-[#0D93AA] underline"
                        aria-label={`View messages for ${row.requestId}`}
                      >
                        {row.requestId}
                      </Link>
                    </td>
                    <td className="py-3 px-3.5">
                      {ownerCashPickupConversationStatusLabel(row.status)}
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-gray-900">
                        {formatOwnerCashPickupConversationAgent(row.assigned)}
                      </div>
                      <div className="font-mono text-[11px] text-gray-500">
                        {row.assigned.publicAgentId}
                      </div>
                    </td>
                    <td className="py-3 px-3.5 truncate max-w-[200px]">
                      {formatOwnerCashPickupConversationPlacement(row.assigned)}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {formatOwnerCashPickupConversationInstant(
                        row.assigned.assignedAt
                      )}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {formatOwnerCashPickupConversationInstant(
                        row.firstMessageAt
                      )}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {formatOwnerCashPickupConversationInstant(
                        row.lastMessageAt
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {showPaginationFooter && (
          <div className="shrink-0 border-t border-gray-200 px-3 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
            <div className="flex items-center gap-3">
              <span>
                Showing{' '}
                <strong className="text-gray-800">
                  {conversations.length}
                </strong>{' '}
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
                  setParentScanCapped(false);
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
