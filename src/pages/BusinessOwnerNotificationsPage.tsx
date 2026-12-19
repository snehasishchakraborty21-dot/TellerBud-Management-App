import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Search,
  AlertCircle,
  Clock,
  RotateCcw,
  ExternalLink,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Banknote,
  UserCheck,
  ArrowLeftRight,
  Users,
  FileCheck2,
  Wallet,
  Percent,
  ShieldCheck,
  CheckCheck,
  Activity,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import {
  BONotification,
  NotificationCategory,
  NotificationPriority,
  NotificationTabCounts,
} from '../types/notifications';
import { boNotificationService } from '../services/notificationService';
import { NotificationDetailsModal } from '../components/notifications/NotificationDetailsModal';
import { useAuth } from '../context/AuthContext';
import { isLiveFirebaseBusinessAdminSession } from '../auth/liveOwnerSession';
import {
  applyBusinessOwnerNotificationReadState,
  mapBusinessOwnerNotificationToUi,
  mapBusinessOwnerNotificationsError,
  mergeBusinessOwnerNotificationsById,
} from '../auth/businessOwnerNotifications';
import {
  getBusinessOwnerNotificationCounts,
  listBusinessOwnerNotificationsPage,
  markAllBusinessOwnerNotificationsRead,
  setBusinessOwnerNotificationRead,
} from '../services/businessOwnerNotificationsService';
import {
  DEFAULT_BUSINESS_OWNER_NOTIFICATIONS_PAGE_SIZE,
  type ListBusinessOwnerNotificationsFilter,
} from '../types/businessOwnerNotifications';
import { BusinessAdminNotificationsPage } from './BusinessAdminNotificationsPage';

const ITEMS_PER_PAGE = 10;

type OwnerNotificationTab =
  | 'All'
  | 'Unread'
  | 'Action Required'
  | 'Read';

/** Server filter for each live tab. All omits every flag. */
function liveListFilterForTab(
  tab: OwnerNotificationTab
): ListBusinessOwnerNotificationsFilter {
  switch (tab) {
    case 'Unread':
      return { unreadOnly: true };
    case 'Read':
      return { readOnly: true };
    case 'Action Required':
      return { actionRequiredOnly: true };
    case 'All':
    default:
      return {};
  }
}

export const BusinessOwnerNotificationsPage: React.FC = () => {
  const { currentUser } = useAuth();
  if (isLiveFirebaseBusinessAdminSession(currentUser)) {
    return <BusinessAdminNotificationsPage />;
  }
  return <BusinessOwnerNotificationsPageBody />;
};

