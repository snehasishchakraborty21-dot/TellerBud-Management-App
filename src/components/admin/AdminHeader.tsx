import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  Menu,
  Bell,
  Search,
  X,
  Building2,
  Calendar as CalendarIcon,
  Info,
  ArrowLeft,
} from 'lucide-react';
import { NotificationPanel } from './NotificationPanel';
import { ProfileDropdown } from './ProfileDropdown';
import { AdminNotification, AdminUserProfile } from '../../types/admin';
import { useAuth } from '../../context/AuthContext';
import {
  SUPER_ADMIN_NAVIGATION_CONFIG,
  BUSINESS_OWNER_NAVIGATION_CONFIG,
  getNavigationConfigForRole,
} from '../../config/navigation';
import { MobileMoneyDatePicker } from '../mobile-money/MobileMoneyDatePicker';
import { BusinessOwnerDatePicker } from './BusinessOwnerDatePicker';
import { AdminOperationsDatePicker } from './AdminOperationsDatePicker';
import {
  sanitizeDateParam,
  getZambiaTodayString,
  formatHeaderDate,
  isBusinessOwnerDatePage,
} from '../../utils/dateUtils';
import { adminService } from '../../services/mockAdminService';
import { BusinessProfile } from '../../types/businessProfile';
import { isLiveFirebaseBusinessOwnerSession } from '../../auth/liveOwnerSession';
import { getBusinessOwnerBusinessProfile } from '../../services/businessOwnerBusinessProfileService';

