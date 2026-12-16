import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  UserCheck,
  Banknote,
  Wallet,
  Coins,
  Award,
  ChevronRight,
  AlertTriangle,
  ArrowLeftRight,
  AlertCircle,
  CalendarCheck,
} from 'lucide-react';
import { adminService } from '../services/mockAdminService';
import { listAllBusinessOwnerCashFloatRequests } from '../services/businessOwnerCashFloatService';
import { listAllBusinessOwnerAgentWorkShifts } from '../services/businessOwnerAgentWorkShiftService';
import {
  mapBusinessOwnerCashFloatError,
} from '../auth/businessOwnerCashFloat';
import { useAuth } from '../context/AuthContext';
import { useBusinessOwnerDate } from '../context/BusinessOwnerDateContext';
import { isLiveFirebaseBusinessAdminSession } from '../auth/liveOwnerSession';
import { toDisplayDate } from '../utils/dateUtils';
import { formatZMW } from '../utils/formatters';
import { AttendanceRecord } from '../types/attendance';
import { BusinessProfile } from '../types/businessProfile';
import {
  OWNER_CASH_FLOAT_STATUS_APPROVED,
  OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW,
  type OwnerCashFloatRequestListItem,
} from '../types/businessOwnerCashFloat';
import { AGENT_WORK_SHIFT_STATUS_OPEN } from '../types/businessOwnerAgentWorkShift';
import { MonthlyRevenueOverviewChart } from '../components/dashboard/MonthlyRevenueOverviewChart';
import { MobileMoneyTransactionMatrix } from '../components/dashboard/MobileMoneyTransactionMatrix';
import { BusinessAdminDashboardSummaryPanel } from '../components/dashboard/BusinessAdminDashboardSummaryPanel';

interface BusinessMetricCardProps {
  label: string;
  value?: string | number;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  accentColor?: string;
  iconBgColor?: string;
  isBadge?: boolean;
  badgeText?: string;
  unavailable?: boolean;
  onClick?: () => void;
}

