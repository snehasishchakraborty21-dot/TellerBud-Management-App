import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  Loader2,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {
  BA_NOTIFICATION_MARK_READ_FAILED_MESSAGE,
  applyBusinessAdminNotificationReadState,
  formatBusinessAdminNotificationTime,
  mapBusinessAdminNotificationsError,
  mergeBusinessAdminNotificationsById,
} from '../auth/businessAdminNotifications';
import { useAuth } from '../context/AuthContext';
import { resolveBusinessAdminNotificationDestination } from '../services/businessAdminNotificationDestinations';
import {
  listBusinessAdminNotifications,
  markBusinessAdminNotificationRead,
} from '../services/businessAdminNotificationsService';
import {
  DEFAULT_BA_NOTIFICATIONS_PAGE_SIZE,
  type BusinessAdminNotificationListItem,
} from '../types/businessAdminNotifications';

/**
 * Live Firebase Business Admin notifications inbox.
 * Uses only listBusinessAdminNotifications / markBusinessAdminNotificationRead.
 */
export const BusinessAdminNotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessAdminId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const listRequestIdRef = useRef(0);
  const openInFlightRef = useRef<string | null>(null);

  const [items, setItems] = useState<BusinessAdminNotificationListItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingReadIds, setPendingReadIds] = useState<Set<string>>(
    () => new Set()
  );
  const [markReadError, setMarkReadError] = useState<{
    notificationId: string;
    message: string;
  } | null>(null);
  const [destinationError, setDestinationError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Notifications | TellerBud';
  }, []);

  const loadFirstPage = useCallback(
    async (opts?: { quiet?: boolean }) => {
      const requestId = ++listRequestIdRef.current;
      const keyAtStart = sessionKeyRef.current;
      if (!opts?.quiet) setIsLoading(true);
      else setIsRefreshing(true);
      setLoadError(null);
      setDestinationError(null);
      try {
        const page = await listBusinessAdminNotifications({
          pageSize: DEFAULT_BA_NOTIFICATIONS_PAGE_SIZE,
        });
        if (
          requestId !== listRequestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        setItems(page.notifications);
        setNextPageToken(page.nextPageToken);
      } catch (err) {
        if (
          requestId !== listRequestIdRef.current ||
          keyAtStart !== sessionKeyRef.current
        ) {
          return;
        }
        setItems([]);
        setNextPageToken(null);
        setLoadError(mapBusinessAdminNotificationsError(err).message);
      } finally {
        if (requestId === listRequestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    setItems([]);
    setNextPageToken(null);
    setMarkReadError(null);
    setDestinationError(null);
    void loadFirstPage();
  }, [sessionKey, loadFirstPage]);

  const loadMore = async () => {
    if (!nextPageToken || isLoadingMore) return;
    const requestId = ++listRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setIsLoadingMore(true);
    setLoadError(null);
    try {
      const page = await listBusinessAdminNotifications({
        pageSize: DEFAULT_BA_NOTIFICATIONS_PAGE_SIZE,
        pageToken: nextPageToken,
      });
      if (
        requestId !== listRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setItems((prev) =>
        mergeBusinessAdminNotificationsById(prev, page.notifications)
      );
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (
        requestId !== listRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setLoadError(mapBusinessAdminNotificationsError(err).message);
    } finally {
      if (requestId === listRequestIdRef.current) {
        setIsLoadingMore(false);
      }
    }
  };

  const markRead = async (
    notificationId: string
  ): Promise<{ ok: true; readAt: string } | { ok: false; message: string }> => {
    setPendingReadIds((prev) => new Set(prev).add(notificationId));
    setMarkReadError(null);
    try {
      const result = await markBusinessAdminNotificationRead({ notificationId });
      if (sessionKeyRef.current !== sessionKey) {
        return { ok: false, message: 'Session changed. Refresh and try again.' };
      }
      setItems((prev) =>
        prev.map((n) =>
          n.id === notificationId
            ? applyBusinessAdminNotificationReadState(n, result.readAt)
            : n
        )
      );
      return { ok: true, readAt: result.readAt };
    } catch (err) {
      const message =
        mapBusinessAdminNotificationsError(err).message ||
        BA_NOTIFICATION_MARK_READ_FAILED_MESSAGE;
      setMarkReadError({ notificationId, message });
      return { ok: false, message };
    } finally {
      setPendingReadIds((prev) => {
        const next = new Set(prev);
        next.delete(notificationId);
        return next;
      });
    }
  };

  const openNotification = async (item: BusinessAdminNotificationListItem) => {
    if (openInFlightRef.current === item.id) return;
    if (pendingReadIds.has(item.id)) return;
    openInFlightRef.current = item.id;
    setOpeningId(item.id);
    setDestinationError(null);

    try {
      if (!item.read) {
        const marked = await markRead(item.id);
        if (!marked.ok) {
          // Failure is not success; no destination navigation.
          return;
        }
      }

      if (sessionKeyRef.current !== sessionKey) return;

      const resolved = await resolveBusinessAdminNotificationDestination(
        item.destination
      );
      if (sessionKeyRef.current !== sessionKey) return;

      if (resolved.ok === false) {
        setDestinationError(resolved.message);
        return;
      }
      navigate(resolved.path);
    } finally {
      if (openInFlightRef.current === item.id) {
        openInFlightRef.current = null;
      }
      setOpeningId((cur) => (cur === item.id ? null : cur));
    }
  };

  const retryMarkRead = async (notificationId: string) => {
    const item = items.find((n) => n.id === notificationId);
    if (!item) return;
    const marked = await markRead(notificationId);
    if (!marked.ok) return;
    // Retry mark-read only — do not auto-navigate to destination.
  };

  return (
    <div className="h-full min-h-0 p-3 sm:p-4 lg:p-5">
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden flex flex-col min-h-[420px]">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-100">
          <div className="flex items-center gap-2 min-w-0">
            <Bell size={16} className="text-[#0D93AA] flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-[#102025]">Notifications</h1>
              <p className="text-[11px] text-gray-500 truncate">
                Business Admin inbox for Cash / Float, peer liquidity, and cash
                pickup updates.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadFirstPage({ quiet: true })}
            disabled={isLoading || isRefreshing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0D93AA] hover:bg-[#0D93AA]/5 rounded-lg disabled:opacity-50"
            aria-label="Refresh notifications"
          >
            <RefreshCw
              size={14}
              className={isRefreshing ? 'animate-spin' : undefined}
            />
            Refresh
          </button>
        </div>

        {destinationError && (
          <div
            className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            role="status"
          >
            <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
            <span>{destinationError}</span>
          </div>
        )}

        {markReadError && (
          <div
            className="mx-4 mt-3 flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
            role="alert"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
              <span className="min-w-0">
                {markReadError.message || BA_NOTIFICATION_MARK_READ_FAILED_MESSAGE}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void retryMarkRead(markReadError.notificationId)}
              className="inline-flex items-center gap-1 font-semibold text-rose-800 hover:text-rose-950 flex-shrink-0"
            >
              <RotateCcw size={12} />
              Retry
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-gray-500">
              <Loader2 size={16} className="animate-spin" />
              Loading notifications…
            </div>
          ) : loadError && items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 px-4 text-center">
              <AlertCircle size={20} className="text-rose-500" />
              <p className="text-xs text-gray-600 max-w-sm">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadFirstPage()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white hover:bg-[#0B7F93]"
              >
                <RotateCcw size={12} />
                Retry
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 px-4 text-center">
              <Bell size={20} className="text-gray-300" />
              <p className="text-sm font-semibold text-[#102025]">
                No notifications yet
              </p>
              <p className="text-xs text-gray-500 max-w-sm">
                When Cash / Float, peer liquidity, or assigned cash pickup events
                occur for your business, they appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {items.map((item) => {
                const busy =
                  pendingReadIds.has(item.id) || openingId === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => void openNotification(item)}
                      disabled={busy}
                      className={`w-full text-left px-4 py-3.5 transition-colors disabled:opacity-70 ${
                        item.read
                          ? 'bg-white hover:bg-gray-50/80'
                          : 'bg-sky-50/60 hover:bg-sky-50 border-l-2 border-l-[#0D93AA]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                item.read ? 'bg-gray-300' : 'bg-[#0D93AA]'
                              }`}
                              aria-hidden
                            />
                            <p
                              className={`text-sm truncate ${
                                item.read
                                  ? 'font-medium text-gray-700'
                                  : 'font-bold text-[#102025]'
                              }`}
                            >
                              {item.title}
                            </p>
                          </div>
                          <p className="mt-1 text-xs text-gray-600 line-clamp-2 pl-4">
                            {item.message}
                          </p>
                          <p className="mt-1.5 text-[11px] text-gray-400 pl-4">
                            {formatBusinessAdminNotificationTime(item.createdAt)}
                            {item.read ? ' · Read' : ' · Unread'}
                          </p>
                        </div>
                        {busy && (
                          <Loader2
                            size={14}
                            className="animate-spin text-[#0D93AA] flex-shrink-0 mt-1"
                          />
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {(nextPageToken || loadError) && items.length > 0 && (
          <div className="border-t border-gray-100 px-4 py-3 flex items-center justify-between gap-3">
            {loadError ? (
              <p className="text-xs text-rose-600 min-w-0">{loadError}</p>
            ) : (
              <span />
            )}
            {nextPageToken && (
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={isLoadingMore}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 text-[#102025] hover:bg-gray-50 disabled:opacity-50"
              >
                {isLoadingMore ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : null}
                Load More
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
