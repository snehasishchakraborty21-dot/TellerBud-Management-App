import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AdminSidebar } from '../components/admin/AdminSidebar';
import { AdminHeader } from '../components/admin/AdminHeader';
import { getNavigationConfigForRole } from '../config/navigation';
import { adminService } from '../services/mockAdminService';
import { AdminNotification } from '../types/admin';
import { useAuth } from '../context/AuthContext';
import {
  isLiveFirebaseBusinessAdminSession,
  isLiveFirebaseBusinessOwnerSession,
} from '../auth/liveOwnerSession';
import {
  mapBusinessOwnerNotificationsError,
  mapBusinessOwnerNotificationToUi,
  ownerNotificationDestination,
} from '../auth/businessOwnerNotifications';
import {
  getBusinessOwnerUnreadNotificationCount,
  listBusinessOwnerNotificationsPage,
  markAllBusinessOwnerNotificationsRead,
  setBusinessOwnerNotificationRead,
} from '../services/businessOwnerNotificationsService';
import type { BusinessOwnerNotificationListItem } from '../types/businessOwnerNotifications';
import {
  businessAdminNotificationDestinationPath,
  formatBusinessAdminNotificationTime,
} from '../auth/businessAdminNotifications';
import {
  listBusinessAdminNotifications,
  markBusinessAdminNotificationRead,
} from '../services/businessAdminNotificationsService';
import { mapSuperAdminNotificationsError } from '../auth/superAdminNotifications';
import {
  getSuperAdminUnreadNotificationCount,
  markSuperAdminNotificationRead,
} from '../services/superAdminNotificationsService';
import { SA_NOTIFICATIONS_CHANGED_EVENT } from '../types/superAdminNotifications';
import { findPhase1Provider } from '../types/cashPickupPhase1';

import { boNotificationService } from '../services/notificationService';
import { tellerBudNotificationService } from '../services/tellerBudNotificationService';

function mapOwnerNotificationToHeaderItem(
  item: BusinessOwnerNotificationListItem
): AdminNotification {
  const ui = mapBusinessOwnerNotificationToUi(item);
  return {
    id: ui.id,
    title: ui.title,
    message: ui.message,
    read: ui.read,
    timestamp: ui.timeAgo || ui.createdAt,
    createdAt: item.createdAt || undefined,
    category: ui.category,
    priority: ui.priority,
    actionUrl: ui.actionUrl,
    actionRequired: ui.actionRequired,
    businessId: ui.businessId,
    businessName: ui.businessName,
    actionType: ui.actionType,
  };
}

function mapBaNotificationToHeaderItem(
  item: {
    id: string;
    title: string;
    message: string;
    read: boolean;
    createdAt: string;
    destination: Parameters<typeof businessAdminNotificationDestinationPath>[0];
  }
): AdminNotification {
  return {
    id: item.id,
    title: item.title,
    message: item.message,
    read: item.read,
    timestamp: formatBusinessAdminNotificationTime(item.createdAt),
    createdAt: item.createdAt,
    category: 'Operations',
    actionUrl:
      businessAdminNotificationDestinationPath(item.destination) ||
      '/business-owner/communication/notifications',
  };
}