interface AdminHeaderProps {
  pageTitle: string;
  onToggleMobileSidebar: () => void;
  onToggleDesktopCollapse?: () => void;
  isDesktopCollapsed?: boolean;
  notifications: AdminNotification[];
  profile?: AdminUserProfile;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onGlobalSearch?: (query: string) => void;
  /** Live BA list has no authoritative unread total — never invent a badge. */
  suppressNotificationUnreadTotal?: boolean;
  /** Live BA preview: mark-read via BA callable; View All / row → BA inbox. */
  liveBaNotifications?: boolean;
  /** Live Owner bell uses the server unread total, not the five-row preview. */
  liveOwnerNotifications?: boolean;
  /** Live Super Admin bell uses getSuperAdminUnreadNotificationCount. */
  liveSaNotifications?: boolean;
  serverUnreadCount?: number | null;
  ownerListLoading?: boolean;
  ownerCountLoading?: boolean;
  ownerListError?: string | null;
  ownerCountError?: string | null;
  ownerMarkAllError?: string | null;
  ownerMarkAllPending?: boolean;
  ownerMarkAllRetry?: boolean;
  ownerDestinationError?: string | null;
  ownerRowError?: string | null;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  pageTitle,
  onToggleMobileSidebar,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onGlobalSearch,
  suppressNotificationUnreadTotal = false,
  liveBaNotifications = false,
  liveOwnerNotifications = false,
  liveSaNotifications = false,
  serverUnreadCount = null,
  ownerListLoading = false,
  ownerCountLoading = false,
  ownerListError = null,
  ownerCountError = null,
  ownerMarkAllError = null,
  ownerMarkAllPending = false,
  ownerMarkAllRetry = false,
  ownerDestinationError = null,
  ownerRowError = null,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentUser } = useAuth();
  const isBusinessOwner = currentUser?.role === 'business_owner';
  const isMobileMoneyListingPage = location.pathname.endsWith(
    '/mobile-money-transactions'
  );
  const isCashPickupWorkspacePage =
    location.pathname.includes('/cash-pickup-providers') ||
    location.pathname.includes('/booth-receiving-numbers') ||
    location.pathname.includes('/receiving-numbers') ||
    location.pathname.includes('/transaction-verification');

  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);

  const liveOwnerHeader = isLiveFirebaseBusinessOwnerSession(currentUser);
  const ownerHeaderSessionKey = `${currentUser?.uid || ''}|${currentUser?.businessId || ''}|${currentUser?.authSource || ''}`;
  const ownerHeaderSessionKeyRef = useRef(ownerHeaderSessionKey);
  ownerHeaderSessionKeyRef.current = ownerHeaderSessionKey;
  const ownerHeaderRequestIdRef = useRef(0);

  useEffect(() => {
    if (!isBusinessOwner) return;
    let isMounted = true;
    const requestId = ++ownerHeaderRequestIdRef.current;
    const keyAtStart = ownerHeaderSessionKeyRef.current;

    const loadProfile = async () => {
      try {
        if (liveOwnerHeader) {
          // Live Owner: never call mock getBusinessProfile (would default to BIZ-LUS-001).
          const { profile } = await getBusinessOwnerBusinessProfile();
          if (
            !isMounted ||
            requestId !== ownerHeaderRequestIdRef.current ||
            keyAtStart !== ownerHeaderSessionKeyRef.current
          ) {
            return;
          }
          setBusinessProfile({
            businessId: profile.businessId,
            businessName: profile.businessName,
            ownerName: profile.ownerName || currentUser?.fullName || '',
            logoUrl: profile.logoUrl || undefined,
          } as BusinessProfile);
          setLogoLoadFailed(false);
          return;
        }

        const businessId = currentUser?.businessId || 'BIZ-LUS-001';
        const p = await adminService.getBusinessProfile(businessId, {
          role: currentUser?.role,
          authSource: currentUser?.authSource,
        });
        if (isMounted && p) {
          setBusinessProfile(p);
          setLogoLoadFailed(false);
        }
      } catch (e) {
        if (
          isMounted &&
          requestId === ownerHeaderRequestIdRef.current &&
          keyAtStart === ownerHeaderSessionKeyRef.current
        ) {
          // Live: keep session identity only — never paint mock agency defaults.
          setBusinessProfile(null);
        }
        console.error('Failed to load business profile for header:', e);
      }
    };

    void loadProfile();
    if (liveOwnerHeader) {
      return () => {
        isMounted = false;
      };
    }
    const unsubscribe = adminService.subscribe(loadProfile);
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [
    isBusinessOwner,
    liveOwnerHeader,
    ownerHeaderSessionKey,
    currentUser?.businessId,
    currentUser?.role,
    currentUser?.authSource,
    currentUser?.fullName,
  ]);

  const businessName =
    businessProfile?.businessName ||
    currentUser?.businessName ||
    (liveOwnerHeader ? 'Business' : 'Lusaka Central Express Agency');

  const ownerName =
    currentUser?.fullName ||
    businessProfile?.ownerName ||
    (liveOwnerHeader ? 'Business Owner' : 'Chileshe Mwamba');

  const logoUrl = businessProfile?.logoUrl;

  const isMobileMoneyPage =
    location.pathname.includes('/mobile-money-transactions') ||
    location.pathname.includes('/walk-in-transactions');

  const isChargesRevenuePage =
    location.pathname.includes('/commissions') ||
    location.pathname.includes('/charges-revenue') ||
    location.pathname.includes('/charges-commissions');

  const isCustomerRequestsPage =
    location.pathname === '/super-admin/operations/requests' ||
    location.pathname === '/super-admin/operations/requests/' ||
    location.pathname === '/super-admin/operations/customer-requests' ||
    location.pathname === '/super-admin/customer-requests' ||
    location.pathname === '/operations/requests' ||
    location.pathname === '/customer-requests' ||
    location.pathname.endsWith('/operations/requests') ||
    location.pathname.endsWith('/customer-requests');

  const isAgentLiquidityPage =
    (location.pathname === '/super-admin/operations/agent-to-agent-liquidity' ||
      location.pathname === '/super-admin/operations/agent-to-agent-liquidity/' ||
      location.pathname === '/super-admin/operations/agent-liquidity' ||
      location.pathname === '/super-admin/agent-to-agent-liquidity' ||
      location.pathname === '/operations/agent-to-agent-liquidity' ||
      location.pathname === '/agent-to-agent-liquidity' ||
      location.pathname.endsWith('/operations/agent-to-agent-liquidity') ||
      location.pathname.endsWith('/agent-to-agent-liquidity')) &&
    !location.pathname.match(/\/operations\/agent-to-agent-liquidity\/[^/]+$/) &&
    !location.pathname.match(/\/agent-to-agent-liquidity\/[^/]+$/);

  const isOperationsDatePage = isCustomerRequestsPage || isAgentLiquidityPage || isChargesRevenuePage;

  const isAllBusinessesPage =
    (location.pathname === '/super-admin/people/businesses' ||
      location.pathname === '/super-admin/businesses' ||
      location.pathname === '/tellerbud-admin/businesses' ||
      location.pathname === '/businesses') &&
    !location.pathname.includes('/businesses/');

  const currentDateParam = searchParams.get('date');
  const validDate = sanitizeDateParam(currentDateParam);

  const fromParam = searchParams.get('from');
  const toParam = searchParams.get('to');

  const handleDateChange = (newDate: string) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('date', newDate);
    setSearchParams(nextParams, { replace: true });
  };

  const handleOperationsDateChange = (newDate: string) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('from', newDate);
    nextParams.set('to', newDate);
    setSearchParams(nextParams, { replace: true });
  };
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(() => {
    if (
      (location.pathname === '/super-admin/people/businesses' ||
        location.pathname === '/super-admin/businesses' ||
        location.pathname === '/tellerbud-admin/businesses' ||
        location.pathname === '/businesses') &&
      !location.pathname.includes('/businesses/')
    ) {
      return searchParams.get('search') || '';
    }
    return '';
  });
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState<string | null>(null);
  const accountTriggerRef = React.useRef<HTMLButtonElement>(null);
  const searchDebounceRef = React.useRef<NodeJS.Timeout | null>(null);

  // Sync search query state with URL when navigating to/from All Businesses page
  useEffect(() => {
    if (isAllBusinessesPage) {
      setSearchQuery(searchParams.get('search') || '');
    }
  }, [isAllBusinessesPage, searchParams]);

  const previewUnreadCount = notifications.filter((n) => !n.read).length;
  const unreadNotificationsCount = suppressNotificationUnreadTotal
    ? 0
    : previewUnreadCount;
  const usesServerUnreadCount = liveOwnerNotifications || liveSaNotifications;
  const serverBadgeCount =
    usesServerUnreadCount && typeof serverUnreadCount === 'number'
      ? serverUnreadCount
      : null;
  const notificationBellLabel = usesServerUnreadCount
    ? ownerCountLoading && serverUnreadCount === null
      ? 'Notifications, loading unread count'
      : serverUnreadCount === null
        ? 'Notifications, unread count unavailable'
        : `Notifications, ${serverUnreadCount} unread`
    : `Notifications, ${unreadNotificationsCount} unread`;
  const showNotificationBadge = usesServerUnreadCount
    ? serverBadgeCount !== null && serverBadgeCount > 0
    : unreadNotificationsCount > 0;
  const notificationBadgeValue = usesServerUnreadCount
    ? serverBadgeCount || 0
    : unreadNotificationsCount;
  const notificationPanelProps = {
    notifications,
    onMarkAsRead: onMarkNotificationRead,
    onMarkAllAsRead: onMarkAllNotificationsRead,
    suppressUnreadTotal: suppressNotificationUnreadTotal,
    liveBaMode: liveBaNotifications,
    liveOwnerMode: liveOwnerNotifications,
    liveSaMode: liveSaNotifications,
    serverUnreadCount,
    ownerListLoading,
    ownerCountLoading,
    ownerListError,
    ownerCountError,
    ownerMarkAllError,
    ownerMarkAllPending,
    ownerMarkAllRetry,
    ownerDestinationError,
    ownerRowError,
  };

  const searchResults = useMemo(() => {
    if (isAllBusinessesPage || !searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    const config =
      currentUser?.role === 'business_owner'
        ? BUSINESS_OWNER_NAVIGATION_CONFIG
        : currentUser?.role === 'super_admin'
          ? getNavigationConfigForRole(
              currentUser.role,
              undefined,
              currentUser.authSource
            )
          : SUPER_ADMIN_NAVIGATION_CONFIG;

    const results: { id: string; label: string; path: string; groupTitle: string }[] = [];
    config.forEach((group) => {
      group.items.forEach((item) => {
        if (
          item.label.toLowerCase().includes(q) ||
          group.title.toLowerCase().includes(q)
        ) {
          results.push({
            id: item.id,
            label: item.label,
            path: item.path,
            groupTitle: group.title,
          });
        }
      });
    });
    return results;
  }, [
    searchQuery,
    currentUser?.role,
    currentUser?.authSource,
    isAllBusinessesPage,
  ]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);

    if (isAllBusinessesPage) {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = setTimeout(() => {
        const nextParams = new URLSearchParams(searchParams);
        const trimmed = val.trim();
        if (trimmed) {
          nextParams.set('search', trimmed);
        } else {
          nextParams.delete('search');
        }
        setSearchParams(nextParams, { replace: true });
      }, 150);
    } else {
      setIsSearchDropdownOpen(true);
      if (onGlobalSearch) {
        onGlobalSearch(val);
      }
    }
  };

  const handleClearSearch = () => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    setSearchQuery('');
    setIsSearchDropdownOpen(false);
    if (isAllBusinessesPage) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('search');
      setSearchParams(nextParams, { replace: true });
    } else if (onGlobalSearch) {
      onGlobalSearch('');
    }
  };

  const handleProfileDropdownAction = (
    action: 'profile' | 'signout' | 'change-passcode'
  ) => {
    if (action === 'profile') {
      setShowFeedbackModal(
        `${currentUser?.roleLabel || 'User'} profile settings. Managed through TellerBud Security Portal.`
      );
    }
  };

  return (
    <>
      <header className={`sticky top-0 z-30 bg-white border-b border-gray-100 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 flex-shrink-0 overflow-x-hidden ${
        isCashPickupWorkspacePage ? 'min-h-16 h-auto py-2' : 'h-16'
      }`}>
        {/* Left Side: Menu Trigger & Page Heading */}
        <div
          className={`flex items-center gap-2 sm:gap-3 min-w-0 ${
            isMobileMoneyListingPage ? 'shrink-0' : 'shrink'
          }`}
        >
          <button
            onClick={onToggleMobileSidebar}
            className="lg:hidden p-1.5 text-gray-500 hover:text-[#102025] hover:bg-gray-100 rounded-lg transition-colors focus-visible:ring-1 focus-visible:ring-[#0D93AA]"
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            {location.pathname.startsWith(
              '/super-admin/wallets/business-agent/'
            ) &&
              location.pathname !== '/super-admin/wallets/business-agent' && (
                <button
                  type="button"
                  id="header-back-btn-business-wallets"
                  onClick={() =>
                    navigate('/super-admin/wallets/business-agent')
                  }
                  className="inline-flex items-center justify-center gap-1 p-1 -ml-1 text-slate-600 hover:text-[#0D93AA] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Back to Business Global Wallets"
                  aria-label="Back to Business Global Wallets"
                >
                  <ArrowLeft size={19} className="text-slate-700 hover:text-[#0D93AA]" />
                  <span className="hidden lg:inline text-xs font-semibold whitespace-nowrap">
                    Back to Business Global Wallets
                  </span>
                </button>
              )}
            {(location.pathname.startsWith('/super-admin/wallets/customers/') ||
              location.pathname.startsWith('/customer-wallets/')) &&
              !location.pathname.endsWith('/wallets/customers') &&
              !location.pathname.endsWith('/customer-wallets') && (
                <button
                  type="button"
                  id="header-back-btn-customer-wallets"
                  onClick={() => navigate('/super-admin/wallets/customers')}
                  className="inline-flex items-center justify-center gap-1 p-1 -ml-1 text-slate-600 hover:text-[#0D93AA] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Back to Customer Wallets"
                  aria-label="Back to Customer Wallets"
                >
                  <ArrowLeft size={19} className="text-slate-700 hover:text-[#0D93AA]" />
                  <span className="hidden lg:inline text-xs font-semibold whitespace-nowrap">
                    Back to Customer Wallets
                  </span>
                </button>
              )}
            {(location.pathname.includes('/transactions/commissions/business/') ||
              location.pathname.includes('/charges-commissions/business/') ||
              location.pathname.includes('/charges-revenue/business/')) && (
                <button
                  type="button"
                  id="header-back-btn-charges-business"
                  onClick={() => {
                    if (isBusinessOwner) {
                      navigate('/business-owner/transactions/commissions');
                    } else {
                      navigate('/super-admin/transactions/commissions');
                    }
                  }}
                  className="inline-flex items-center justify-center p-1 -ml-1 text-slate-600 hover:text-[#0D93AA] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Back to Charges & Revenue"
                  aria-label="Back to Charges & Revenue"
                >
                  <ArrowLeft size={19} className="text-slate-700 hover:text-[#0D93AA]" />
                </button>
              )}
            <h1
              className={`font-bold text-slate-900 ${
                isMobileMoneyListingPage
                  ? 'whitespace-nowrap text-base leading-6 sm:text-[22px] sm:leading-[28px]'
                  : pageTitle === 'Business Global Wallets' ||
                      pageTitle === 'Business Wallet'
                    ? 'whitespace-nowrap text-sm leading-5 sm:truncate sm:text-[22px] sm:leading-[28px]'
                    : isCashPickupWorkspacePage
                      ? 'whitespace-normal break-words text-sm leading-5 sm:text-[22px] sm:leading-[28px]'
                    : `truncate ${
                        location.pathname.includes('/wallets/customers')
                          ? 'text-sm leading-5 sm:text-[22px] sm:leading-[28px]'
                          : 'text-base leading-6 sm:text-[22px] sm:leading-[28px]'
                      }`
              }`}
              title={
                isMobileMoneyListingPage
                  ? 'Mobile Money Transactions'
                  : pageTitle === 'Business Global Wallets'
                    ? 'Business Global Wallets'
                    : undefined
              }
              aria-label={
                isMobileMoneyListingPage
                  ? 'Mobile Money Transactions'
                  : pageTitle === 'Business Global Wallets'
                    ? 'Business Global Wallets'
                    : undefined
              }
            >
              {isMobileMoneyListingPage ? (
                <>
                  <span className="md:hidden">Mobile Money</span>
                  <span className="hidden md:inline">Mobile Money Transactions</span>
                </>
              ) : pageTitle === 'Wallet' ? (
                <>
                  <span className="sm:hidden">Wallet</span>
                  <span className="hidden sm:inline">Customer Wallet</span>
                </>
              ) : pageTitle === 'Business Global Wallets' ? (
                <>
                  <span className="sm:hidden">Business Wallets</span>
                  <span className="hidden sm:inline">Business Global Wallets</span>
                </>
              ) : (
                pageTitle
              )}
            </h1>
            {(pageTitle === 'Users & Roles' || location.pathname.includes('/users-roles')) && (
              <button
                type="button"
                id="btn-roles-info-header"
                onClick={() => window.dispatchEvent(new CustomEvent('open-roles-info-modal'))}
                className="inline-flex items-center justify-center w-5 h-5 rounded-full text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-300 hover:border-emerald-300 transition-colors cursor-pointer shrink-0"
                title="View Roles & Permissions"
                aria-label="Roles & Permissions Information"
              >
                <Info className="w-3 h-3 text-slate-500 hover:text-emerald-700" />
              </button>
            )}
          </div>
        </div>

        {/* Top-Centre: Date Display (interactive date selector on date-dependent Business Owner pages, admin operations pages, admin mobile-money pages, or charges & revenue pages) */}
        <div
          className={`items-center justify-center text-center min-w-0 ${
            pageTitle === 'Business Global Wallets' ||
            pageTitle === 'Business Wallet'
              ? 'hidden sm:flex sm:flex-1 sm:px-4'
              : 'flex flex-1 px-2 sm:px-4'
          }`}
        >
          {isBusinessOwner ? (
            isBusinessOwnerDatePage(location.pathname) ? (
              <div
                className={
                  isMobileMoneyListingPage
                    ? 'hidden xl:inline-flex'
                    : 'hidden md:inline-flex'
                }
              >
                <BusinessOwnerDatePicker />
              </div>
            ) : null
          ) : isOperationsDatePage ? (
            <AdminOperationsDatePicker
              fromDate={fromParam}
              toDate={toParam}
              onSingleDateChange={handleOperationsDateChange}
            />
          ) : (isMobileMoneyPage || isChargesRevenuePage) ? (
            <MobileMoneyDatePicker
              selectedDate={validDate}
              onDateChange={handleDateChange}
            />
          ) : null}
        </div>

        {/* Right Side: Identity, Notifications, Search */}
        {isBusinessOwner ? (
          /* Business Owner Portal Header (No Global Search, Bell on left of identity with divider, Business Name & Owner Name, Business Logo) */
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 ml-auto">
            {/* Notifications Trigger */}
            <div className="relative">
              <button
                id="header-notifications-bell"
                onClick={() => {
                  setIsNotificationsOpen((prev) => !prev);
                  setIsProfileOpen(false);
                }}
                className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA] cursor-pointer"
                aria-label={notificationBellLabel}
                aria-expanded={isNotificationsOpen}
              >
                <Bell size={20} />
                {showNotificationBadge && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-red-600 rounded-full flex items-center justify-center border-2 border-white shadow-sm leading-none">
                    {notificationBadgeValue > 99 ? '99+' : notificationBadgeValue}
                  </span>
                )}
              </button>

              <NotificationPanel
                isOpen={isNotificationsOpen}
                onClose={() => setIsNotificationsOpen(false)}
                {...notificationPanelProps}
              />
            </div>

            {/* Subtle Vertical Divider between notifications and business identity */}
            <div className="h-7 w-px bg-gray-200 mx-0.5 sm:mx-1 shrink-0" aria-hidden="true" />

            {/* Business Identity Area (240–300px, Right-aligned before Logo) */}
            <div className="relative flex items-center">
              <button
                ref={accountTriggerRef}
                id="header-business-identity-trigger"
                onClick={() => {
                  setIsProfileOpen((prev) => !prev);
                  setIsNotificationsOpen(false);
                }}
                className={`flex items-center gap-2.5 sm:gap-3 p-1 rounded-xl text-right cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA] hover:bg-gray-50/80 transition-all max-w-[300px] shrink-0 ${
                  isMobileMoneyListingPage
                    ? 'w-auto md:max-w-[220px] xl:w-[290px]'
                    : 'w-auto sm:w-[240px] md:w-[270px] lg:w-[290px]'
                }`}
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
                aria-label={`Business profile for ${businessName}, Owner ${ownerName}`}
              >
                {/* Text Area: Business Name (bold primary) & Owner Name (secondary) */}
                <div
                  className={`flex-1 min-w-0 text-right ${
                    isMobileMoneyListingPage ? 'hidden md:block' : 'hidden sm:block'
                  }`}
                >
                  <div
                    className="text-xs sm:text-sm font-bold text-[#102025] leading-snug truncate"
                    title={businessName}
                  >
                    {businessName}
                  </div>
                  <div
                    className={`text-[11px] sm:text-xs text-gray-500 font-normal leading-tight mt-0.5 truncate ${
                      isMobileMoneyListingPage ? 'hidden xl:block' : ''
                    }`}
                    title={ownerName}
                  >
                    {ownerName}
                  </div>
                </div>

                {/* Business Logo Container: approximately 38–44px, object-fit: contain */}
                <div className="w-10 h-10 rounded-lg border border-gray-200/90 bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs group-hover:border-[#0D93AA]/40 transition-colors">
                  {logoUrl && !logoLoadFailed ? (
                    <img
                      src={logoUrl}
                      alt={`${businessName} logo`}
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoLoadFailed(true)}
                    />
                  ) : (
                    <div
                      className="w-full h-full rounded bg-gray-100 text-gray-400 flex items-center justify-center"
                      title={`${businessName} placeholder logo`}
                    >
                      <Building2 className="w-5 h-5 text-gray-500" aria-hidden="true" />
                    </div>
                  )}
                </div>
              </button>

              <ProfileDropdown
                isOpen={isProfileOpen}
                onClose={() => setIsProfileOpen(false)}
                onSelectAction={handleProfileDropdownAction}
                triggerRef={accountTriggerRef}
              />
            </div>
          </div>
        ) : (
          /* TellerBud Admin Header (Retaining Global Search on other pages, Notifications, Admin Profile) */
          <div className={`flex items-center gap-2 sm:gap-5 shrink-0 ${(!isMobileMoneyPage && !isChargesRevenuePage && !isOperationsDatePage) ? 'ml-auto' : ''}`}>
            {/* Global Search Pill Input (hidden on Charges & Revenue, Customer Requests, and Agent-to-Agent Liquidity pages) */}
            {!isChargesRevenuePage && !isOperationsDatePage && !isCashPickupWorkspacePage && (
              <div
                className={`relative hidden lg:block transition-all duration-150 ${
                  isMobileMoneyPage ? 'w-48 lg:w-60' : 'w-60 sm:w-72 lg:w-80 max-w-sm'
                }`}
              >
                <Search
                  size={15}
                  className="w-4 h-4 absolute left-3 top-2.5 text-gray-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  onFocus={() => {
                    if (!isAllBusinessesPage) setIsSearchDropdownOpen(true);
                  }}
                  onBlur={() => setTimeout(() => setIsSearchDropdownOpen(false), 200)}
                  placeholder={isAllBusinessesPage ? 'Search Business...' : 'Search operations...'}
                  className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-full text-xs sm:text-sm placeholder-gray-400 text-[#102025] focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:bg-white transition-all"
                  aria-label={isAllBusinessesPage ? 'Search Business' : 'Search operations'}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}

                {!isAllBusinessesPage && isSearchDropdownOpen && searchQuery.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden py-1 max-h-64 overflow-y-auto">
                    {searchResults.length > 0 ? (
                      searchResults.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            navigate(res.path);
                            setIsSearchDropdownOpen(false);
                            setSearchQuery('');
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-gray-50 flex items-center justify-between text-xs transition-colors cursor-pointer"
                        >
                          <span className="font-semibold text-gray-900">{res.label}</span>
                          <span className="text-[10px] text-gray-400 font-medium">{res.groupTitle}</span>
                        </button>
                      ))
                    ) : (
                      <div className="px-3.5 py-2.5 text-xs text-gray-500 text-center">
                        No matching sections found
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Notifications Trigger */}
            <div className="relative">
              <button
                onClick={() => {
                  setIsNotificationsOpen((prev) => !prev);
                  setIsProfileOpen(false);
                }}
                className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-full transition-colors focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
                aria-label={notificationBellLabel}
                aria-expanded={isNotificationsOpen}
              >
                <Bell size={20} />
                {showNotificationBadge && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-red-600 rounded-full flex items-center justify-center border-2 border-white shadow-sm leading-none">
                    {notificationBadgeValue > 99 ? '99+' : notificationBadgeValue}
                  </span>
                )}
              </button>

              <NotificationPanel
                isOpen={isNotificationsOpen}
                onClose={() => setIsNotificationsOpen(false)}
                {...notificationPanelProps}
              />
            </div>

            {/* User Profile Area with Left Divider */}
            <div className="relative flex items-center border-l pl-3 sm:pl-6 border-gray-200">
              <button
                ref={accountTriggerRef}
                onClick={() => {
                  setIsProfileOpen((prev) => !prev);
                  setIsNotificationsOpen(false);
                }}
                className="flex items-center gap-2.5 sm:gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA] rounded-xl p-1 cursor-pointer transition-all"
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
                aria-label="User account menu"
              >
                <div className="text-right hidden sm:block">
                  <div className="text-sm font-bold text-[#102025] leading-none">
                    {currentUser?.fullName || 'Sililo Lubinda'}
                  </div>
                  <div className="text-[10px] text-[#0D93AA] font-semibold mt-1 leading-none flex items-center justify-end gap-1">
                    <span>{currentUser?.roleLabel || 'TellerBud Admin'}</span>
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#0D93AA]/10 border border-[#0D93AA]/20 text-[#0D93AA] font-bold flex items-center justify-center text-xs flex-shrink-0 group-hover:bg-[#0D93AA]/20 transition-colors">
                  {currentUser?.initials || 'SL'}
                </div>
              </button>

              <ProfileDropdown
                isOpen={isProfileOpen}
                onClose={() => setIsProfileOpen(false)}
                onSelectAction={handleProfileDropdownAction}
                triggerRef={accountTriggerRef}
              />
            </div>
          </div>
        )}
      </header>

      {/* Action modal feedback (client review) */}
      {showFeedbackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="bg-white rounded-xl p-5 max-w-sm w-full shadow-lg border border-gray-100">
            <p className="text-sm font-bold text-[#102025] mb-2">Security Notice</p>
            <p className="text-xs text-gray-600 mb-4">{showFeedbackModal}</p>
            <button
              onClick={() => setShowFeedbackModal(null)}
              className="w-full py-2 bg-[#0D93AA] hover:bg-[#0D788B] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );
};
