import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Bell, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import {
  formatSuperAdminNotificationTime,
  mapSuperAdminNotificationsError,
  superAdminOnboardingActionPath,
} from '../../auth/superAdminNotifications';
import { useAuth } from '../../context/AuthContext';
import {
  listSuperAdminNotifications,
  markSuperAdminNotificationRead,
} from '../../services/superAdminNotificationsService';
import {
  DEFAULT_SA_NOTIFICATIONS_PAGE_SIZE,
  SA_NOTIFICATIONS_CHANGED_EVENT,
  type SuperAdminNotification,
} from '../../types/superAdminNotifications';

function notifyNotificationsChanged(): void {
  window.dispatchEvent(new Event(SA_NOTIFICATIONS_CHANGED_EVENT));
}

export const LiveSuperAdminNotificationsPanel: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [items, setItems] = useState<SuperAdminNotification[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingReadId, setPendingReadId] = useState<string | null>(null);
  const [markReadError, setMarkReadError] = useState<string | null>(null);

  const loadFirstPage = useCallback(async (opts?: { quiet?: boolean }) => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    if (!opts?.quiet) setIsLoading(true);
    else setIsRefreshing(true);
    setLoadError(null);
    try {
      const page = await listSuperAdminNotifications({
        pageSize: DEFAULT_SA_NOTIFICATIONS_PAGE_SIZE,
      });
      if (requestId !== requestIdRef.current || keyAtStart !== sessionKeyRef.current) return;
      setItems(page.notifications);
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (requestId !== requestIdRef.current || keyAtStart !== sessionKeyRef.current) return;
      setItems([]);
      setNextPageToken(null);
      setLoadError(mapSuperAdminNotificationsError(err).message);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    setItems([]);
    setNextPageToken(null);
    setMarkReadError(null);
    void loadFirstPage();
  }, [sessionKey, loadFirstPage]);

  const loadMore = async () => {
    if (!nextPageToken || isLoadingMore) return;
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const token = nextPageToken;
    setIsLoadingMore(true);
    setLoadError(null);
    try {
      const page = await listSuperAdminNotifications({
        pageSize: DEFAULT_SA_NOTIFICATIONS_PAGE_SIZE,
        pageToken: token,
      });
      if (requestId !== requestIdRef.current || keyAtStart !== sessionKeyRef.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const merged = [...prev];
        for (const row of page.notifications) {
          if (seen.has(row.id)) continue;
          seen.add(row.id);
          merged.push(row);
        }
        return merged;
      });
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (requestId !== requestIdRef.current || keyAtStart !== sessionKeyRef.current) return;
      setLoadError(mapSuperAdminNotificationsError(err).message);
    } finally {
      if (requestId === requestIdRef.current) setIsLoadingMore(false);
    }
  };

  const markRead = async (item: SuperAdminNotification) => {
    if (pendingReadId) return;
    setPendingReadId(item.id);
    setMarkReadError(null);
    try {
      const result = await markSuperAdminNotificationRead({ notificationId: item.id });
      if (sessionKeyRef.current !== sessionKey || result.id !== item.id) return;
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, read: true, readAt: result.readAt } : row
        )
      );
      notifyNotificationsChanged();
    } catch (err) {
      if (sessionKeyRef.current !== sessionKey) return;
      setMarkReadError(mapSuperAdminNotificationsError(err).message);
    } finally {
      setPendingReadId((current) => (current === item.id ? null : current));
    }
  };

  return (
    <div className="h-full min-h-0 p-3 sm:p-4 lg:p-5">
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden flex flex-col min-h-[420px]">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-100">
          <div className="flex items-center gap-2 min-w-0">
            <Bell size={16} className="text-[#0D93AA] flex-shrink-0" />
            <h1 className="text-sm font-bold text-[#102025]">Notifications</h1>
          </div>
          <button
            type="button"
            onClick={() => void loadFirstPage({ quiet: true })}
            disabled={isLoading || isRefreshing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0D93AA] hover:bg-[#0D93AA]/5 rounded-lg disabled:opacity-50"
            aria-label="Refresh notifications"
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : undefined} />
            Refresh
          </button>
        </div>

        {markReadError && (
          <div
            className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
            role="alert"
          >
            <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
            <span>{markReadError}</span>
          </div>
        )}

        <div className="flex-1 min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-gray-500">
              <Loader2 size={16} className="animate-spin" />
              Loading notifications
            </div>
          ) : loadError && items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 px-4 text-center" role="alert">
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
              <p className="text-sm font-semibold text-[#102025]">No notifications</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {items.map((item) => {
                const onboardingPath = superAdminOnboardingActionPath(item);
                return (
                  <li key={item.id} className="px-4 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          className="text-sm font-bold text-[#102025] hover:text-[#0D93AA] text-left"
                          onClick={() =>
                            navigate(
                              `/super-admin/configuration/notifications/${encodeURIComponent(item.id)}`
                            )
                          }
                        >
                          {item.title}
                        </button>
                        <p className="mt-1 text-xs text-gray-600">{item.message}</p>
                        <p className="mt-1.5 text-[11px] text-gray-500">
                          <span>{item.businessName ?? 'Business name unavailable'}</span>
                          {' · '}
                          <span>{item.applicationId}</span>
                          {' · '}
                          <time dateTime={item.createdAt}>
                            {formatSuperAdminNotificationTime(item.createdAt)}
                          </time>
                        </p>
                        <p className="mt-1 text-[11px] text-gray-500">
                          {item.read ? 'Read' : 'Unread'}
                          {item.readAt ? (
                            <>
                              {' · '}
                              <time dateTime={item.readAt}>
                                {formatSuperAdminNotificationTime(item.readAt)}
                              </time>
                            </>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void markRead(item)}
                        disabled={pendingReadId === item.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 text-[#102025] hover:bg-gray-50 disabled:opacity-50"
                      >
                        {pendingReadId === item.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : null}
                        Mark read
                      </button>
                      {onboardingPath ? (
                        <button
                          type="button"
                          onClick={() => navigate(onboardingPath)}
                          className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold rounded-lg text-[#0D93AA] hover:bg-[#0D93AA]/5"
                        >
                          Open onboarding
                        </button>
                      ) : (
                        <span className="text-xs text-gray-500">Onboarding link unavailable</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {(nextPageToken || (loadError && items.length > 0)) && (
          <div className="border-t border-gray-100 px-4 py-3 flex items-center justify-between gap-3">
            {loadError && items.length > 0 ? (
              <p className="text-xs text-rose-600 min-w-0" role="alert">
                {loadError}
              </p>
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
                {isLoadingMore ? <Loader2 size={12} className="animate-spin" /> : null}
                Load more
              </button>
            )}
            {loadError && items.length > 0 && !nextPageToken ? (
              <button
                type="button"
                onClick={() => void loadFirstPage()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white"
              >
                Retry
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};