const BusinessOwnerNotificationsPageBody: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const liveOwnerNotifications =
    currentUser?.role === 'business_owner' &&
    currentUser.authSource === 'firebase';
  const ownerSessionKey = liveOwnerNotifications
    ? `${currentUser?.uid || ''}|${currentUser?.businessOwnerId || ''}|${currentUser?.businessId || ''}`
    : '';
  const ownerSessionKeyRef = useRef(ownerSessionKey);
  ownerSessionKeyRef.current = ownerSessionKey;
  /** Monotonic id so late count responses cannot overwrite newer totals. */
  const countsRequestIdRef = useRef(0);
  /** Monotonic id so late list responses cannot overwrite a newer filter/session. */
  const listRequestIdRef = useRef(0);
  const prevLiveListTabRef = useRef<OwnerNotificationTab | null>(null);

  // State
  const [notifications, setNotifications] = useState<BONotification[]>([]);
  const [counts, setCounts] = useState<NotificationTabCounts>({
    all: 0,
    unread: 0,
    actionRequired: 0,
    read: 0,
  });
  /** Live server totals; null when unavailable / cleared. */
  const [serverUnreadCount, setServerUnreadCount] = useState<number | null>(
    null
  );
  const [serverActionRequiredCount, setServerActionRequiredCount] = useState<
    number | null
  >(null);
  const [isLoadingServerCounts, setIsLoadingServerCounts] = useState(false);
  const [serverCountsError, setServerCountsError] = useState<string | null>(
    null
  );
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [notificationsLoadError, setNotificationsLoadError] = useState<
    string | null
  >(null);

  const [pendingReadIds, setPendingReadIds] = useState<Set<string>>(
    () => new Set()
  );
  const [readUpdateError, setReadUpdateError] = useState<{
    notificationId: string;
    read: boolean;
    message: string;
  } | null>(null);

  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
  const [markAllContinuationToken, setMarkAllContinuationToken] = useState<
    string | null
  >(null);
  const [markAllError, setMarkAllError] = useState<string | null>(null);
  const [refreshFailedAfterMarkAll, setRefreshFailedAfterMarkAll] =
    useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Active Tab: 'All' | 'Unread' | 'Action Required' | 'Read'
  const [activeTab, setActiveTab] = useState<OwnerNotificationTab>('All');
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedReadStatus, setSelectedReadStatus] = useState<
    'All' | 'Read' | 'Unread'
  >('All');
  const [selectedPriority, setSelectedPriority] = useState<
    'All' | NotificationPriority
  >('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Pagination (client window over loaded rows)
  const [currentPage, setCurrentPage] = useState(1);

  // Modal
  const [selectedNotification, setSelectedNotification] =
    useState<BONotification | null>(null);

  const isSessionCurrent = useCallback(
    (sessionAtStart: string) =>
      ownerSessionKeyRef.current === sessionAtStart &&
      Boolean(sessionAtStart),
    []
  );

  const computeLoadedCounts = useCallback(
    (list: BONotification[]): NotificationTabCounts => {
      const unread = list.filter((n) => !n.read).length;
      const read = list.filter((n) => n.read).length;
      const actionRequired = list.filter((n) => n.actionRequired).length;
      return {
        all: list.length,
        unread,
        actionRequired,
        read,
      };
    },
    []
  );

  const applyReadToLoadedState = useCallback(
    (id: string, read: boolean) => {
      setNotifications((prev) => {
        const tab = activeTabRef.current;
        // Drop immediately when the row no longer belongs on Read / Unread.
        // Action Required keeps the row; read status alone does not remove it.
        const shouldRemove =
          liveOwnerNotifications &&
          ((tab === 'Unread' && read) || (tab === 'Read' && !read));
        const next = shouldRemove
          ? prev.filter((item) => item.id !== id)
          : applyBusinessOwnerNotificationReadState(prev, id, read);
        setCounts(computeLoadedCounts(next));
        return next;
      });
      setSelectedNotification((prev) =>
        prev && prev.id === id ? { ...prev, read } : prev
      );
    },
    [computeLoadedCounts, liveOwnerNotifications]
  );

  const clearLiveWriteState = useCallback(() => {
    setPendingReadIds(new Set());
    setReadUpdateError(null);
    setIsMarkingAllRead(false);
    setMarkAllContinuationToken(null);
    setMarkAllError(null);
    setRefreshFailedAfterMarkAll(false);
  }, []);

  const clearServerCounts = useCallback(() => {
    countsRequestIdRef.current += 1;
    setServerUnreadCount(null);
    setServerActionRequiredCount(null);
    setServerCountsError(null);
    setIsLoadingServerCounts(false);
  }, []);

  /**
   * Independent of the paginated list and active tab. Never triggers writes.
   * Ignores stale session / older request responses.
   */
  const loadServerCounts = useCallback(async () => {
    if (!liveOwnerNotifications) return false;
    const sessionAtStart = ownerSessionKeyRef.current;
    const requestId = ++countsRequestIdRef.current;
    setIsLoadingServerCounts(true);
    setServerCountsError(null);
    try {
      const receipt = await getBusinessOwnerNotificationCounts();
      if (
        !isSessionCurrent(sessionAtStart) ||
        requestId !== countsRequestIdRef.current
      ) {
        return false;
      }
      setServerUnreadCount(receipt.unreadCount);
      setServerActionRequiredCount(receipt.actionRequiredCount);
      setServerCountsError(null);
      return true;
    } catch (err) {
      if (
        !isSessionCurrent(sessionAtStart) ||
        requestId !== countsRequestIdRef.current
      ) {
        return false;
      }
      setServerUnreadCount(null);
      setServerActionRequiredCount(null);
      setServerCountsError(mapBusinessOwnerNotificationsError(err).message);
      return false;
    } finally {
      if (
        isSessionCurrent(sessionAtStart) &&
        requestId === countsRequestIdRef.current
      ) {
        setIsLoadingServerCounts(false);
      }
    }
  }, [liveOwnerNotifications, isSessionCurrent]);

  const reloadMockData = useCallback(() => {
    const list = boNotificationService.getBONotifications();
    setNotifications(list);
    setCounts(boNotificationService.getCounts());
    setNextPageToken(null);
    setNotificationsLoadError(null);
    setServerUnreadCount(null);
    setServerActionRequiredCount(null);
    setServerCountsError(null);
  }, []);

  const loadLiveFirstPage = useCallback(
    async (opts?: {
      tab?: OwnerNotificationTab;
      filter?: ListBusinessOwnerNotificationsFilter;
    }) => {
      const sessionAtStart = ownerSessionKeyRef.current;
      const tab = opts?.tab ?? activeTabRef.current;
      const filter = opts?.filter ?? liveListFilterForTab(tab);
      const requestId = ++listRequestIdRef.current;
      setIsLoadingNotifications(true);
      setNotificationsLoadError(null);
      setNextPageToken(null);
      try {
        const page = await listBusinessOwnerNotificationsPage({
          pageSize: DEFAULT_BUSINESS_OWNER_NOTIFICATIONS_PAGE_SIZE,
          pageToken: null,
          ...filter,
        });
        if (
          !isSessionCurrent(sessionAtStart) ||
          requestId !== listRequestIdRef.current
        ) {
          return false;
        }
        const mapped = page.notifications.map(
          mapBusinessOwnerNotificationToUi
        );
        setNotifications(mapped);
        setCounts(computeLoadedCounts(mapped));
        setNextPageToken(page.nextPageToken);
        setCurrentPage(1);
        setRefreshFailedAfterMarkAll(false);
        return true;
      } catch (err) {
        if (
          !isSessionCurrent(sessionAtStart) ||
          requestId !== listRequestIdRef.current
        ) {
          return false;
        }
        setNotifications([]);
        setCounts({ all: 0, unread: 0, actionRequired: 0, read: 0 });
        setNextPageToken(null);
        setNotificationsLoadError(
          mapBusinessOwnerNotificationsError(err).message
        );
        return false;
      } finally {
        if (
          isSessionCurrent(sessionAtStart) &&
          requestId === listRequestIdRef.current
        ) {
          setIsLoadingNotifications(false);
        }
      }
    },
    [computeLoadedCounts, isSessionCurrent]
  );

  const loadLiveMore = useCallback(async () => {
    if (!nextPageToken || isLoadingMore || isLoadingNotifications) return;
    const sessionAtStart = ownerSessionKeyRef.current;
    const filter = liveListFilterForTab(activeTabRef.current);
    const requestId = ++listRequestIdRef.current;
    setIsLoadingMore(true);
    setNotificationsLoadError(null);
    try {
      const page = await listBusinessOwnerNotificationsPage({
        pageSize: DEFAULT_BUSINESS_OWNER_NOTIFICATIONS_PAGE_SIZE,
        pageToken: nextPageToken,
        ...filter,
      });
      if (
        !isSessionCurrent(sessionAtStart) ||
        requestId !== listRequestIdRef.current
      ) {
        return;
      }
      const mapped = page.notifications.map(mapBusinessOwnerNotificationToUi);
      setNotifications((prev) => {
        const merged = mergeBusinessOwnerNotificationsById(prev, mapped);
        setCounts(computeLoadedCounts(merged));
        return merged;
      });
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (
        !isSessionCurrent(sessionAtStart) ||
        requestId !== listRequestIdRef.current
      ) {
        return;
      }
      setNotificationsLoadError(
        mapBusinessOwnerNotificationsError(err).message
      );
    } finally {
      if (
        isSessionCurrent(sessionAtStart) &&
        requestId === listRequestIdRef.current
      ) {
        setIsLoadingMore(false);
      }
    }
  }, [
    nextPageToken,
    isLoadingMore,
    isLoadingNotifications,
    computeLoadedCounts,
    isSessionCurrent,
  ]);

  // Live Owner: callable is source of truth. Clear when session changes.
  useEffect(() => {
    if (!liveOwnerNotifications) return;
    setNotifications([]);
    setCounts({ all: 0, unread: 0, actionRequired: 0, read: 0 });
    setNextPageToken(null);
    setCurrentPage(1);
    setSelectedNotification(null);
    setNotificationsLoadError(null);
    setFeedback(null);
    clearLiveWriteState();
    clearServerCounts();
    listRequestIdRef.current += 1;
    prevLiveListTabRef.current = activeTabRef.current;
    void loadLiveFirstPage({
      tab: activeTabRef.current,
      filter: liveListFilterForTab(activeTabRef.current),
    });
    void loadServerCounts();
  }, [
    liveOwnerNotifications,
    ownerSessionKey,
    loadLiveFirstPage,
    loadServerCounts,
    clearLiveWriteState,
    clearServerCounts,
  ]);

  // Each tab uses its own server filter; clear cursor and reload page one.
  useEffect(() => {
    if (!liveOwnerNotifications) {
      prevLiveListTabRef.current = null;
      return;
    }
    const prevTab = prevLiveListTabRef.current;
    if (prevTab === null) {
      prevLiveListTabRef.current = activeTab;
      return;
    }
    if (prevTab === activeTab) return;
    prevLiveListTabRef.current = activeTab;
    listRequestIdRef.current += 1;
    setNotifications([]);
    setCounts({ all: 0, unread: 0, actionRequired: 0, read: 0 });
    setNextPageToken(null);
    setCurrentPage(1);
    setNotificationsLoadError(null);
    void loadLiveFirstPage({
      tab: activeTab,
      filter: liveListFilterForTab(activeTab),
    });
  }, [activeTab, liveOwnerNotifications, loadLiveFirstPage]);

  // Mock / non-Firebase Owner path
  useEffect(() => {
    if (liveOwnerNotifications) return;
    reloadMockData();
    const unsubscribe = boNotificationService.subscribe(() => {
      reloadMockData();
    });
    return () => unsubscribe();
  }, [liveOwnerNotifications, reloadMockData]);

  const hasMoreServerPages = liveOwnerNotifications && Boolean(nextPageToken);
  /** Loaded-page counts must not be shown as global totals while more pages exist. */
  const countsArePartial = Boolean(hasMoreServerPages);

  // Live tabs are server-filtered; client still drops Read/Unread mismatches after local writes.
  // Action Required keeps both read and unread (server already filtered).
  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (activeTab === 'Unread' && item.read) return false;
      if (activeTab === 'Read' && !item.read) return false;
      if (
        !liveOwnerNotifications &&
        activeTab === 'Action Required' &&
        !item.actionRequired
      ) {
        return false;
      }

      if (selectedCategory !== 'All') {
        if (
          selectedCategory === 'Charges & Revenue' ||
          selectedCategory === 'Charges & Commissions'
        ) {
          if (
            item.category !== 'Charges & Revenue' &&
            item.category !== 'Charges & Commissions'
          ) {
            return false;
          }
        } else if (item.category !== selectedCategory) {
          return false;
        }
      }

      if (selectedReadStatus === 'Read' && !item.read) return false;
      if (selectedReadStatus === 'Unread' && item.read) return false;

      if (selectedPriority !== 'All' && item.priority !== selectedPriority) {
        return false;
      }

      if (fromDate && item.rawDate < fromDate) return false;
      if (toDate && item.rawDate > toDate) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchTitle = item.title.toLowerCase().includes(query);
        const matchMessage = item.message.toLowerCase().includes(query);
        const matchRef = item.relatedReference?.toLowerCase().includes(query);
        const matchAgent =
          item.agent?.name.toLowerCase().includes(query) ||
          item.agent?.id?.toLowerCase().includes(query);
        const matchCategory = item.category.toLowerCase().includes(query);

        if (
          !matchTitle &&
          !matchMessage &&
          !matchRef &&
          !matchAgent &&
          !matchCategory
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    notifications,
    activeTab,
    liveOwnerNotifications,
    selectedCategory,
    selectedReadStatus,
    selectedPriority,
    fromDate,
    toDate,
    searchQuery,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    activeTab,
    selectedCategory,
    selectedReadStatus,
    selectedPriority,
    fromDate,
    toDate,
    searchQuery,
  ]);

  const totalPages =
    Math.ceil(filteredNotifications.length / ITEMS_PER_PAGE) || 1;
  const paginatedNotifications = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredNotifications.slice(
      startIndex,
      startIndex + ITEMS_PER_PAGE
    );
  }, [filteredNotifications, currentPage]);

  const handleRefresh = () => {
    if (liveOwnerNotifications) {
      setFeedback(null);
      void loadLiveFirstPage({
        tab: activeTabRef.current,
        filter: liveListFilterForTab(activeTabRef.current),
      });
      void loadServerCounts();
      return;
    }
    reloadMockData();
  };

  const setLiveNotificationRead = useCallback(
    async (notificationId: string, read: boolean) => {
      if (!liveOwnerNotifications || isMarkingAllRead) return;
      const sessionAtStart = ownerSessionKeyRef.current;
      const tabAtStart = activeTabRef.current;
      setFeedback(null);
      setReadUpdateError(null);
      setPendingReadIds((prev) => {
        const next = new Set(prev);
        next.add(notificationId);
        return next;
      });
      try {
        const receipt = await setBusinessOwnerNotificationRead({
          notificationId,
          read,
        });
        if (!isSessionCurrent(sessionAtStart)) return;
        applyReadToLoadedState(receipt.id, receipt.read);
        setReadUpdateError(null);
        // Count refresh only — never re-issues the write on failure.
        void loadServerCounts();
        const refreshed = await loadLiveFirstPage({
          tab: tabAtStart,
          filter: liveListFilterForTab(tabAtStart),
        });
        if (!isSessionCurrent(sessionAtStart)) return;
        if (!refreshed) {
          setRefreshFailedAfterMarkAll(true);
          setFeedback({
            type: 'success',
            message:
              'Read status updated, but list refresh failed. Retry refresh without writing again.',
          });
        }
      } catch (err) {
        if (!isSessionCurrent(sessionAtStart)) return;
        const mapped = mapBusinessOwnerNotificationsError(err);
        setReadUpdateError({
          notificationId,
          read,
          message: mapped.message,
        });
        setFeedback({
          type: 'error',
          message: `${mapped.message} Read status unchanged — retry when ready.`,
        });
      } finally {
        if (!isSessionCurrent(sessionAtStart)) return;
        setPendingReadIds((prev) => {
          const next = new Set(prev);
          next.delete(notificationId);
          return next;
        });
      }
    },
    [
      liveOwnerNotifications,
      isMarkingAllRead,
      isSessionCurrent,
      applyReadToLoadedState,
      loadServerCounts,
      loadLiveFirstPage,
    ]
  );

  const runMarkAllBatches = useCallback(
    async (startToken: string | null) => {
      if (!liveOwnerNotifications || isMarkingAllRead) return;
      const sessionAtStart = ownerSessionKeyRef.current;
      setIsMarkingAllRead(true);
      setMarkAllError(null);
      setRefreshFailedAfterMarkAll(false);
      setFeedback(null);
      setReadUpdateError(null);

      let token: string | null = startToken;
      let complete = false;
      try {
        while (!complete) {
          if (!isSessionCurrent(sessionAtStart)) return;
          const batch = await markAllBusinessOwnerNotificationsRead(
            token ? { continuationToken: token } : {}
          );
          if (!isSessionCurrent(sessionAtStart)) return;
          if (batch.complete) {
            complete = true;
            setMarkAllContinuationToken(null);
            setMarkAllError(null);
            void loadServerCounts();
            const refreshed = await loadLiveFirstPage({
              tab: activeTabRef.current,
              filter: liveListFilterForTab(activeTabRef.current),
            });
            if (!isSessionCurrent(sessionAtStart)) return;
            if (!refreshed) {
              setRefreshFailedAfterMarkAll(true);
              setFeedback({
                type: 'success',
                message:
                  'All notifications marked as read, but list refresh failed. Retry refresh without marking again.',
              });
            } else {
              setFeedback({
                type: 'success',
                message:
                  'All notifications marked as read. List refreshed from the first page.',
              });
            }
            break;
          }
          token = batch.continuationToken;
          setMarkAllContinuationToken(token);
          if (!token) {
            throw {
              kind: 'service_unavailable',
              message:
                'Mark-all response was incomplete and missing a continuation token.',
            };
          }
        }
      } catch (err) {
        if (!isSessionCurrent(sessionAtStart)) return;
        const mapped = mapBusinessOwnerNotificationsError(err);
        setMarkAllContinuationToken(token);
        setMarkAllError(mapped.message);
        // Reflect batches already saved; keep continuation for write retry.
        void loadServerCounts();
        setFeedback({
          type: 'error',
          message: `${mapped.message} Retry continues from the saved batch token.`,
        });
      } finally {
        if (isSessionCurrent(sessionAtStart)) {
          setIsMarkingAllRead(false);
        }
      }
    },
    [
      liveOwnerNotifications,
      isMarkingAllRead,
      isSessionCurrent,
      loadLiveFirstPage,
      loadServerCounts,
    ]
  );

  const handleMarkAllRead = () => {
    if (liveOwnerNotifications) {
      void runMarkAllBatches(markAllContinuationToken);
      return;
    }
    const visibleIds = filteredNotifications
      .filter((n) => !n.read)
      .map((n) => n.id);
    boNotificationService.markAllAsRead(
      visibleIds.length > 0 ? visibleIds : undefined
    );
  };

  const handleOpenNotification = (notification: BONotification) => {
    // Opening never changes read status for live; mock still marks on open.
    if (!liveOwnerNotifications && !notification.read) {
      boNotificationService.markAsRead(notification.id);
      const updated = boNotificationService.getNotificationById(
        notification.id
      );
      setSelectedNotification(updated || notification);
      return;
    }
    setSelectedNotification(notification);
  };

  const handleToggleReadRow = (
    e: React.MouseEvent,
    notification: BONotification
  ) => {
    e.stopPropagation();
    if (liveOwnerNotifications) {
      void setLiveNotificationRead(notification.id, !notification.read);
      return;
    }
    boNotificationService.toggleRead(notification.id);
  };

  const handleActionClick = (
    e: React.MouseEvent,
    notification: BONotification
  ) => {
    e.stopPropagation();
    // Live: leave read status as-is when navigating via action.
    if (!liveOwnerNotifications && !notification.read) {
      boNotificationService.markAsRead(notification.id);
    }
    if (notification.actionUrl) {
      navigate(notification.actionUrl);
    }
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedReadStatus('All');
    setSelectedPriority('All');
    setFromDate('');
    setToDate('');
  };

  const getCategoryIcon = (category: NotificationCategory) => {
    switch (category) {
      case 'Cash / Float Requests':
        return <Banknote size={16} className="text-sky-700" />;
      case 'Live Operations':
        return <Activity size={16} className="text-teal-700" />;
      case 'Agents':
        return <UserCheck size={16} className="text-teal-700" />;
      case 'Agent-to-Agent Liquidity':
        return <ArrowLeftRight size={16} className="text-indigo-700" />;
      case 'Walk-In Transactions':
        return <Users size={16} className="text-blue-700" />;
      case 'Attendance':
        return <Clock size={16} className="text-amber-700" />;
      case 'End-of-Day':
        return <FileCheck2 size={16} className="text-emerald-700" />;
      case 'Global Wallet':
        return <Wallet size={16} className="text-sky-800" />;
      case 'Charges & Revenue':
      case 'Charges & Commissions':
        return <Percent size={16} className="text-purple-700" />;
      case 'System':
      default:
        return <ShieldCheck size={16} className="text-slate-700" />;
    }
  };

  const getPriorityBadge = (priority: NotificationPriority) => {
    switch (priority) {
      case 'Urgent':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            Urgent
          </span>
        );
      case 'Important':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            Important
          </span>
        );
      case 'Normal':
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            Normal
          </span>
        );
    }
  };

  const markAllNeedsRetry = Boolean(
    liveOwnerNotifications && markAllContinuationToken && markAllError
  );
  const displayedUnreadTotal = liveOwnerNotifications
    ? serverUnreadCount
    : counts.unread;
  const displayedActionRequiredTotal = liveOwnerNotifications
    ? serverActionRequiredCount
    : counts.actionRequired;
  const markAllDisabled = liveOwnerNotifications
    ? isMarkingAllRead ||
      refreshFailedAfterMarkAll ||
      (!markAllNeedsRetry &&
        ((serverUnreadCount !== null && serverUnreadCount === 0) ||
          (serverUnreadCount === null &&
            !countsArePartial &&
            counts.unread === 0)))
    : counts.unread === 0;
  const individualReadsBlocked = liveOwnerNotifications && isMarkingAllRead;

  return (
    <div
      className={
        liveOwnerNotifications
          ? 'h-full flex flex-col min-h-0 md:overflow-hidden overflow-y-auto p-4 sm:p-6 lg:p-8 gap-3 sm:gap-3.5 w-full select-none'
          : 'h-full flex flex-col min-h-0 md:overflow-hidden overflow-y-auto p-3 sm:p-4 lg:p-5 gap-3 sm:gap-3.5 max-w-[1600px] w-full mx-auto select-none'
      }
    >
      {/* Top Action Bar (Frozen upper section) */}
      <div className="flex items-center justify-between shrink-0 gap-3 flex-wrap">
        {liveOwnerNotifications ? (
          <span />
        ) : (
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Overview
          </span>
        )}
        <div className="flex items-center gap-2 flex-wrap">
          {liveOwnerNotifications && refreshFailedAfterMarkAll && (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setRefreshFailedAfterMarkAll(false);
                void loadLiveFirstPage({
                  tab: activeTabRef.current,
                  filter: liveListFilterForTab(activeTabRef.current),
                });
                void loadServerCounts();
              }}
              disabled={
                isLoadingNotifications ||
                isMarkingAllRead ||
                isLoadingServerCounts
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw size={14} />
              Retry refresh
            </button>
          )}
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={markAllDisabled}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-all shadow-xs ${
              markAllDisabled
                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                : 'bg-white text-[#0D93AA] border border-[#0D93AA]/30 hover:bg-[#0D93AA]/5 hover:border-[#0D93AA] cursor-pointer'
            }`}
          >
            {isMarkingAllRead ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <CheckCheck size={15} />
            )}
            <span>
              {isMarkingAllRead
                ? 'Marking all…'
                : markAllNeedsRetry
                  ? 'Retry Mark All'
                  : 'Mark All as Read'}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`shrink-0 rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
          role="status"
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
          )}
          <p className="flex-1 font-medium leading-snug">{feedback.message}</p>
          {liveOwnerNotifications && readUpdateError && (
            <button
              type="button"
              onClick={() =>
                void setLiveNotificationRead(
                  readUpdateError.notificationId,
                  readUpdateError.read
                )
              }
              disabled={
                individualReadsBlocked ||
                pendingReadIds.has(readUpdateError.notificationId)
              }
              className="shrink-0 px-2.5 py-1 rounded-lg border border-red-300 bg-white text-red-800 font-semibold hover:bg-red-50 disabled:opacity-50 cursor-pointer"
            >
              Retry
            </button>
          )}
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="shrink-0 text-current/70 hover:text-current cursor-pointer"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {/* 1. SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 shrink-0">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 block mb-1">
              {countsArePartial ? 'Loaded notifications' : 'All Notifications'}
            </span>
            <span className="text-2xl font-bold text-slate-900 leading-tight">
              {countsArePartial ? `${counts.all}+` : counts.all}
            </span>
            {countsArePartial && (
              <span className="text-[10px] text-slate-400 block mt-0.5">
                More available — use Load more
              </span>
            )}
          </div>
          <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
            <Bell size={20} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 block mb-1">
              Unread
            </span>
            {liveOwnerNotifications && serverCountsError ? (
              <>
                <span className="text-2xl font-bold text-slate-400 leading-tight">
                  —
                </span>
                <span className="text-[10px] text-red-600 block mt-0.5">
                  Count unavailable
                </span>
                <button
                  type="button"
                  onClick={() => void loadServerCounts()}
                  disabled={isLoadingServerCounts}
                  className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#0D93AA] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw
                    size={11}
                    className={isLoadingServerCounts ? 'animate-spin' : ''}
                  />
                  Retry count
                </button>
              </>
            ) : liveOwnerNotifications &&
              isLoadingServerCounts &&
              serverUnreadCount === null ? (
              <>
                <span className="text-2xl font-bold text-slate-400 leading-tight">
                  …
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Loading total…
                </span>
              </>
            ) : (
              <>
                <span className="text-2xl font-bold text-[#0D93AA] leading-tight">
                  {displayedUnreadTotal ?? 0}
                </span>
                {liveOwnerNotifications && (
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Server total
                    {isLoadingServerCounts ? ' · refreshing…' : ''}
                  </span>
                )}
              </>
            )}
          </div>
          <div className="w-10 h-10 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-[#0D93AA]">
            <Eye size={20} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 block mb-1">
              Action Required
            </span>
            {liveOwnerNotifications && serverCountsError ? (
              <>
                <span className="text-2xl font-bold text-slate-400 leading-tight">
                  —
                </span>
                <span className="text-[10px] text-red-600 block mt-0.5">
                  Count unavailable
                </span>
                <button
                  type="button"
                  onClick={() => void loadServerCounts()}
                  disabled={isLoadingServerCounts}
                  className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#0D93AA] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw
                    size={11}
                    className={isLoadingServerCounts ? 'animate-spin' : ''}
                  />
                  Retry count
                </button>
              </>
            ) : liveOwnerNotifications &&
              isLoadingServerCounts &&
              serverActionRequiredCount === null ? (
              <>
                <span className="text-2xl font-bold text-slate-400 leading-tight">
                  …
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Loading total…
                </span>
              </>
            ) : (
              <>
                <span className="text-2xl font-bold text-amber-600 leading-tight">
                  {displayedActionRequiredTotal ?? 0}
                </span>
                {liveOwnerNotifications && (
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Server total
                    {isLoadingServerCounts ? ' · refreshing…' : ''}
                  </span>
                )}
              </>
            )}
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
            <AlertCircle size={20} />
          </div>
        </div>
      </div>

      {/* 2. NOTIFICATION TABS */}
      <div className="border-b border-slate-200 bg-white px-3 pt-2 rounded-t-xl shrink-0 flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar shadow-2xs">
        {[
          {
            id: 'All',
            label: 'All',
            count: countsArePartial ? `${counts.all}+` : String(counts.all),
          },
          {
            id: 'Unread',
            label: 'Unread',
            count: liveOwnerNotifications
              ? serverCountsError
                ? '—'
                : serverUnreadCount !== null
                  ? String(serverUnreadCount)
                  : isLoadingServerCounts
                    ? '…'
                    : '—'
              : String(counts.unread),
          },
          {
            id: 'Action Required',
            label: 'Action Required',
            count: liveOwnerNotifications
              ? serverCountsError
                ? '—'
                : serverActionRequiredCount !== null
                  ? String(serverActionRequiredCount)
                  : isLoadingServerCounts
                    ? '…'
                    : '—'
              : String(counts.actionRequired),
          },
          {
            id: 'Read',
            label: 'Read',
            count: countsArePartial ? '—' : String(counts.read),
          },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`pb-2.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'border-[#0D93AA] text-[#0D93AA]'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-bold transition-colors ${
                  isActive
                    ? 'bg-[#0D93AA]/10 text-[#0D93AA]'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. SEARCH AND FILTERS */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-3.5 shadow-sm space-y-2.5 shrink-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search
              size={15}
              className="absolute left-3 top-2.5 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, ref, or Agent..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:bg-white transition-all"
            />
          </div>

          <div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:bg-white transition-all cursor-pointer truncate"
            >
              <option value="All">All Categories</option>
              <option value="Cash / Float Requests">Cash / Float Requests</option>
              <option value="Live Operations">Live Operations</option>
              <option value="Agents">Agents</option>
              <option value="Agent-to-Agent Liquidity">
                Agent-to-Agent Liquidity
              </option>
              <option value="Walk-In Transactions">Walk-In Transactions</option>
              <option value="Attendance">Attendance</option>
              <option value="End-of-Day">End-of-Day</option>
              <option value="Global Wallet">Global Wallet</option>
              <option value="Charges & Revenue">Charges & Revenue</option>
              <option value="System">System</option>
            </select>
          </div>

          <div>
            <select
              value={selectedReadStatus}
              onChange={(e) =>
                setSelectedReadStatus(e.target.value as typeof selectedReadStatus)
              }
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:bg-white transition-all cursor-pointer truncate"
            >
              <option value="All">All Read Statuses</option>
              <option value="Unread">Unread</option>
              <option value="Read">Read</option>
            </select>
          </div>

          <div>
            <select
              value={selectedPriority}
              onChange={(e) =>
                setSelectedPriority(e.target.value as typeof selectedPriority)
              }
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:bg-white transition-all cursor-pointer truncate"
            >
              <option value="All">All Priorities</option>
              <option value="Normal">Normal</option>
              <option value="Important">Important</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
                From:
              </span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
                To:
              </span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-3 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isLoadingNotifications}
              className="px-3 py-1 text-xs font-medium text-[#0D93AA] hover:bg-[#0D93AA]/5 rounded-lg border border-[#0D93AA]/30 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw
                size={13}
                className={isLoadingNotifications ? 'animate-spin' : ''}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. NOTIFICATION LIST */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col flex-1 min-h-0">
        <div className="shrink-0 bg-[#F8FAFC] border-b border-slate-200 px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-600 uppercase tracking-wider shadow-[0_1px_0_0_#E2E8F0]">
          <div className="flex items-center gap-2">
            <Bell size={14} className="text-[#0D93AA]" />
            <span>Notification Listing</span>
          </div>
          <span className="text-[11px] font-normal lowercase tracking-normal text-slate-500 font-sans">
            Showing{' '}
            {filteredNotifications.length === 0
              ? 0
              : (currentPage - 1) * ITEMS_PER_PAGE + 1}{' '}
            to{' '}
            {Math.min(
              currentPage * ITEMS_PER_PAGE,
              filteredNotifications.length
            )}{' '}
            of {filteredNotifications.length}
            {hasMoreServerPages ? '+' : ''} items
            {liveOwnerNotifications ? ' loaded' : ''}
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          {liveOwnerNotifications &&
          isLoadingNotifications &&
          notifications.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <Loader2
                size={28}
                className="mx-auto mb-3 text-[#0D93AA] animate-spin"
              />
              <h3 className="text-sm font-bold text-slate-800 mb-1">
                Loading notifications
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Fetching the latest Business Owner notifications…
              </p>
            </div>
          ) : liveOwnerNotifications &&
            notificationsLoadError &&
            notifications.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-500 mx-auto mb-3">
                <AlertCircle size={24} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 mb-1">
                Unable to load notifications
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                {notificationsLoadError}
              </p>
              <button
                type="button"
                onClick={() => void loadLiveFirstPage()}
                className="px-3 py-1.5 text-xs font-semibold text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA]/20 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw size={13} />
                Retry
              </button>
            </div>
          ) : paginatedNotifications.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mx-auto mb-3">
                <Bell size={24} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 mb-1">
                No notifications found
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                {liveOwnerNotifications && notifications.length === 0
                  ? activeTab === 'Unread'
                    ? 'No unread notifications right now.'
                    : activeTab === 'Read'
                      ? 'No read notifications right now.'
                      : activeTab === 'Action Required'
                        ? 'No action-required notifications right now.'
                        : 'There are no notifications for this Business yet.'
                  : 'There are no notifications matching your current filters or selected tab.'}
              </p>
              {(searchQuery ||
                selectedCategory !== 'All' ||
                selectedReadStatus !== 'All' ||
                selectedPriority !== 'All' ||
                fromDate ||
                toDate) && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-3 py-1.5 text-xs font-semibold text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA]/20 rounded-lg transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {paginatedNotifications.map((item) => {
                return (
                  <div
                    key={item.id}
                    onClick={() => handleOpenNotification(item)}
                    className={`p-3.5 sm:p-4 transition-colors cursor-pointer hover:bg-slate-50/80 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      item.read
                        ? 'bg-white'
                        : 'bg-sky-50/40 border-l-4 border-l-[#0D93AA]'
                    }`}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenNotification(item);
                      }
                    }}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                        {getCategoryIcon(item.category)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="text-xs font-bold text-slate-900">
                            {item.title}
                          </span>
                          {getPriorityBadge(item.priority)}
                          <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.2 rounded">
                            {item.category}
                          </span>
                          {!item.read && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0D93AA]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#0D93AA]" />
                              Unread
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 mb-1.5">
                          {item.message}
                        </p>

                        <div className="flex items-center gap-3 text-[11px] text-slate-400 flex-wrap">
                          {item.relatedReference && (
                            <span className="font-mono text-slate-600 font-semibold">
                              Ref: {item.relatedReference}
                            </span>
                          )}
                          {item.agent && (
                            <span>
                              Agent:{' '}
                              <strong className="text-slate-600 font-medium">
                                {item.agent.name}
                              </strong>
                            </span>
                          )}
                          {!item.agent && item.businessName && (
                            <span>
                              Entity:{' '}
                              <strong className="text-slate-600 font-medium">
                                {item.businessName}
                              </strong>
                            </span>
                          )}
                          <span>•</span>
                          <span>{item.createdAt}</span>
                          {item.timeAgo && (
                            <span className="text-slate-500">
                              ({item.timeAgo})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-center flex-shrink-0 pt-2 md:pt-0">
                      <button
                        type="button"
                        onClick={(e) => handleToggleReadRow(e, item)}
                        disabled={
                          individualReadsBlocked ||
                          pendingReadIds.has(item.id)
                        }
                        title={
                          individualReadsBlocked
                            ? 'Individual read changes are paused while Mark All is running.'
                            : item.read
                              ? 'Mark as Unread'
                              : 'Mark as Read'
                        }
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        aria-label={
                          item.read ? 'Mark as Unread' : 'Mark as Read'
                        }
                      >
                        {pendingReadIds.has(item.id) ? (
                          <Loader2
                            size={15}
                            className="animate-spin text-[#0D93AA]"
                          />
                        ) : item.read ? (
                          <EyeOff size={15} />
                        ) : (
                          <Eye size={15} className="text-[#0D93AA]" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleActionClick(e, item)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA]/20 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <span>{item.actionType}</span>
                        <ExternalLink size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {(filteredNotifications.length > 0 || hasMoreServerPages) && (
          <div className="shrink-0 p-3 sm:px-4 sm:py-2.5 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
            <span className="text-slate-500">
              Showing{' '}
              <strong>
                {filteredNotifications.length === 0
                  ? 0
                  : (currentPage - 1) * ITEMS_PER_PAGE + 1}
              </strong>{' '}
              to{' '}
              <strong>
                {Math.min(
                  currentPage * ITEMS_PER_PAGE,
                  filteredNotifications.length
                )}
              </strong>{' '}
              of <strong>{filteredNotifications.length}</strong>
              {hasMoreServerPages ? '+' : ''} notifications
              {liveOwnerNotifications ? ' loaded' : ''}
            </span>

            <div className="flex items-center gap-2 flex-wrap justify-end">
              {hasMoreServerPages && (
                <button
                  type="button"
                  onClick={() => void loadLiveMore()}
                  disabled={isLoadingMore}
                  className="px-3 py-1.5 rounded-lg border border-[#0D93AA]/30 bg-white text-[#0D93AA] font-semibold hover:bg-[#0D93AA]/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  {isLoadingMore ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      Loading…
                    </>
                  ) : (
                    'Load more'
                  )}
                </button>
              )}

              {liveOwnerNotifications && notificationsLoadError && (
                <button
                  type="button"
                  onClick={() =>
                    nextPageToken
                      ? void loadLiveMore()
                      : void loadLiveFirstPage()
                  }
                  className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 font-semibold hover:bg-red-100 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw size={12} />
                  Retry
                </button>
              )}

              {filteredNotifications.length > 0 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={14} />
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (num) => {
                      const isSelected = num === currentPage;
                      if (
                        num === 1 ||
                        num === totalPages ||
                        (num >= currentPage - 1 && num <= currentPage + 1)
                      ) {
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setCurrentPage(num)}
                            className={`min-w-[28px] h-7 px-2 rounded font-semibold transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#0D93AA] text-white'
                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {num}
                          </button>
                        );
                      }
                      if (
                        num === currentPage - 2 ||
                        num === currentPage + 2
                      ) {
                        return (
                          <span key={num} className="px-1 text-slate-400">
                            ...
                          </span>
                        );
                      }
                      return null;
                    }
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    aria-label="Next page"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {selectedNotification && (
        <NotificationDetailsModal
          notification={selectedNotification}
          isOpen={Boolean(selectedNotification)}
          onClose={() => setSelectedNotification(null)}
          allowToggleRead={
            !liveOwnerNotifications ||
            (!individualReadsBlocked &&
              !pendingReadIds.has(selectedNotification.id))
          }
          onToggleRead={(id) => {
            if (liveOwnerNotifications) {
              const current =
                selectedNotification.id === id
                  ? selectedNotification
                  : notifications.find((n) => n.id === id);
              if (!current) return;
              void setLiveNotificationRead(id, !current.read);
              return;
            }
            boNotificationService.toggleRead(id);
            const updated = boNotificationService.getNotificationById(id);
            if (updated) setSelectedNotification(updated);
          }}
        />
      )}
    </div>
  );
};