export const AdminLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const liveBaSession = isLiveFirebaseBusinessAdminSession(currentUser);
  const liveOwnerSession = isLiveFirebaseBusinessOwnerSession(currentUser);
  const baHeaderRequestIdRef = useRef(0);
  const ownerSessionKey = liveOwnerSession
    ? `${currentUser?.uid || ''}|${currentUser?.businessId || ''}|${currentUser?.authSource || ''}`
    : '';
  const ownerSessionKeyRef = useRef(ownerSessionKey);
  ownerSessionKeyRef.current = ownerSessionKey;
  const ownerBellRequestIdRef = useRef(0);
  const ownerPreviewRef = useRef<AdminNotification[]>([]);
  const ownerMarkAllTokenRef = useRef<string | null>(null);
  const ownerMarkAllPendingRef = useRef(false);
  const [ownerPreview, setOwnerPreview] = useState<AdminNotification[]>([]);
  const [ownerUnreadCount, setOwnerUnreadCount] = useState<number | null>(null);
  const [ownerListLoading, setOwnerListLoading] = useState(liveOwnerSession);
  const [ownerCountLoading, setOwnerCountLoading] = useState(liveOwnerSession);
  const [ownerListError, setOwnerListError] = useState<string | null>(null);
  const [ownerCountError, setOwnerCountError] = useState<string | null>(null);
  const [ownerMarkAllToken, setOwnerMarkAllToken] = useState<string | null>(null);
  const [ownerMarkAllError, setOwnerMarkAllError] = useState<string | null>(null);
  const [ownerMarkAllPending, setOwnerMarkAllPending] = useState(false);
  const [ownerDestinationError, setOwnerDestinationError] = useState<string | null>(null);
  const [ownerRowError, setOwnerRowError] = useState<string | null>(null);
  ownerPreviewRef.current = ownerPreview;
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);
  // Live BA: load BA callables only — never seed from mock SA/BO stores.
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const saCountRequestIdRef = useRef(0);
  const [saUnreadCount, setSaUnreadCount] = useState<number | null>(null);
  const [saCountLoading, setSaCountLoading] = useState(false);
  const [saCountError, setSaCountError] = useState<string | null>(null);

  const navigationConfig = getNavigationConfigForRole(
    currentUser?.role,
    undefined,
    currentUser?.authSource
  );

  const liveSaSession =
    currentUser?.role === 'super_admin' &&
    currentUser.authSource === 'firebase';

  const refreshSaUnreadCount = useCallback(async () => {
    if (!liveSaSession) return;
    const requestId = ++saCountRequestIdRef.current;
    setSaCountLoading(true);
    try {
      const result = await getSuperAdminUnreadNotificationCount();
      if (requestId !== saCountRequestIdRef.current) return;
      setSaUnreadCount(result.unreadCount);
      setSaCountError(null);
    } catch (err) {
      if (requestId !== saCountRequestIdRef.current) return;
      setSaUnreadCount(null);
      setSaCountError(mapSuperAdminNotificationsError(err).message);
    } finally {
      if (requestId === saCountRequestIdRef.current) setSaCountLoading(false);
    }
  }, [liveSaSession]);

  useEffect(() => {
    if (!liveSaSession) {
      saCountRequestIdRef.current += 1;
      setSaUnreadCount(null);
      setSaCountError(null);
      setSaCountLoading(false);
      return;
    }
    void refreshSaUnreadCount();
    const onChanged = () => {
      void refreshSaUnreadCount();
    };
    window.addEventListener(SA_NOTIFICATIONS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(SA_NOTIFICATIONS_CHANGED_EVENT, onChanged);
  }, [liveSaSession, refreshSaUnreadCount]);

  const refreshOwnerBell = useCallback(async (sessionAtStart: string) => {
    const requestId = ++ownerBellRequestIdRef.current;
    setOwnerListLoading(true);
    setOwnerCountLoading(true);
    const [listResult, countResult] = await Promise.allSettled([
      listBusinessOwnerNotificationsPage({ pageSize: 5 }),
      getBusinessOwnerUnreadNotificationCount(),
    ]);
    if (
      requestId !== ownerBellRequestIdRef.current ||
      sessionAtStart !== ownerSessionKeyRef.current
    ) {
      return { unreadCount: null as number | null, ignored: true };
    }
    let unreadCount: number | null = null;
    if (listResult.status === 'fulfilled') {
      const rows = listResult.value.notifications
        .slice(0, 5)
        .map(mapOwnerNotificationToHeaderItem);
      setOwnerPreview(rows);
      setOwnerListError(null);
    } else {
      setOwnerPreview([]);
      setOwnerListError(
        mapBusinessOwnerNotificationsError(listResult.reason).message
      );
    }
    if (countResult.status === 'fulfilled') {
      unreadCount = countResult.value.unreadCount;
      setOwnerUnreadCount(unreadCount);
      setOwnerCountError(null);
    } else {
      setOwnerUnreadCount(null);
      setOwnerCountError(
        mapBusinessOwnerNotificationsError(countResult.reason).message
      );
    }
    setOwnerListLoading(false);
    setOwnerCountLoading(false);
    return { unreadCount, ignored: false };
  }, []);

  useEffect(() => {
    if (!liveOwnerSession) {
      setOwnerPreview([]);
      setOwnerUnreadCount(null);
      setOwnerListLoading(false);
      setOwnerCountLoading(false);
      setOwnerListError(null);
      setOwnerCountError(null);
      setOwnerDestinationError(null);
      setOwnerRowError(null);
      setOwnerMarkAllError(null);
      setOwnerMarkAllPending(false);
      ownerMarkAllPendingRef.current = false;
      ownerMarkAllTokenRef.current = null;
      setOwnerMarkAllToken(null);
      return;
    }
    setOwnerPreview([]);
    setOwnerUnreadCount(null);
    setOwnerListError(null);
    setOwnerCountError(null);
    setOwnerDestinationError(null);
    setOwnerRowError(null);
    setOwnerMarkAllError(null);
    ownerMarkAllTokenRef.current = null;
    setOwnerMarkAllToken(null);
    setOwnerListLoading(true);
    setOwnerCountLoading(true);
    void refreshOwnerBell(ownerSessionKeyRef.current);
  }, [liveOwnerSession, ownerSessionKey, refreshOwnerBell]);

  const handleOwnerRow = useCallback(
    async (id: string) => {
      if (!liveOwnerSession) return;
      const sessionAtStart = ownerSessionKeyRef.current;
      const row = ownerPreviewRef.current.find((item) => item.id === id);
      setOwnerDestinationError(null);
      setOwnerRowError(null);
      try {
        await setBusinessOwnerNotificationRead({
          notificationId: id,
          read: true,
        });
        if (sessionAtStart !== ownerSessionKeyRef.current) return;
        const refreshed = await refreshOwnerBell(sessionAtStart);
        if (sessionAtStart !== ownerSessionKeyRef.current || refreshed.ignored) {
          return;
        }
        const destination = ownerNotificationDestination(row?.actionUrl);
        if (!destination) {
          setOwnerDestinationError(
            'This notification does not open an Owner page.'
          );
          return;
        }
        navigate(destination);
      } catch (err) {
        if (sessionAtStart !== ownerSessionKeyRef.current) return;
        setOwnerRowError(mapBusinessOwnerNotificationsError(err).message);
      }
    },
    [liveOwnerSession, navigate, refreshOwnerBell]
  );

  const handleOwnerMarkAll = useCallback(async () => {
    if (!liveOwnerSession || ownerMarkAllPendingRef.current) return;
    ownerMarkAllPendingRef.current = true;
    setOwnerMarkAllPending(true);
    setOwnerMarkAllError(null);
    const sessionAtStart = ownerSessionKeyRef.current;
    let token = ownerMarkAllTokenRef.current;
    try {
      let complete = false;
      while (!complete) {
        if (sessionAtStart !== ownerSessionKeyRef.current) return;
        const batch = await markAllBusinessOwnerNotificationsRead(
          token ? { continuationToken: token } : {}
        );
        if (sessionAtStart !== ownerSessionKeyRef.current) return;
        if (batch.complete) {
          complete = true;
          token = null;
          ownerMarkAllTokenRef.current = null;
          setOwnerMarkAllToken(null);
          break;
        }
        token = batch.continuationToken;
        ownerMarkAllTokenRef.current = token;
        setOwnerMarkAllToken(token);
        if (!token) {
          throw {
            kind: 'service_unavailable',
            message:
              'Mark all stopped because the next batch token was missing.',
          };
        }
      }
      const refreshed = await refreshOwnerBell(sessionAtStart);
      if (sessionAtStart !== ownerSessionKeyRef.current || refreshed.ignored) {
        return;
      }
      setOwnerMarkAllError(null);
    } catch (err) {
      if (sessionAtStart !== ownerSessionKeyRef.current) return;
      ownerMarkAllTokenRef.current = token;
      setOwnerMarkAllToken(token);
      const refreshed = await refreshOwnerBell(sessionAtStart);
      if (sessionAtStart !== ownerSessionKeyRef.current || refreshed.ignored) {
        return;
      }
      const mapped = mapBusinessOwnerNotificationsError(err);
      const remaining =
        typeof refreshed.unreadCount === 'number'
          ? ` Unread remaining: ${refreshed.unreadCount}.`
          : ' The unread total could not be refreshed.';
      setOwnerMarkAllError(
        `${mapped.message} Mark all stopped before it finished. Retry continues from the saved batch.${remaining}`
      );
    } finally {
      ownerMarkAllPendingRef.current = false;
      if (sessionAtStart === ownerSessionKeyRef.current) {
        setOwnerMarkAllPending(false);
      }
    }
  }, [liveOwnerSession, refreshOwnerBell]);

  useEffect(() => {
    async function loadHeaderData() {
      try {
        if (liveOwnerSession) return;
        if (liveBaSession) {
          const requestId = ++baHeaderRequestIdRef.current;
          const page = await listBusinessAdminNotifications({ pageSize: 5 });
          if (requestId !== baHeaderRequestIdRef.current) return;
          setNotifications(
            page.notifications.map(mapBaNotificationToHeaderItem)
          );
          return;
        }
        if (liveSaSession) {
          setNotifications([]);
          return;
        }
        const notifs = await adminService.getNotifications(
          currentUser?.role === 'business_owner'
            ? currentUser.businessName
            : undefined,
          currentUser
            ? { role: currentUser.role, authSource: currentUser.authSource }
            : null
        );
        setNotifications(notifs);
      } catch (e) {
        console.error('Failed to load header data:', e);
        if (liveBaSession || liveSaSession) {
          setNotifications([]);
        }
      }
    }
    loadHeaderData();

    if (liveOwnerSession || liveBaSession || liveSaSession) {
      return;
    }

    const unsubscribeTB = tellerBudNotificationService.subscribe(() => {
      loadHeaderData();
    });

    if (currentUser?.role === 'business_owner') {
      const unsubscribe = boNotificationService.subscribe(() => {
        loadHeaderData();
      });
      return () => {
        unsubscribeTB();
        unsubscribe();
      };
    }

    return () => unsubscribeTB();
  }, [currentUser, liveBaSession, liveSaSession, liveOwnerSession]);

  // Sync document title with current page title
  useEffect(() => {
    const title = getCurrentPageTitle();
    document.title = `${title} | TellerBud`;
  }, [location.pathname, currentUser]);

  // Determine current page title based on active path
  const getCurrentPageTitle = (): string => {
    const pathname = location.pathname;
    if (pathname === '/super-admin/configuration/cash-pickup-providers') {
      return 'Provider Configuration';
    }
    if (pathname.startsWith('/super-admin/configuration/cash-pickup-providers/')) {
      const vendorCode = pathname.split('/').filter(Boolean).pop() || '';
      return findPhase1Provider(vendorCode)?.vendorName || 'Provider Configuration';
    }
    if (pathname === '/super-admin/operations/transaction-verification') {
      return 'Transaction Verification & Disputes';
    }
    if (pathname.startsWith('/super-admin/operations/transaction-verification/')) {
      return 'Dispute Investigation';
    }
    if (pathname === '/business-owner/operations/transaction-verification') {
      return 'Transaction Verification & Disputes';
    }
    if (pathname.startsWith('/business-owner/operations/transaction-verification/')) {
      return 'Dispute Investigation';
    }
    if (pathname === '/super-admin/operations/booth-receiving-numbers') {
      return 'Booth Receiving Numbers';
    }
    if (pathname.startsWith('/super-admin/operations/booth-receiving-numbers/')) {
      const vendorCode = pathname.split('/').filter(Boolean).pop() || '';
      return findPhase1Provider(vendorCode)?.vendorName || 'Booth Receiving Numbers';
    }
    if (pathname === '/business-owner/organization/receiving-numbers') {
      return 'Receiving Mobile Numbers';
    }
    if (pathname === '/business-owner/organization/receiving-numbers/register') {
      return 'Register Receiving Mobile Number';
    }
    if (pathname.startsWith('/business-owner/organization/receiving-numbers/')) {
      const vendorCode = pathname.split('/').filter(Boolean).pop() || '';
      return findPhase1Provider(vendorCode)?.vendorName || 'Receiving Mobile Numbers';
    }
    if (
      pathname === '/business-owner/operations/live' ||
      pathname === '/business-owner/operations/live/' ||
      pathname === '/business-owner/live' ||
      pathname === '/business-owner/live/' ||
      (currentUser?.role === 'business_owner' &&
        (pathname.endsWith('/operations/live') || pathname.endsWith('/live')))
    ) {
      return currentUser?.authSource === 'firebase'
        ? 'Assigned Cash Pickup'
        : 'Live Operations - Customer Requests';
    }

    if (
      pathname === '/business-owner/communication/notifications' ||
      pathname === '/business-owner/notifications' ||
      pathname === '/super-admin/configuration/notifications' ||
      pathname === '/super-admin/notifications' ||
      pathname === '/notifications'
    ) {
      return 'Notifications';
    }

    if (
      pathname.includes('/communication/chat-report/') ||
      pathname.includes('/chat-report/')
    ) {
      return currentUser?.role === 'business_owner' &&
        currentUser.authSource === 'firebase'
        ? 'Cash Pickup Conversation'
        : 'Chat Details';
    }

    if (
      pathname === '/business-owner/communication/chat-report' ||
      pathname === '/business-owner/chat-report' ||
      pathname.endsWith('/communication/chat-report') ||
      pathname.endsWith('/chat-report')
    ) {
      return currentUser?.role === 'business_owner' &&
        currentUser.authSource === 'firebase'
        ? 'Cash Pickup Conversations'
        : 'Chat Report';
    }

    if (
      pathname === '/super-admin/dashboard' ||
      pathname === '/business-owner/dashboard' ||
      pathname === '/'
    ) {
      return 'Dashboard';
    }

    if (
      pathname.includes('/business-onboarding/') &&
      pathname.includes('/tablet-onboarding')
    ) {
      return 'Tablet Physical Onboarding';
    }

    if (
      pathname.startsWith('/super-admin/people/business-onboarding/') ||
      pathname.startsWith('/business-onboarding/')
    ) {
      return 'Onboarding Application Details';
    }

    if (
      pathname === '/super-admin/people/business-onboarding' ||
      pathname === '/business-onboarding'
    ) {
      return 'Business Onboarding';
    }

    if (
      pathname === '/super-admin/people/businesses' ||
      pathname === '/super-admin/businesses' ||
      pathname === '/tellerbud-admin/businesses'
    ) {
      return 'All Businesses';
    }

    if (
      pathname.startsWith('/super-admin/people/businesses/') ||
      pathname.startsWith('/super-admin/businesses/') ||
      pathname.includes('/businesses/')
    ) {
      return 'Business Details';
    }

    if (
      pathname.startsWith('/super-admin/people/customers/') ||
      pathname.startsWith('/super-admin/customers/')
    ) {
      return 'Customer Profile';
    }

    if (
      pathname === '/super-admin/people/customers' ||
      pathname === '/super-admin/customers'
    ) {
      return 'Customers';
    }

    if (
      pathname === '/super-admin/wallets/credit-customer-wallet' ||
      pathname.endsWith('/wallets/credit-customer-wallet')
    ) {
      return 'Credit Customer Wallet';
    }

    if (
      pathname.includes('/wallets/customers/') &&
      pathname !== '/super-admin/wallets/customers'
    ) {
      return 'Wallet';
    }

    if (
      pathname === '/super-admin/wallets/customers' ||
      pathname.endsWith('/wallets/customers')
    ) {
      return 'Customer Wallets';
    }

    if (
      pathname.includes('/wallets/customer-withdrawals/') &&
      pathname !== '/super-admin/wallets/customer-withdrawals'
    ) {
      return 'Withdrawal Details';
    }

    if (
      pathname === '/super-admin/wallets/customer-withdrawals' ||
      pathname === '/wallets/customer-withdrawals' ||
      pathname.endsWith('/wallets/customer-withdrawals')
    ) {
      return 'Customer Withdrawals';
    }

    if (
      pathname.startsWith('/super-admin/wallets/business-agent/') &&
      pathname !== '/super-admin/wallets/business-agent'
    ) {
      return 'Business Wallet';
    }

    if (
      pathname.startsWith('/business-global-wallets/') ||
      pathname.startsWith('/super-admin/business-global-wallets/')
    ) {
      return 'Business Global Wallet Details';
    }

    if (
      pathname === '/business-global-wallets' ||
      pathname === '/super-admin/business-global-wallets' ||
      pathname === '/super-admin/wallets/business-agent' ||
      pathname.endsWith('/wallets/business-agent')
    ) {
      return 'Business Global Wallets';
    }

    if (
      pathname.includes('/wallets/add-funds/') ||
      pathname.includes('/wallets/funding/') ||
      pathname.includes('/wallet-funding/')
    ) {
      return 'Wallet Funding Details';
    }

    if (
      pathname === '/super-admin/wallets/add-funds' ||
      pathname === '/super-admin/wallets/funding' ||
      pathname === '/super-admin/wallet-funding' ||
      pathname.endsWith('/wallets/add-funds') ||
      pathname.endsWith('/wallets/funding') ||
      pathname.endsWith('/wallet-funding')
    ) {
      return 'Wallet Funding';
    }

    if (pathname.includes('/walk-in-transactions/')) {
      return 'Walk-In Activity Detail';
    }

    if (pathname.includes('/mobile-money-transactions/')) {
      return 'Mobile Money Transaction Details';
    }

    if (
      pathname.endsWith('/mobile-money-transactions') ||
      pathname.endsWith('/walk-in-transactions')
    ) {
      return currentUser?.authSource === 'firebase' &&
        pathname.endsWith('/walk-in-transactions')
        ? 'Agent-Reported Walk-In Activity'
        : 'Mobile Money Transactions';
    }

    if (
      (pathname.includes('/operations/cash-float-requests/') ||
        pathname.includes('/cash-float-requests/')) &&
      !pathname.endsWith('/cash-float-requests')
    ) {
      return 'Cash / Float Request Details';
    }

    if (
      (pathname.includes('/operations/agent-to-agent-liquidity/') ||
        pathname.includes('/agent-to-agent-liquidity/')) &&
      !pathname.endsWith('/agent-to-agent-liquidity')
    ) {
      return 'Agent-to-Agent Liquidity Details';
    }

    if (
      pathname.includes('/attendance-end-of-day/attendance/') ||
      pathname.includes('/people/attendance/attendance/')
    ) {
      return 'Attendance Details';
    }

    if (
      pathname.includes('/attendance-end-of-day/end-of-day/') ||
      pathname.includes('/people/attendance/end-of-day/')
    ) {
      return 'End-of-Day Details';
    }

    if (
      pathname.includes('/attendance-end-of-day/declarations/') ||
      pathname.includes('/people/attendance/declarations/')
    ) {
      return 'Cash declaration';
    }

    if (
      pathname === '/business-owner/attendance-end-of-day' ||
      pathname === '/business-owner/people/attendance' ||
      pathname === '/attendance-end-of-day' ||
      pathname === '/people/attendance' ||
      pathname.endsWith('/attendance-end-of-day') ||
      pathname.endsWith('/people/attendance')
    ) {
      return 'Attendance & End-of-Day';
    }

    if (
      pathname === '/business-owner/business-profile/edit' ||
      pathname === '/business-owner/people/business-profile/edit'
    ) {
      return 'Edit Business Profile';
    }

    if (
      pathname === '/business-owner/business-profile' ||
      pathname === '/business-owner/people/business-profile'
    ) {
      return 'Business Profile';
    }

    if (
      pathname.startsWith('/business-owner/organization/devices/') &&
      pathname !== '/business-owner/organization/devices'
    ) {
      return 'Device Details';
    }

    if (
      pathname.includes('/global-wallet/add-funds') ||
      pathname.includes('/wallets/global-wallet/add-funds')
    ) {
      return 'Add Funds';
    }

    if (
      pathname.includes('/global-wallet/request-withdrawal') ||
      pathname.includes('/wallets/global-wallet/request-withdrawal')
    ) {
      return 'Request Withdrawal';
    }

    if (
      pathname === '/business-owner/wallets/global-wallet' ||
      pathname === '/business-owner/global-wallet' ||
      pathname === '/business-owner/wallets/business-agent'
    ) {
      return 'Global Wallet';
    }

    if (
      pathname.startsWith('/wallet-ledger/') ||
      pathname.includes('/wallets/ledger/')
    ) {
      return 'Ledger Entry Details';
    }

    if (
      pathname === '/super-admin/wallets/ledger' ||
      pathname === '/super-admin/wallet-ledger' ||
      pathname === '/wallet-ledger' ||
      pathname === '/wallets/ledger' ||
      pathname.endsWith('/wallets/ledger') ||
      pathname.endsWith('/wallet-ledger') ||
      pathname === '/business-owner/wallets/ledger' ||
      pathname === '/business-owner/ledger'
    ) {
      return 'Wallet Ledger';
    }

    if (
      pathname.includes('/wallets/reconciliation/') ||
      pathname.startsWith('/api-ledger-reconciliation/')
    ) {
      return 'Reconciliation Details';
    }

    if (
      pathname === '/super-admin/wallets/reconciliation' ||
      pathname === '/api-ledger-reconciliation' ||
      pathname.endsWith('/wallets/reconciliation') ||
      pathname.endsWith('/api-ledger-reconciliation')
    ) {
      return 'API & Ledger Reconciliation';
    }

    if (
      pathname === '/super-admin/transactions/all' ||
      pathname === '/business-owner/transactions/all' ||
      pathname === '/transactions/all' ||
      pathname === '/transactions' ||
      pathname.endsWith('/transactions/all')
    ) {
      return 'All Transactions';
    }

    if (
      (pathname.startsWith('/transactions/') && pathname !== '/transactions/all') ||
      (pathname.startsWith('/super-admin/transactions/') &&
        pathname !== '/super-admin/transactions/all' &&
        !pathname.includes('/transactions/commissions')) ||
      pathname.includes('/transactions/all/')
    ) {
      return 'Transaction Details';
    }

    if (
      pathname === '/super-admin/transactions/commissions' ||
      pathname === '/business-owner/transactions/commissions' ||
      pathname === '/charges-commissions' ||
      pathname.endsWith('/transactions/commissions') ||
      pathname.endsWith('/transactions/charges-commissions') ||
      pathname.endsWith('/charges-commissions') ||
      pathname.endsWith('/charges-revenue') ||
      pathname.endsWith('/transactions/charges-revenue')
    ) {
      return 'Charges & Revenue';
    }

    if (
      pathname.startsWith('/charges-commissions/') ||
      pathname.startsWith('/charges-revenue/') ||
      pathname.includes('/transactions/commissions/') ||
      pathname.includes('/transactions/charges-revenue/')
    ) {
      if (pathname.includes('/business/')) {
        return 'Business Charges & Revenue Details';
      }
      if (pathname.includes('/agents/')) {
        return 'Agent Revenue Details';
      }
      const seg = pathname.split('/').filter(Boolean).pop() || '';
      if (seg.toUpperCase().includes('COM')) {
        return 'Commission Details';
      }
      return 'Charge Details';
    }

    if (
      pathname === '/super-admin/configuration/vendor-eligibility' ||
      pathname === '/configuration/vendor-eligibility' ||
      pathname === '/vendor-eligibility'
    ) {
      return 'Vendor Eligibility';
    }

    if (
      pathname === '/super-admin/configuration/service-modes' ||
      pathname === '/configuration/service-modes' ||
      pathname === '/service-modes'
    ) {
      return 'Service Modes';
    }

    if (
      pathname.startsWith('/super-admin/configuration/service-modes/') ||
      pathname.startsWith('/configuration/service-modes/') ||
      pathname.startsWith('/service-modes/')
    ) {
      return 'Service Mode Details';
    }

    if (
      pathname === '/super-admin/configuration/vendors' ||
      pathname === '/configuration/vendors' ||
      pathname === '/vendors' ||
      pathname.endsWith('/configuration/vendors')
    ) {
      return 'Vendors';
    }

    if (
      pathname.startsWith('/super-admin/configuration/vendors/') ||
      pathname.startsWith('/configuration/vendors/') ||
      pathname.startsWith('/vendors/')
    ) {
      return 'Vendor Details';
    }

    if (
      pathname.startsWith('/notifications/') ||
      pathname.startsWith('/super-admin/notifications/') ||
      pathname.startsWith('/super-admin/configuration/notifications/') ||
      (pathname.includes('/notifications/') && pathname.split('/notifications/')[1]?.length > 0)
    ) {
      return 'Notification Details';
    }

    if (
      pathname === '/super-admin/configuration/revenue-split' ||
      pathname === '/super-admin/configuration/revenue-split-settings' ||
      pathname === '/configuration/revenue-split' ||
      pathname === '/configuration/revenue-split-settings' ||
      pathname === '/revenue-split' ||
      pathname === '/revenue-split-settings' ||
      pathname.endsWith('/configuration/revenue-split')
    ) {
      return currentUser?.role === 'super_admin' &&
        currentUser?.authSource === 'firebase'
        ? 'Cash Pickup Fee Configuration'
        : 'Revenue Split Settings';
    }

    if (
      pathname === '/notifications' ||
      pathname === '/super-admin/notifications' ||
      pathname === '/super-admin/configuration/notifications' ||
      pathname.endsWith('/notifications')
    ) {
      return 'Notifications';
    }

    if (
      pathname === '/super-admin/configuration/settings' ||
      pathname === '/configuration/settings' ||
      pathname === '/settings' ||
      pathname.endsWith('/configuration/settings')
    ) {
      return 'System Settings';
    }

    for (const group of navigationConfig) {
      for (const item of group.items) {
        if (item.path === pathname) {
          return item.label;
        }
      }
    }

    // Fallback based on route segments
    const segment = pathname.split('/').filter(Boolean).pop();
    if (!segment) return 'Dashboard';
    return segment
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  };

  const handleMarkNotificationRead = async (id: string) => {
    if (liveOwnerSession) {
      await handleOwnerRow(id);
      return;
    }
    if (liveBaSession) {
      try {
        const result = await markBusinessAdminNotificationRead({
          notificationId: id,
        });
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === id ? { ...n, read: true, timestamp: n.timestamp } : n
          )
        );
        void result;
      } catch (e) {
        console.error('Failed to mark BA notification read:', e);
      }
      return;
    }
    if (liveSaSession) {
      try {
        await markSuperAdminNotificationRead({ notificationId: id });
        await refreshSaUnreadCount();
      } catch (e) {
        setSaCountError(mapSuperAdminNotificationsError(e).message);
      }
      return;
    }
    await adminService.markNotificationAsRead(id, currentUser);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllNotificationsRead = async () => {
    if (liveOwnerSession) {
      await handleOwnerMarkAll();
      return;
    }
    if (liveBaSession || liveSaSession) return;
    await adminService.markAllNotificationsAsRead(
      currentUser?.role === 'business_owner'
        ? currentUser.businessName
        : undefined,
      currentUser
    );
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const isBOMobileMoneyListing =
    location.pathname === '/business-owner/mobile-money-transactions' ||
    location.pathname === '/business-owner/mobile-money-transactions/' ||
    (currentUser?.role === 'business_owner' &&
      location.pathname.endsWith('/mobile-money-transactions'));

  const isBOAgentLiquidityListing =
    location.pathname === '/business-owner/operations/agent-to-agent-liquidity' ||
    location.pathname === '/business-owner/operations/agent-to-agent-liquidity/' ||
    location.pathname === '/business-owner/agent-to-agent-liquidity' ||
    location.pathname === '/business-owner/agent-to-agent-liquidity/' ||
    (currentUser?.role === 'business_owner' &&
      location.pathname.endsWith('/agent-to-agent-liquidity'));

  const isBOCashFloatListing =
    (location.pathname === '/business-owner/operations/cash-float-requests' ||
      location.pathname === '/business-owner/operations/cash-float-requests/' ||
      location.pathname === '/business-owner/cash-float-requests' ||
      location.pathname === '/business-owner/cash-float-requests/' ||
      (currentUser?.role === 'business_owner' &&
        location.pathname.endsWith('/cash-float-requests'))) &&
    !location.pathname.includes('/cash-float-requests/TB-') &&
    !location.pathname.includes('/cash-float-requests/CFR-');

  const isBOAllTransactionsListing =
    (location.pathname === '/business-owner/transactions/all' ||
      location.pathname === '/business-owner/transactions/all/' ||
      location.pathname === '/business-owner/all-transactions' ||
      location.pathname === '/business-owner/all-transactions/' ||
      location.pathname === '/business-owner/operations/all-transactions' ||
      location.pathname === '/business-owner/operations/all-transactions/' ||
      location.pathname === '/transactions/all' ||
      location.pathname === '/transactions' ||
      (currentUser?.role === 'business_owner' &&
        (location.pathname.endsWith('/all-transactions') || location.pathname.endsWith('/transactions/all')))) &&
    !location.pathname.includes('/transactions/all/TX-') &&
    !location.pathname.includes('/transactions/TX-');

  const isBOLiveOperationsListing =
    location.pathname === '/business-owner/operations/live' ||
    location.pathname === '/business-owner/operations/live/' ||
    location.pathname === '/business-owner/live' ||
    location.pathname === '/business-owner/live/' ||
    (currentUser?.role === 'business_owner' &&
      location.pathname.endsWith('/operations/live'));

  const isBOAttendanceListing =
    (location.pathname === '/business-owner/attendance-end-of-day' ||
      location.pathname === '/business-owner/attendance-end-of-day/' ||
      location.pathname === '/business-owner/people/attendance' ||
      location.pathname === '/business-owner/people/attendance/' ||
      location.pathname === '/attendance-end-of-day' ||
      location.pathname === '/people/attendance' ||
      (currentUser?.role === 'business_owner' &&
        (location.pathname.endsWith('/attendance-end-of-day') ||
          location.pathname.endsWith('/people/attendance')))) &&
    !location.pathname.includes('/attendance-end-of-day/attendance/') &&
    !location.pathname.includes('/attendance-end-of-day/end-of-day/') &&
    !location.pathname.includes('/people/attendance/attendance/') &&
    !location.pathname.includes('/people/attendance/end-of-day/');

  const isBODeviceManagementListing =
    location.pathname === '/business-owner/organization/devices' ||
    location.pathname === '/business-owner/organization/devices/' ||
    location.pathname === '/business-owner/devices' ||
    location.pathname === '/business-owner/devices/' ||
    location.pathname === '/business-owner/organization/hardware-terminals' ||
    location.pathname === '/business-owner/hardware-terminals' ||
    location.pathname.endsWith('/organization/devices') ||
    location.pathname.endsWith('/devices');

  const isBOBalanceAdjustmentsListing =
    location.pathname === '/business-owner/organization/balance-adjustments' ||
    location.pathname === '/business-owner/organization/balance-adjustments/' ||
    location.pathname === '/business-owner/balance-adjustments' ||
    location.pathname === '/business-owner/balance-adjustments/' ||
    location.pathname.endsWith('/organization/balance-adjustments') ||
    location.pathname.endsWith('/balance-adjustments');

  const isBOUsersRolesListing =
    location.pathname === '/business-owner/organization/users' ||
    location.pathname === '/business-owner/organization/users/' ||
    location.pathname === '/business-owner/organization/users-roles' ||
    location.pathname === '/business-owner/organization/users-roles/' ||
    location.pathname === '/business-owner/users' ||
    location.pathname === '/business-owner/users/' ||
    location.pathname.endsWith('/organization/users') ||
    location.pathname.endsWith('/organization/users-roles') ||
    location.pathname.endsWith('/users-roles');

  const isBOGlobalWalletListing =
    location.pathname === '/business-owner/wallets/global-wallet' ||
    location.pathname === '/business-owner/wallets/global-wallet/' ||
    location.pathname === '/business-owner/global-wallet' ||
    location.pathname === '/business-owner/global-wallet/' ||
    location.pathname.endsWith('/wallets/global-wallet') ||
    location.pathname.endsWith('/global-wallet');

  const isBOAgentsListing =
    (location.pathname === '/business-owner/agents' ||
      location.pathname === '/business-owner/agents/' ||
      location.pathname === '/business-owner/people/agents' ||
      location.pathname === '/business-owner/people/agents/' ||
      location.pathname === '/agents' ||
      (currentUser?.role === 'business_owner' &&
        (location.pathname.endsWith('/agents') ||
          location.pathname.endsWith('/people/agents')))) &&
    !location.pathname.includes('/agents/') &&
    !location.pathname.includes('/people/agents/');

  const isBOWalletLedgerListing =
    (location.pathname === '/business-owner/wallets/ledger' ||
      location.pathname === '/business-owner/wallets/ledger/' ||
      location.pathname === '/business-owner/ledger' ||
      location.pathname === '/business-owner/ledger/' ||
      location.pathname === '/super-admin/wallets/ledger' ||
      location.pathname === '/super-admin/wallets/ledger/' ||
      location.pathname === '/super-admin/wallet-ledger' ||
      location.pathname === '/super-admin/wallet-ledger/' ||
      location.pathname === '/wallet-ledger' ||
      location.pathname === '/wallet-ledger/' ||
      location.pathname.endsWith('/wallets/ledger') ||
      location.pathname.endsWith('/wallet-ledger')) &&
    !location.pathname.includes('/wallets/ledger/') &&
    !location.pathname.includes('/wallet-ledger/');

  const isBOChargesCommissionsListing =
    (location.pathname === '/business-owner/transactions/charges-commissions' ||
      location.pathname === '/business-owner/transactions/charges-commissions/' ||
      location.pathname === '/business-owner/charges-commissions' ||
      location.pathname === '/business-owner/charges-commissions/' ||
      location.pathname === '/business-owner/transactions/charges-revenue' ||
      location.pathname === '/business-owner/transactions/charges-revenue/' ||
      location.pathname === '/business-owner/charges-revenue' ||
      location.pathname === '/business-owner/charges-revenue/' ||
      location.pathname === '/business-owner/transactions/commissions' ||
      location.pathname === '/business-owner/transactions/commissions/' ||
      location.pathname === '/super-admin/transactions/charges-commissions' ||
      location.pathname === '/super-admin/transactions/charges-commissions/' ||
      location.pathname === '/super-admin/charges-commissions' ||
      location.pathname === '/super-admin/charges-commissions/' ||
      location.pathname === '/super-admin/transactions/charges-revenue' ||
      location.pathname === '/super-admin/transactions/charges-revenue/' ||
      location.pathname === '/super-admin/charges-revenue' ||
      location.pathname === '/super-admin/charges-revenue/' ||
      location.pathname === '/charges-commissions' ||
      location.pathname === '/charges-revenue' ||
      location.pathname.endsWith('/transactions/charges-commissions') ||
      location.pathname.endsWith('/charges-commissions') ||
      location.pathname.endsWith('/transactions/charges-revenue') ||
      location.pathname.endsWith('/charges-revenue')) &&
    !location.pathname.includes('/charges-commissions/agents/') &&
    !location.pathname.includes('/charges-revenue/agents/') &&
    !location.pathname.includes('/commissions/agents/') &&
    !location.pathname.includes('/charges-commissions/') &&
    !location.pathname.includes('/charges-revenue/') &&
    !location.pathname.includes('/commissions/');

  const isBONotificationsListing =
    (location.pathname === '/business-owner/communication/notifications' ||
      location.pathname === '/business-owner/communication/notifications/' ||
      location.pathname === '/business-owner/notifications' ||
      location.pathname === '/business-owner/notifications/' ||
      location.pathname === '/super-admin/configuration/notifications' ||
      location.pathname === '/super-admin/configuration/notifications/' ||
      location.pathname === '/super-admin/notifications' ||
      location.pathname === '/super-admin/notifications/' ||
      location.pathname === '/notifications' ||
      location.pathname === '/notifications/' ||
      location.pathname.endsWith('/communication/notifications') ||
      location.pathname.endsWith('/configuration/notifications') ||
      location.pathname.endsWith('/notifications')) &&
    !location.pathname.includes('/communication/notifications/') &&
    !location.pathname.includes('/configuration/notifications/') &&
    !location.pathname.includes('/notifications/');

  const isServiceModesListing =
    (location.pathname === '/super-admin/configuration/service-modes' ||
      location.pathname === '/super-admin/configuration/service-modes/' ||
      location.pathname === '/configuration/service-modes' ||
      location.pathname === '/configuration/service-modes/' ||
      location.pathname === '/service-modes' ||
      location.pathname === '/service-modes/' ||
      location.pathname.endsWith('/configuration/service-modes') ||
      location.pathname.endsWith('/service-modes')) &&
    !location.pathname.includes('/service-modes/TB-') &&
    !location.pathname.includes('/configuration/service-modes/TB-');

  const isVendorsListing =
    (location.pathname === '/super-admin/configuration/vendors' ||
      location.pathname === '/super-admin/configuration/vendors/' ||
      location.pathname === '/configuration/vendors' ||
      location.pathname === '/configuration/vendors/' ||
      location.pathname === '/vendors' ||
      location.pathname === '/vendors/' ||
      location.pathname.endsWith('/configuration/vendors') ||
      location.pathname.endsWith('/vendors')) &&
    !location.pathname.includes('/vendors/TB-') &&
    !location.pathname.includes('/configuration/vendors/TB-');

  const isCustomerRequestsListing =
    location.pathname === '/super-admin/operations/requests' ||
    location.pathname === '/super-admin/operations/requests/' ||
    location.pathname === '/super-admin/operations/customer-requests' ||
    location.pathname === '/super-admin/customer-requests' ||
    location.pathname === '/operations/requests' ||
    location.pathname === '/customer-requests' ||
    location.pathname.endsWith('/operations/requests') ||
    location.pathname.endsWith('/customer-requests');

  const isAgentLiquidityListing =
    (location.pathname === '/super-admin/operations/agent-to-agent-liquidity' ||
      location.pathname === '/super-admin/operations/agent-to-agent-liquidity/' ||
      location.pathname === '/super-admin/operations/agent-liquidity' ||
      location.pathname === '/super-admin/agent-to-agent-liquidity' ||
      location.pathname === '/business-owner/operations/agent-to-agent-liquidity' ||
      location.pathname === '/business-owner/agent-to-agent-liquidity' ||
      location.pathname === '/operations/agent-to-agent-liquidity' ||
      location.pathname === '/agent-to-agent-liquidity' ||
      location.pathname.endsWith('/operations/agent-to-agent-liquidity') ||
      location.pathname.endsWith('/agent-to-agent-liquidity')) &&
    !location.pathname.match(/\/operations\/agent-to-agent-liquidity\/[^/]+$/) &&
    !location.pathname.match(/\/agent-to-agent-liquidity\/[^/]+$/);

  const isBusinessOnboardingListing =
    (location.pathname === '/super-admin/people/business-onboarding' ||
      location.pathname === '/super-admin/people/business-onboarding/' ||
      location.pathname === '/business-onboarding' ||
      location.pathname === '/business-onboarding/' ||
      location.pathname.endsWith('/people/business-onboarding') ||
      location.pathname.endsWith('/business-onboarding')) &&
    !location.pathname.includes('/people/business-onboarding/') &&
    !location.pathname.includes('/business-onboarding/');

  const isCustomerWalletsListing =
    (location.pathname === '/super-admin/wallets/customers' ||
      location.pathname === '/super-admin/wallets/customers/' ||
      location.pathname === '/super-admin/customer-wallets' ||
      location.pathname === '/super-admin/customer-wallets/' ||
      location.pathname === '/wallets/customers' ||
      location.pathname === '/wallets/customers/' ||
      location.pathname === '/customer-wallets' ||
      location.pathname === '/customer-wallets/' ||
      location.pathname.endsWith('/wallets/customers') ||
      location.pathname.endsWith('/customer-wallets')) &&
    !location.pathname.includes('/wallets/customers/') &&
    !location.pathname.includes('/customer-wallets/');

  const isWalletFundingListing =
    (location.pathname === '/super-admin/wallets/add-funds' ||
      location.pathname === '/super-admin/wallets/add-funds/' ||
      location.pathname === '/super-admin/wallets/funding' ||
      location.pathname === '/super-admin/wallets/funding/' ||
      location.pathname === '/super-admin/wallet-funding' ||
      location.pathname === '/super-admin/wallet-funding/' ||
      location.pathname === '/wallet-funding' ||
      location.pathname === '/wallet-funding/' ||
      location.pathname.endsWith('/wallets/add-funds') ||
      location.pathname.endsWith('/wallet-funding')) &&
    !location.pathname.includes('/wallets/add-funds/') &&
    !location.pathname.includes('/wallet-funding/');

  const isFrozenLayout =
    isServiceModesListing ||
    isVendorsListing ||
    isCustomerRequestsListing ||
    isAgentLiquidityListing ||
    isBusinessOnboardingListing ||
    isCustomerWalletsListing ||
    isWalletFundingListing ||
    isBOLiveOperationsListing ||
    isBOMobileMoneyListing ||
    isBOAgentLiquidityListing ||
    isBOCashFloatListing ||
    isBOAllTransactionsListing ||
    isBOAttendanceListing ||
    isBODeviceManagementListing ||
    isBOBalanceAdjustmentsListing ||
    isBOUsersRolesListing ||
    isBOGlobalWalletListing ||
    isBOAgentsListing ||
    isBOWalletLedgerListing ||
    isBOChargesCommissionsListing ||
    isBONotificationsListing;


  return (
    <div className="h-screen h-[100dvh] bg-[#FAFAFA] flex flex-row overflow-hidden">
      {/* Sidebar */}
      <AdminSidebar
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        isDesktopCollapsed={isDesktopCollapsed}
      />

      {/* Main Container Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <AdminHeader
          pageTitle={getCurrentPageTitle()}
          onToggleMobileSidebar={() => setIsMobileOpen((prev) => !prev)}
          onToggleDesktopCollapse={() => setIsDesktopCollapsed((prev) => !prev)}
          isDesktopCollapsed={isDesktopCollapsed}
          notifications={liveOwnerSession ? ownerPreview : notifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          suppressNotificationUnreadTotal={liveBaSession}
          liveBaNotifications={liveBaSession}
          liveOwnerNotifications={liveOwnerSession}
          liveSaNotifications={liveSaSession}
          serverUnreadCount={liveSaSession ? saUnreadCount : ownerUnreadCount}
          ownerListLoading={ownerListLoading}
          ownerCountLoading={liveSaSession ? saCountLoading : ownerCountLoading}
          ownerListError={ownerListError}
          ownerCountError={liveSaSession ? saCountError : ownerCountError}
          ownerMarkAllError={ownerMarkAllError}
          ownerMarkAllPending={ownerMarkAllPending}
          ownerMarkAllRetry={Boolean(ownerMarkAllToken)}
          ownerDestinationError={ownerDestinationError}
          ownerRowError={ownerRowError}
        />

        <main
          className={`flex-1 min-h-0 bg-[#FAFAFA] ${
            isFrozenLayout
              ? 'flex flex-col overflow-y-auto md:overflow-hidden'
              : 'overflow-y-auto'
          }`}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};