const BusinessMetricCard: React.FC<BusinessMetricCardProps> = ({
  label,
  value,
  icon: Icon,
  accentColor = 'text-[#0D93AA]',
  iconBgColor = 'bg-cyan-50 text-[#0D93AA]',
  isBadge = false,
  badgeText = 'Coming Soon',
  unavailable = false,
  onClick,
}) => {
  const isCurrency = typeof value === 'string' && value.includes('ZMW');
  const clickable = Boolean(onClick) && !unavailable;

  return (
    <div
      onClick={() => {
        if (clickable) onClick?.();
      }}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={(e) => {
        if (clickable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`bg-white border border-gray-100 rounded-xl p-3.5 sm:p-4 shadow-xs transition-all duration-200 group flex flex-col justify-between min-h-[114px] h-full ${
        clickable
          ? 'hover:border-[#0D93AA]/30 hover:shadow-md cursor-pointer'
          : 'cursor-default'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <span
          className="text-[11px] font-bold text-gray-500 uppercase tracking-wider line-clamp-2 leading-snug h-[30px] flex items-center"
          title={label}
        >
          {label}
        </span>
        <div
          className={`p-1.5 sm:p-2 rounded-lg shrink-0 ${iconBgColor} ${
            clickable ? 'transition-transform group-hover:scale-105' : ''
          }`}
        >
          <Icon size={16} />
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-1 mt-auto pt-1 w-full">
        {unavailable ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-gray-50 text-gray-500 border border-gray-200 whitespace-nowrap">
            Unavailable
          </span>
        ) : isBadge ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
            {badgeText}
          </span>
        ) : (
          <span
            className={`font-bold tracking-tight whitespace-nowrap ${
              isCurrency
                ? 'text-[13.5px] sm:text-[14px] lg:text-[13px] xl:text-[14.5px] font-mono'
                : 'text-xl sm:text-2xl font-mono'
            } ${accentColor}`}
          >
            {value}
          </span>
        )}
        {clickable && (
          <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#0D93AA] group-hover:translate-x-0.5 transition-all shrink-0 ml-auto" />
        )}
      </div>
    </div>
  );
};

function cashFloatSubtitle(item: OwnerCashFloatRequestListItem | undefined): string | null {
  if (!item) return null;
  const agent =
    item.agentDisplayName?.trim() || item.createdByPublicAgentId || null;
  const amountLabel =
    item.amount && item.currency
      ? `${item.currency} ${item.amount}`
      : null;
  const typeLabel =
    item.requestType === 'float'
      ? 'Float'
      : item.requestType === 'cash'
        ? 'Cash'
        : null;
  const parts = [agent, amountLabel && typeLabel ? `${amountLabel} ${typeLabel}` : amountLabel]
    .filter(Boolean);
  return parts.length > 0 ? parts.join(' • ') : null;
}

export const BusinessOwnerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { selectedDate } = useBusinessOwnerDate();

  const liveOwnerDashboard =
    currentUser?.role === 'business_owner' &&
    currentUser.authSource === 'firebase';
  const liveBaDashboard = isLiveFirebaseBusinessAdminSession(currentUser);
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessId || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const liveDashboardRequestIdRef = useRef(0);

  const businessId = currentUser?.businessId || '';
  const selectedYear = parseInt(selectedDate.split('-')[0], 10) || 2026;

  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);
  const [logoLoadFailed, setLogoLoadFailed] = useState<boolean>(false);
  const [pendingCashFloatCount, setPendingCashFloatCount] = useState<number>(1);
  const [approvedCashFloatCount, setApprovedCashFloatCount] = useState<number>(1);
  const [notCheckedInAgents, setNotCheckedInAgents] = useState<AttendanceRecord[]>([]);
  const [globalWalletBalance, setGlobalWalletBalance] = useState<string>('ZMW 145,900.00');
  const [todaysTransactionsCount, setTodaysTransactionsCount] = useState<number>(28);
  const [activeTradingCapital, setActiveTradingCapital] = useState<string>('ZMW 145,900.00');
  const [serviceChargesEarnings, setServiceChargesEarnings] = useState<string>('ZMW 24,850.00');
  const [agentsLoggedInCount, setAgentsLoggedInCount] = useState<number>(6);
  const [loading, setLoading] = useState<boolean>(true);

  // Live Cash/Float attention
  const [liveCfPendingCount, setLiveCfPendingCount] = useState<number | null>(null);
  const [liveCfApprovedCount, setLiveCfApprovedCount] = useState<number | null>(null);
  const [liveCfPendingSubtitle, setLiveCfPendingSubtitle] = useState<string | null>(null);
  const [liveCfApprovedSubtitle, setLiveCfApprovedSubtitle] = useState<string | null>(null);
  const [liveCfLoading, setLiveCfLoading] = useState(false);
  const [liveCfError, setLiveCfError] = useState<string | null>(null);

  // Optional live Attendance open
  const [liveOpenShiftsCount, setLiveOpenShiftsCount] = useState<number | null>(null);
  const [liveOpenShiftsLoading, setLiveOpenShiftsLoading] = useState(false);

  const businessName =
    currentUser?.authSource === 'firebase'
      ? currentUser.businessName ||
        businessProfile?.businessName ||
        'Business'
      : businessProfile?.businessName ||
        currentUser?.businessName ||
        'Business';
  const logoUrl = businessProfile?.logoUrl;
  const showSessionActiveBadge =
    liveOwnerDashboard && currentUser?.accountStatus === 'Active';

  const [isStickyScrolled, setIsStickyScrolled] = useState<boolean>(false);
  const dashboardContainerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scrollContainer = dashboardContainerRef.current?.closest('main') || window;
    const handleScroll = () => {
      const scrollY =
        scrollContainer instanceof HTMLElement
          ? scrollContainer.scrollTop
          : window.scrollY;
      setIsStickyScrolled(scrollY > 6);
    };
    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      scrollContainer.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const agentAvailabilityRef = React.useRef<HTMLDivElement>(null);
  const [maxAttentionHeight, setMaxAttentionHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (liveOwnerDashboard) return;
    const updateHeight = () => {
      if (agentAvailabilityRef.current) {
        if (window.innerWidth >= 1024) {
          const height = agentAvailabilityRef.current.offsetHeight;
          if (height > 0) setMaxAttentionHeight(height);
        } else {
          setMaxAttentionHeight(450);
        }
      }
    };
    updateHeight();
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && agentAvailabilityRef.current) {
      resizeObserver = new ResizeObserver(() => updateHeight());
      resizeObserver.observe(agentAvailabilityRef.current);
    }
    window.addEventListener('resize', updateHeight);
    return () => {
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', updateHeight);
    };
  }, [liveOwnerDashboard]);

  const loadLiveDashboard = useCallback(async () => {
    const requestId = ++liveDashboardRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const isCurrent = () =>
      requestId === liveDashboardRequestIdRef.current &&
      keyAtStart === sessionKeyRef.current;

    setLiveCfLoading(true);
    setLiveCfError(null);
    setLiveCfPendingCount(null);
    setLiveCfApprovedCount(null);
    setLiveCfPendingSubtitle(null);
    setLiveCfApprovedSubtitle(null);
    setLiveOpenShiftsLoading(true);
    setLiveOpenShiftsCount(null);
    setLoading(true);

    try {
      const requests = await listAllBusinessOwnerCashFloatRequests();
      if (!isCurrent()) return;
      const pending = requests.filter(
        (r) => r.status === OWNER_CASH_FLOAT_STATUS_PENDING_REVIEW
      );
      const approved = requests.filter(
        (r) => r.status === OWNER_CASH_FLOAT_STATUS_APPROVED
      );
      setLiveCfPendingCount(pending.length);
      setLiveCfApprovedCount(approved.length);
      setLiveCfPendingSubtitle(cashFloatSubtitle(pending[0]));
      setLiveCfApprovedSubtitle(cashFloatSubtitle(approved[0]));
    } catch (err) {
      if (!isCurrent()) return;
      setLiveCfPendingCount(null);
      setLiveCfApprovedCount(null);
      setLiveCfError(mapBusinessOwnerCashFloatError(err).message);
    } finally {
      if (isCurrent()) setLiveCfLoading(false);
    }

    try {
      const openShifts = await listAllBusinessOwnerAgentWorkShifts({
        status: AGENT_WORK_SHIFT_STATUS_OPEN,
      });
      if (!isCurrent()) return;
      setLiveOpenShiftsCount(openShifts.length);
    } catch {
      if (!isCurrent()) return;
      // Incomplete / failed → hide metric (never invent zero or Agents Logged In).
      setLiveOpenShiftsCount(null);
    } finally {
      if (isCurrent()) {
        setLiveOpenShiftsLoading(false);
        setLoading(false);
      }
    }
  }, []);

  const loadDemoDashboardData = async () => {
    try {
      setLoading(true);
      const prof = await adminService.getBusinessProfile(businessId, {
        role: currentUser?.role,
        authSource: currentUser?.authSource,
      });
      if (prof) {
        setBusinessProfile(prof);
        setLogoLoadFailed(false);
      }

      const cfRes = await adminService.getCashFloatRequests(
        {},
        undefined,
        businessName,
        {
          role: currentUser?.role,
          authSource: currentUser?.authSource,
        }
      );
      setPendingCashFloatCount(cfRes.summary.pendingReview);
      setApprovedCashFloatCount(cfRes.summary.approved);

      const attRes = await adminService.getAttendanceRecords(
        { date: toDisplayDate(selectedDate) },
        businessId,
        {
          role: currentUser?.role,
          authSource: currentUser?.authSource,
        }
      );
      setNotCheckedInAgents(
        attRes.items.filter((rec) => rec.status === 'Not Checked In')
      );

      const walletData = await adminService.getBusinessWallet(
        businessId,
        currentUser
      );
      if (walletData) {
        setGlobalWalletBalance(formatZMW(walletData.availableBalance || 145900));
        setActiveTradingCapital(formatZMW(walletData.availableBalance || 145900));
      }

      const mmRes = await adminService.getMobileMoneyTransactions(
        { dateFrom: selectedDate, dateTo: selectedDate },
        undefined,
        businessName
      );
      if (mmRes.items.length > 0) {
        setTodaysTransactionsCount(mmRes.items.length + 12);
      }
    } catch (err) {
      console.error('Failed to load business owner dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (liveOwnerDashboard) {
      void loadLiveDashboard();
      return;
    }
    if (liveBaDashboard) {
      // Live BA: no BA-authorized dashboard callables — never load mock figures.
      setBusinessProfile(null);
      setLogoLoadFailed(false);
      setPendingCashFloatCount(0);
      setApprovedCashFloatCount(0);
      setNotCheckedInAgents([]);
      setGlobalWalletBalance('');
      setActiveTradingCapital('');
      setServiceChargesEarnings('');
      setTodaysTransactionsCount(0);
      setAgentsLoggedInCount(0);
      setLiveCfPendingCount(null);
      setLiveCfApprovedCount(null);
      setLiveOpenShiftsCount(null);
      setLoading(false);
      return;
    }
    void loadDemoDashboardData();
    const unsub = adminService.subscribe(loadDemoDashboardData);
    return () => unsub();
  }, [
    liveOwnerDashboard,
    liveBaDashboard,
    businessName,
    businessId,
    selectedDate,
    loadLiveDashboard,
    sessionKey,
    currentUser?.role,
    currentUser?.authSource,
  ]);

  const formatNotCheckedInSubtitle = (agents: AttendanceRecord[]) => {
    const names = agents.map((a) => a.agentName);
    if (names.length === 0) return '';
    if (names.length === 1) return `${names[0]} has not checked in.`;
    if (names.length === 2) {
      return `${names[0]} and ${names[1]} have not checked in.`;
    }
    return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} have not checked in.`;
  };

  // -------------------------------------------------------------------------
  // Live Firebase Owner dashboard
  // -------------------------------------------------------------------------
  if (liveOwnerDashboard) {
    return (
      <div ref={dashboardContainerRef} className="min-h-full select-none">
        <div
          className={`sticky top-0 z-30 bg-[#FAFAFA] pt-3 sm:pt-3.5 lg:pt-4 pb-2.5 sm:pb-3 px-4 sm:px-6 lg:px-8 transition-all duration-200 ${
            isStickyScrolled
              ? 'shadow-xs border-b border-gray-200/80 bg-[#FAFAFA]/95 backdrop-blur-xs'
              : 'border-b border-transparent'
          }`}
        >
          <div className="max-w-7xl mx-auto">
            <div className="bg-white border border-gray-100 rounded-xl p-4 sm:p-5 shadow-xs flex items-center justify-center">
              <div className="flex items-center justify-center gap-3.5 sm:gap-4 flex-wrap">
                <div className="w-12 h-12 rounded-xl border border-gray-200 bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                  {logoUrl && !logoLoadFailed ? (
                    <img
                      src={logoUrl}
                      alt={`${businessName} logo`}
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoLoadFailed(true)}
                    />
                  ) : (
                    <div className="w-full h-full rounded-lg bg-cyan-50 border border-[#0D93AA]/15 text-[#0D93AA] flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-[#0D93AA]" aria-hidden="true" />
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-base font-bold text-[#102025]">
                      {businessName}
                    </h2>
                    {showSessionActiveBadge && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 font-mono mt-0.5">
                    Business ID: {businessId}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-6 lg:px-8 pt-3 pb-6 sm:pb-8 space-y-6 max-w-7xl mx-auto">
          <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
            <p>
              Live dashboard shows only figures backed by Firebase Owner reads.
              Prototype wallet, revenue, Mobile Money, transaction, and agent-presence
              numbers are unavailable here.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            <BusinessMetricCard
              label="Today’s Transactions"
              icon={ArrowLeftRight}
              unavailable
            />
            {liveOpenShiftsCount !== null && !liveOpenShiftsLoading ? (
              <BusinessMetricCard
                label="Attendance open"
                value={liveOpenShiftsCount}
                icon={CalendarCheck}
                iconBgColor="bg-emerald-50 text-emerald-600"
                accentColor="text-emerald-700"
                onClick={() =>
                  navigate('/business-owner/attendance-end-of-day?tab=attendance')
                }
              />
            ) : (
              <BusinessMetricCard
                label="Attendance open"
                icon={CalendarCheck}
                iconBgColor="bg-emerald-50 text-emerald-600"
                unavailable
              />
            )}
            <BusinessMetricCard
              label="Active Trading Capital"
              icon={Banknote}
              iconBgColor="bg-teal-50 text-teal-600"
              unavailable
            />
            <BusinessMetricCard
              label="Global Wallet Balance"
              icon={Wallet}
              unavailable
            />
            <BusinessMetricCard
              label="Service Charges & Earnings"
              icon={Coins}
              iconBgColor="bg-indigo-50 text-indigo-600"
              unavailable
            />
            <BusinessMetricCard
              label="Commissions Earned"
              isBadge
              icon={Award}
              iconBgColor="bg-amber-50 text-amber-600"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-white border border-gray-100 rounded-xl p-5 shadow-xs flex flex-col min-h-0">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 shrink-0">
                <h3 className="text-sm font-bold text-[#102025] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Requires Attention</span>
                </h3>
              </div>

              <div className="space-y-2.5 overflow-y-auto pr-1 -mr-1 pt-3 min-h-0 flex-1">
                {liveCfLoading && (
                  <div className="p-3 text-xs text-gray-500 border border-gray-100 rounded-lg bg-gray-50">
                    Loading Cash / Float attention…
                  </div>
                )}

                {!liveCfLoading && liveCfError && (
                  <div className="p-3 text-xs text-red-700 border border-red-200 rounded-lg bg-red-50">
                    Could not load Cash / Float attention. {liveCfError}
                  </div>
                )}

                {!liveCfLoading &&
                  !liveCfError &&
                  liveCfPendingCount !== null &&
                  liveCfPendingCount > 0 && (
                    <div
                      onClick={() =>
                        navigate(
                          '/business-owner/operations/cash-float-requests?status=Pending Review'
                        )
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(
                            '/business-owner/operations/cash-float-requests?status=Pending Review'
                          );
                        }
                      }}
                      className="p-3 bg-amber-50/70 hover:bg-amber-50 border border-amber-200/80 hover:border-amber-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-gray-900">
                            {liveCfPendingCount} Cash / Float request
                            {liveCfPendingCount === 1 ? '' : 's'} awaiting review
                          </div>
                          {liveCfPendingSubtitle && (
                            <div className="text-[11px] text-gray-600 truncate">
                              {liveCfPendingSubtitle}
                            </div>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-amber-700 shrink-0" />
                    </div>
                  )}

                {!liveCfLoading &&
                  !liveCfError &&
                  liveCfApprovedCount !== null &&
                  liveCfApprovedCount > 0 && (
                    <div
                      onClick={() =>
                        navigate(
                          '/business-owner/operations/cash-float-requests?status=Approved'
                        )
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(
                            '/business-owner/operations/cash-float-requests?status=Approved'
                          );
                        }
                      }}
                      className="p-3 bg-blue-50/60 hover:bg-blue-50 border border-blue-200/80 hover:border-blue-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-gray-900">
                            {liveCfApprovedCount} Approved Cash / Float request
                            {liveCfApprovedCount === 1 ? '' : 's'} ready for
                            processing
                          </div>
                          {liveCfApprovedSubtitle && (
                            <div className="text-[11px] text-gray-600 truncate">
                              {liveCfApprovedSubtitle}
                            </div>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-blue-700 shrink-0" />
                    </div>
                  )}

                {!liveCfLoading &&
                  !liveCfError &&
                  liveCfPendingCount === 0 &&
                  liveCfApprovedCount === 0 && (
                    <div className="p-3 text-xs text-gray-500 border border-gray-100 rounded-lg bg-gray-50">
                      No Cash / Float requests require attention.
                    </div>
                  )}

                <div
                  onClick={() => navigate('/business-owner/operations/live')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate('/business-owner/operations/live');
                    }
                  }}
                  className="p-3 bg-cyan-50/60 hover:bg-cyan-50 border border-cyan-200/80 hover:border-cyan-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-2 h-2 rounded-full bg-[#0D93AA] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-gray-900">
                        Assigned Cash Pickup
                      </div>
                      <div className="text-[11px] text-gray-600">
                        Assigned to your business. Unassigned “Finding an Agent”
                        requests are not included.
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#0D93AA] shrink-0" />
                </div>

                <p className="text-[11px] text-gray-400 pt-1">
                  Prototype EOD, device, booth, transaction, and unassigned
                  “Finding an Agent” alerts remain unavailable — they are outside
                  Owner-assigned Cash Pickup scope.
                </p>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-gray-100 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                <Users className="w-4 h-4 text-[#0D93AA]" />
                <h3 className="text-sm font-bold text-[#102025]">
                  Agent Availability
                </h3>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed">
                Unavailable in the live portal. Prototype agent-online and
                availability figures are not shown. Open Attendance for
                Agent-recorded shifts.
              </p>
              <button
                type="button"
                onClick={() =>
                  navigate('/business-owner/attendance-end-of-day?tab=attendance')
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] hover:text-[#0b8296] cursor-pointer"
              >
                <span>Open Attendance</span>
                <ChevronRight size={13} />
              </button>
            </div>
          </div>

          <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-[#102025] mb-2">
              Monthly Revenue Overview
            </h3>
            <p className="text-xs text-gray-500">
              Unavailable in the live portal. Prototype revenue charts are not
              shown for Firebase Business Owner sessions.
            </p>
          </div>

          <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-[#102025] mb-2">
              Mobile Money Transactions
            </h3>
            <p className="text-xs text-gray-500">
              Unavailable in the live portal. Prototype Mobile Money matrices are
              not shown for Firebase Business Owner sessions.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Live Firebase Business Admin dashboard — getBusinessAdminDashboardSummary only.
  // -------------------------------------------------------------------------
  if (liveBaDashboard) {
    const sessionKey = [
      currentUser?.authSource || 'firebase',
      currentUser?.role || 'business_admin',
      currentUser?.businessId || '',
      currentUser?.uid || '',
    ].join(':');
    return (
      <div ref={dashboardContainerRef} className="min-h-full select-none">
        <BusinessAdminDashboardSummaryPanel
          sessionKey={sessionKey}
          sessionBusinessName={currentUser?.businessName}
          sessionBusinessId={currentUser?.businessId}
          sessionAccountStatus={currentUser?.accountStatus}
        />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Demo / local prototype dashboard (unchanged behavior)
  // -------------------------------------------------------------------------
  return (
    <div ref={dashboardContainerRef} className="min-h-full select-none">
      <div
        className={`sticky top-0 z-30 bg-[#FAFAFA] pt-3 sm:pt-3.5 lg:pt-4 pb-2.5 sm:pb-3 px-4 sm:px-6 lg:px-8 transition-all duration-200 ${
          isStickyScrolled
            ? 'shadow-xs border-b border-gray-200/80 bg-[#FAFAFA]/95 backdrop-blur-xs'
            : 'border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto">
          <div className="bg-white border border-gray-100 rounded-xl p-4 sm:p-5 shadow-xs flex items-center justify-center">
            <div className="flex items-center justify-center gap-3.5 sm:gap-4 flex-wrap">
              <div className="w-12 h-12 rounded-xl border border-gray-200 bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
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
                    className="w-full h-full rounded-lg bg-cyan-50 border border-[#0D93AA]/15 text-[#0D93AA] flex items-center justify-center"
                    title={`${businessName} placeholder logo`}
                  >
                    <Building2 className="w-5 h-5 text-[#0D93AA]" aria-hidden="true" />
                  </div>
                )}
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-base font-bold text-[#102025]">{businessName}</h2>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Active
                  </span>
                </div>
                <div className="text-xs text-gray-500 font-mono mt-0.5">
                  Business ID: {businessId}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8 pt-3 pb-6 sm:pb-8 space-y-6 max-w-7xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          <BusinessMetricCard
            label="Today’s Transactions"
            value={todaysTransactionsCount}
            icon={ArrowLeftRight}
            iconBgColor="bg-cyan-50 text-[#0D93AA]"
            accentColor="text-[#102025]"
            onClick={() => navigate('/business-owner/transactions/all')}
          />
          <BusinessMetricCard
            label="Agents Logged In"
            value={agentsLoggedInCount}
            icon={UserCheck}
            iconBgColor="bg-emerald-50 text-emerald-600"
            accentColor="text-emerald-700"
            onClick={() => navigate('/business-owner/people/agents')}
          />
          <BusinessMetricCard
            label="Active Trading Capital"
            value={activeTradingCapital}
            icon={Banknote}
            iconBgColor="bg-teal-50 text-teal-600"
            accentColor="text-teal-700"
            onClick={() =>
              navigate('/business-owner/operations/agent-to-agent-liquidity')
            }
          />
          <BusinessMetricCard
            label="Global Wallet Balance"
            value={globalWalletBalance}
            icon={Wallet}
            iconBgColor="bg-cyan-50 text-[#0D93AA]"
            accentColor="text-[#0D93AA]"
            onClick={() => navigate('/business-owner/global-wallet')}
          />
          <BusinessMetricCard
            label="Service Charges & Earnings"
            value={serviceChargesEarnings}
            icon={Coins}
            iconBgColor="bg-indigo-50 text-indigo-600"
            accentColor="text-indigo-700"
            onClick={() => navigate('/business-owner/transactions/commissions')}
          />
          <BusinessMetricCard
            label="Commissions Earned"
            isBadge
            icon={Award}
            iconBgColor="bg-amber-50 text-amber-600"
            accentColor="text-amber-700"
            onClick={() => navigate('/business-owner/transactions/commissions')}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div
            style={{
              maxHeight: maxAttentionHeight ? `${maxAttentionHeight}px` : undefined,
            }}
            className="lg:col-span-6 bg-white border border-gray-100 rounded-xl p-5 shadow-xs flex flex-col min-h-0"
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 shrink-0">
              <h3 className="text-sm font-bold text-[#102025] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Requires Attention</span>
              </h3>
            </div>

            <div className="space-y-2.5 overflow-y-auto pr-1 -mr-1 pt-3 min-h-0 flex-1 attention-records-scroll">
              <div
                onClick={() =>
                  navigate(
                    '/business-owner/operations/cash-float-requests?status=Pending Review'
                  )
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(
                      '/business-owner/operations/cash-float-requests?status=Pending Review'
                    );
                  }
                }}
                className="p-3 bg-amber-50/70 hover:bg-amber-50 border border-amber-200/80 hover:border-amber-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-gray-900 group-hover:text-amber-900 transition-colors">
                      {pendingCashFloatCount} Cash / Float request awaiting review
                    </div>
                    <div className="text-[11px] text-gray-600">
                      Kelvin Phiri • ZMW 8,000.00 Float
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>

              <div
                onClick={() =>
                  navigate(
                    '/business-owner/operations/cash-float-requests?status=Approved'
                  )
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(
                      '/business-owner/operations/cash-float-requests?status=Approved'
                    );
                  }
                }}
                className="p-3 bg-blue-50/60 hover:bg-blue-50 border border-blue-200/80 hover:border-blue-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-gray-900 group-hover:text-blue-900 transition-colors">
                      {approvedCashFloatCount} Approved Cash / Float request ready
                      for processing
                    </div>
                    <div className="text-[11px] text-gray-600">
                      Natasha Zulu • ZMW 5,000.00 Cash
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-blue-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>

              <div
                onClick={() =>
                  navigate('/business-owner/people/attendance?tab=eod')
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate('/business-owner/people/attendance?tab=eod');
                  }
                }}
                className="p-3 bg-amber-50/70 hover:bg-amber-50 border border-amber-200/80 hover:border-amber-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-gray-900 group-hover:text-amber-900 transition-colors">
                      3 Agents have not submitted End-of-Day reports
                    </div>
                    <div className="text-[11px] text-gray-600">
                      Kelvin Phiri, Natasha Zulu and Mwansa Tembo
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>

              <div
                onClick={() =>
                  navigate(
                    '/business-owner/organization/devices?status=Available'
                  )
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(
                      '/business-owner/organization/devices?status=Available'
                    );
                  }
                }}
                className="p-3 bg-blue-50/60 hover:bg-blue-50 border border-blue-200/80 hover:border-blue-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-gray-900 group-hover:text-blue-900 transition-colors">
                      2 Devices are available but not assigned
                    </div>
                    <div className="text-[11px] text-gray-600">
                      PAX A920 Smart POS B2 and Samsung Galaxy XCover Pro
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-blue-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>

              <div
                onClick={() =>
                  navigate(
                    '/business-owner/organization/stores?tab=booths&search=Booth%203'
                  )
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(
                      '/business-owner/organization/stores?tab=booths&search=Booth%203'
                    );
                  }
                }}
                className="p-3 bg-amber-50/70 hover:bg-amber-50 border border-amber-200/80 hover:border-amber-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-gray-900 group-hover:text-amber-900 transition-colors">
                      1 Booth has no assigned Agent
                    </div>
                    <div className="text-[11px] text-gray-600">
                      Booth 3 – Express Walk-in Desk
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>

              <div
                onClick={() =>
                  navigate(
                    '/business-owner/transactions/all?status=Pending%20Confirmation'
                  )
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(
                      '/business-owner/transactions/all?status=Pending%20Confirmation'
                    );
                  }
                }}
                className="p-3 bg-blue-50/60 hover:bg-blue-50 border border-blue-200/80 hover:border-blue-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-gray-900 group-hover:text-blue-900 transition-colors">
                      3 Transactions are awaiting confirmation
                    </div>
                    <div className="text-[11px] text-gray-600">
                      Total transaction value: ZMW 12,500.00
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-blue-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>

              {notCheckedInAgents.length > 0 && (
                <div
                  onClick={() =>
                    navigate('/business-owner/people/attendance?tab=attendance')
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(
                        '/business-owner/people/attendance?tab=attendance'
                      );
                    }
                  }}
                  className="p-3 bg-gray-50 hover:bg-gray-100/80 border border-gray-200 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-gray-900 group-hover:text-gray-950 transition-colors">
                        {notCheckedInAgents.length === 1
                          ? '1 Agent not checked in today'
                          : `${notCheckedInAgents.length} Agents not checked in today`}
                      </div>
                      <div className="text-[11px] text-gray-600">
                        {formatNotCheckedInSubtitle(notCheckedInAgents)}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-500 group-hover:text-gray-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </div>
              )}

              <div
                onClick={() => navigate('/business-owner/operations/live')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate('/business-owner/operations/live');
                  }
                }}
                className="p-3 bg-blue-50/60 hover:bg-blue-50 border border-blue-200/80 hover:border-blue-300 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-gray-900 group-hover:text-blue-900 transition-colors">
                      2 Requests Finding an Agent
                    </div>
                    <div className="text-[11px] text-gray-600">
                      Chanda Mulenga, Lombe Kasonde • Automated matching in
                      progress
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-blue-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>
            </div>
          </div>

          <div
            ref={agentAvailabilityRef}
            className="lg:col-span-6 bg-white border border-gray-100 rounded-xl p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0D93AA]" />
                <h3 className="text-sm font-bold text-[#102025]">
                  Agent Availability
                </h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/business-owner/people/agents')}
                className="text-xs font-semibold text-[#0D93AA] hover:text-[#0b8296] cursor-pointer flex items-center gap-1 transition-colors"
              >
                <span>View All Agents</span>
                <ChevronRight size={13} />
              </button>
            </div>

            <div className="p-3.5 bg-gray-50/70 border border-gray-200/70 rounded-xl space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-gray-600 uppercase tracking-wider text-[11px]">
                  Total Agents
                </span>
                <span className="text-sm font-bold text-[#102025]">8</span>
              </div>
              <div className="h-2.5 w-full bg-gray-200 rounded-full overflow-hidden flex">
                <div style={{ width: '50%' }} className="bg-emerald-500 h-full" />
                <div style={{ width: '25%' }} className="bg-[#0D93AA] h-full" />
                <div style={{ width: '25%' }} className="bg-gray-400 h-full" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <div className="p-2 bg-white rounded-lg border border-gray-100">
                  <div className="text-[10px] font-bold text-gray-400 uppercase">
                    Online
                  </div>
                  <div className="text-sm font-bold text-[#102025]">6</div>
                </div>
                <div className="p-2 bg-white rounded-lg border border-emerald-100">
                  <div className="text-[10px] font-bold text-emerald-600 uppercase">
                    Available
                  </div>
                  <div className="text-sm font-bold text-emerald-700">4</div>
                </div>
                <div className="p-2 bg-white rounded-lg border border-cyan-100">
                  <div className="text-[10px] font-bold text-[#0D93AA] uppercase">
                    Active Request
                  </div>
                  <div className="text-sm font-bold text-[#0D93AA]">2</div>
                </div>
                <div className="p-2 bg-white rounded-lg border border-gray-100">
                  <div className="text-[10px] font-bold text-gray-500 uppercase">
                    Offline
                  </div>
                  <div className="text-sm font-bold text-gray-600">2</div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {[
                {
                  id: 'TB-AGT-1024',
                  name: 'Kelvin Phiri',
                  status: 'On Active Request (Pickup)',
                  badgeClass:
                    'bg-cyan-50 text-[#0D93AA] border-cyan-200',
                },
                {
                  id: 'TB-AGT-1055',
                  name: 'Brian Lungu',
                  status: 'Available',
                  badgeClass:
                    'bg-emerald-50 text-emerald-700 border-emerald-200',
                },
                {
                  id: 'TB-AGT-1062',
                  name: 'Natasha Zulu',
                  status: 'On Active Request (Pickup)',
                  badgeClass:
                    'bg-cyan-50 text-[#0D93AA] border-cyan-200',
                },
                {
                  id: 'TB-AGT-1064',
                  name: 'Joseph Kaunda',
                  status: 'Available',
                  badgeClass:
                    'bg-emerald-50 text-emerald-700 border-emerald-200',
                },
              ].map((agent) => (
                <div
                  key={agent.id}
                  onClick={() => navigate(`/business-owner/agents/${agent.id}`)}
                  className="flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-50 border border-transparent hover:border-gray-100 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#0D93AA]/10 text-[#0D93AA] font-bold text-xs flex items-center justify-center shrink-0">
                      {agent.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#102025]">
                        {agent.name}
                      </div>
                      <div className="text-[10px] text-gray-400 font-mono">
                        {agent.id}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${agent.badgeClass}`}
                    >
                      {agent.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <MonthlyRevenueOverviewChart year={selectedYear} />
        <MobileMoneyTransactionMatrix year={selectedYear} />
      </div>
    </div>
  );
};
