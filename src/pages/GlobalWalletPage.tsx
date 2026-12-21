import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw,
  Search,
  X,
  FileText,
  PlusCircle,
  ArrowUpRight,
  Calendar,
} from 'lucide-react';
import { adminService } from '../services/adminService';
import {
  BusinessWallet,
  BusinessWalletLedgerEntry,
  GlobalWalletActivity,
  GlobalWalletTransactionType,
} from '../types/admin';
import { formatZMW, formatZmwListingAmount } from '../utils/formatters';
import { ActivityDetailsModal } from '../components/wallet/ActivityDetailsModal';
import { useAuth } from '../context/AuthContext';
import {
  isLiveFirebaseSession,
  LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE,
} from '../auth/liveFinancialSession';
import {
  isLiveFirebaseBusinessAdminSession,
  isLiveFirebaseBusinessOwnerSession,
} from '../auth/liveOwnerSession';
import { LiveUnavailablePage } from '../components/admin/LiveUnavailablePage';
import { LiveSharedGlobalWalletOverview } from '../components/wallet/LiveSharedGlobalWalletOverview';

// Allowed transaction types in the Global Wallet
const ALLOWED_WALLET_TYPES: GlobalWalletTransactionType[] = [
  'Funding',
  'Charge',
  'Commission',
  'Withdrawal',
  'Business Wallet Funding',
  'TellerBud Charge',
];

export const GlobalWalletPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const liveFirebaseSession = isLiveFirebaseSession(currentUser);
  const liveOwnerOrAdminWallet =
    isLiveFirebaseBusinessOwnerSession(currentUser) ||
    isLiveFirebaseBusinessAdminSession(currentUser);
  const [wallet, setWallet] = useState<BusinessWallet | null>(null);
  const [activities, setActivities] = useState<GlobalWalletActivity[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<BusinessWalletLedgerEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(!liveFirebaseSession);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filters for Recent Wallet Activity
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedDirection, setSelectedDirection] = useState<'ALL' | 'Credit' | 'Debit'>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');

  // Modals
  const [selectedActivity, setSelectedActivity] = useState<GlobalWalletActivity | null>(null);
  const [isLedgerOpen, setIsLedgerOpen] = useState<boolean>(false);

  // Trigger element references for accessibility restoration
  const addFundsBtnRef = useRef<HTMLButtonElement | null>(null);
  const withdrawalBtnRef = useRef<HTMLButtonElement | null>(null);
  const ledgerBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastActiveTriggerRef = useRef<HTMLElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);

  // Reset scroll to top when filters change
  useEffect(() => {
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollTop = 0;
    }
  }, [searchQuery, selectedType, selectedDirection, selectedStatus, fromDate, toDate]);

  // Prevent background scrolling while any modal is active
  useEffect(() => {
    if (selectedActivity || isLedgerOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [selectedActivity, isLedgerOpen]);

  const loadData = async () => {
    if (isLiveFirebaseSession(currentUser)) {
      setWallet(null);
      setActivities([]);
      setLedgerEntries([]);
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }
    try {
      const businessId = currentUser?.businessId || 'BIZ-LUS-001';
      const [walletData, activitiesData, ledgerData] = await Promise.all([
        adminService.getBusinessWallet(businessId, currentUser),
        adminService.getGlobalWalletActivities(businessId, currentUser),
        adminService.getBusinessWalletLedger(businessId, currentUser),
      ]);
      setWallet(walletData);
      setActivities(activitiesData);
      setLedgerEntries(ledgerData);
    } catch (err) {
      console.error('Failed to load global wallet data', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (liveFirebaseSession) {
      setWallet(null);
      setActivities([]);
      setLedgerEntries([]);
      setIsLoading(false);
      return;
    }
    loadData();
    const unsubscribe = adminService.subscribe(() => {
      loadData();
    });
    return () => unsubscribe();
  }, [liveFirebaseSession, currentUser?.businessId, currentUser?.authSource]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData();
  };

  // Only include genuine wallet transaction types (strictly filter out operational customer/agent cash)
  const validWalletActivities = useMemo(() => {
    return activities.filter((act) => ALLOWED_WALLET_TYPES.includes(act.transactionType));
  }, [activities]);

  // Filtered Activities
  const filteredActivities = useMemo(() => {
    return validWalletActivities.filter((act) => {
      // Search
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesRef = act.reference.toLowerCase().includes(query);
        const matchesDesc = act.description.toLowerCase().includes(query);
        const matchesType = act.transactionType.toLowerCase().includes(query);
        const matchesInitiator = act.initiatedBy?.name.toLowerCase().includes(query) ?? false;
        const matchesAgent = act.agent?.name.toLowerCase().includes(query) ?? false;
        const matchesProvider = act.externalProvider?.toLowerCase().includes(query) ?? false;
        const matchesAccount = act.mobileMoneyNumber?.toLowerCase().includes(query) ?? false;

        if (
          !matchesRef &&
          !matchesDesc &&
          !matchesType &&
          !matchesInitiator &&
          !matchesAgent &&
          !matchesProvider &&
          !matchesAccount
        ) {
          return false;
        }
      }

      // Type filter
      if (selectedType !== 'ALL') {
        if (selectedType === 'Funding' && act.transactionType !== 'Funding' && act.transactionType !== 'Business Wallet Funding') {
          return false;
        } else if (selectedType === 'Charge' && act.transactionType !== 'Charge' && act.transactionType !== 'TellerBud Charge') {
          return false;
        } else if ((selectedType === 'Commission' || selectedType === 'Service Earnings') && act.transactionType !== 'Commission') {
          return false;
        } else if (selectedType !== 'Funding' && selectedType !== 'Charge' && selectedType !== 'Commission' && selectedType !== 'Service Earnings' && act.transactionType !== selectedType) {
          return false;
        }
      }

      // Status filter
      if (selectedStatus !== 'ALL' && act.status !== selectedStatus) {
        return false;
      }

      // Direction filter
      if (selectedDirection === 'Credit' && (!act.credit || act.credit <= 0)) {
        return false;
      }
      if (selectedDirection === 'Debit' && (!act.debit || act.debit <= 0)) {
        return false;
      }

      // Date Range filter
      if (fromDate && act.rawDate < fromDate) {
        return false;
      }
      if (toDate && act.rawDate > toDate) {
        return false;
      }

      return true;
    });
  }, [validWalletActivities, searchQuery, selectedType, selectedStatus, selectedDirection, fromDate, toDate]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedType !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    selectedDirection !== 'ALL' ||
    fromDate !== '' ||
    toDate !== '';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedType('ALL');
    setSelectedStatus('ALL');
    setSelectedDirection('ALL');
    setFromDate('');
    setToDate('');
  };

  const openAddFunds = () => {
    navigate('/business-owner/global-wallet/add-funds');
  };

  const openWithdrawal = () => {
    navigate('/business-owner/global-wallet/request-withdrawal');
  };

  const openLedger = () => {
    navigate('/business-owner/wallets/ledger');
  };

  const openActivityDetails = (act: GlobalWalletActivity, e?: React.MouseEvent) => {
    lastActiveTriggerRef.current = (e?.currentTarget as HTMLElement) || (document.activeElement as HTMLElement);
    setSelectedActivity(act);
  };

  // Badge styler for Transaction Type
  const getTypeBadge = (type: GlobalWalletTransactionType) => {
    switch (type) {
      case 'Funding':
      case 'Business Wallet Funding':
        return 'bg-sky-50 text-sky-800 border-sky-200';
      case 'Withdrawal':
        return 'bg-purple-50 text-purple-800 border-purple-200';
      case 'Charge':
      case 'TellerBud Charge':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Commission':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  // Badge styler for Status
  const getStatusBadge = (status: GlobalWalletActivity['status']) => {
    switch (status) {
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Pending':
      case 'Processing':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  if (liveOwnerOrAdminWallet) {
    return <LiveSharedGlobalWalletOverview />;
  }

  if (liveFirebaseSession) {
    return (
      <LiveUnavailablePage title="Global Wallet unavailable">
        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE}
        </p>
        <p className="text-xs text-gray-600 leading-relaxed">
          Mock balances, activity rows, funding, withdrawals, and ledger
          shortcuts are blocked in live Management sessions. No business scope is
          inferred from this URL.
        </p>
      </LiveUnavailablePage>
    );
  }

  if (isLoading || !wallet) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin text-sky-700 mb-3" />
        <p className="text-sm font-medium">Loading Global Wallet...</p>
      </div>
    );
  }

  const currentAvailableBalance = wallet.currentBalance ?? 164350.0;

  return (
    <div id="global-wallet-page" className="h-full flex flex-col min-h-0 md:overflow-hidden overflow-y-auto p-3 sm:p-4 lg:p-5 gap-2 w-full max-w-none select-none box-border">
      {/* 1. Full-width Global Wallet Summary Card: Target height ~72-78px (Frozen) */}
      <div
        id="global-wallet-summary-card"
        className="shrink-0 w-full bg-white border border-slate-200 rounded-2xl shadow-xs px-5 sm:px-6 py-3 sm:py-3.5 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-3 min-h-[72px] lg:h-[76px]"
      >
        {/* Available Balance: Single Horizontal Line (Label + Amount) */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">
            Available Balance
          </span>
          <span className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight font-mono whitespace-nowrap">
            {formatZMW(currentAvailableBalance)}
          </span>
        </div>

        {/* Primary Action Buttons & Refresh: Vertically Centred */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Add Funds: Primary Button */}
          <button
            ref={addFundsBtnRef}
            id="wallet-add-funds-btn"
            type="button"
            onClick={openAddFunds}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-800 hover:bg-sky-900 rounded-xl transition-all shadow-xs cursor-pointer active:scale-98 whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4 text-sky-200" />
            <span>Add Funds</span>
          </button>

          {/* Request Withdrawal: Outlined Button */}
          <button
            ref={withdrawalBtnRef}
            id="wallet-request-withdrawal-btn"
            type="button"
            onClick={openWithdrawal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-all shadow-xs cursor-pointer active:scale-98 whitespace-nowrap"
          >
            <ArrowUpRight className="w-4 h-4 text-slate-500" />
            <span>Request Withdrawal</span>
          </button>

          {/* View Wallet Ledger: Outlined Button */}
          <button
            ref={ledgerBtnRef}
            id="wallet-view-ledger-btn"
            type="button"
            onClick={openLedger}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-all shadow-xs cursor-pointer active:scale-98 whitespace-nowrap"
          >
            <FileText className="w-4 h-4 text-slate-500" />
            <span>View Wallet Ledger</span>
          </button>

          {/* Refresh Button */}
          <button
            id="refresh-global-wallet-btn"
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-all shadow-xs disabled:opacity-60 cursor-pointer active:scale-98 whitespace-nowrap"
            aria-label="Refresh wallet balances"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 2. Recent Wallet Activity Table Section (Flex-1 min-h-0 with sticky header & scrollable records) */}
      <div
        id="recent-wallet-activity-section"
        className="flex-1 min-h-0 flex flex-col bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden w-full"
      >
        {/* Compact Title & Filter Bar: Height 34-36px controls, single horizontal row on desktop (Frozen) */}
        <div className="shrink-0 px-4 sm:px-5 py-2.5 sm:py-3 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 bg-white">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 shrink-0 whitespace-nowrap">
            Recent Wallet Activity
          </h2>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative min-w-[160px] sm:min-w-[190px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                id="activity-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reference..."
                className="w-full h-[34px] pl-8 pr-7 py-1 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-600 focus:bg-white transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Date Range: From Date */}
            <div className="h-[34px] flex items-center gap-1.5 text-xs bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="text-[10px] font-semibold text-slate-500 uppercase">From:</span>
              <input
                id="activity-from-date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="text-xs text-slate-700 bg-transparent focus:outline-none font-mono"
              />
            </div>

            {/* Date Range: To Date */}
            <div className="h-[34px] flex items-center gap-1.5 text-xs bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="text-[10px] font-semibold text-slate-500 uppercase">To:</span>
              <input
                id="activity-to-date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="text-xs text-slate-700 bg-transparent focus:outline-none font-mono"
              />
            </div>

            {/* Activity Type Filter */}
            <select
              id="activity-type-filter"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="h-[34px] px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-600 cursor-pointer"
            >
              <option value="ALL">All Types</option>
              <option value="Funding">Funding</option>
              <option value="Charge">Charge</option>
              <option value="Commission">Service Earnings</option>
              <option value="Withdrawal">Withdrawal</option>
            </select>

            {/* Direction Filter */}
            <select
              id="activity-direction-filter"
              value={selectedDirection}
              onChange={(e) => setSelectedDirection(e.target.value as 'ALL' | 'Credit' | 'Debit')}
              className="h-[34px] px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-600 cursor-pointer"
            >
              <option value="ALL">All Directions</option>
              <option value="Credit">Credit (+)</option>
              <option value="Debit">Debit (-)</option>
            </select>

            {/* Status Filter */}
            <select
              id="activity-status-filter"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="h-[34px] px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-600 cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
            </select>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="h-[34px] px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                title="Reset filters"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Table Area (Rows scroll vertically below sticky header) */}
        <div
          ref={tableScrollRef}
          tabIndex={0}
          role="region"
          aria-label="Recent Wallet Activity Table"
          className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-auto focus:outline-none"
        >
          <table className="w-full table-fixed text-left text-xs text-slate-600 min-w-[960px] border-collapse">
            <colgroup>
              <col style={{ width: '12%' }} />
              <col style={{ width: '9%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '7%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '9%' }} />
              <col style={{ width: '12%' }} />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-[#F9FAFB] shadow-[0_1px_0_0_#E2E8F0]">
              <tr className="border-b border-slate-200 text-slate-700 font-semibold uppercase tracking-wider text-[11px] bg-[#F9FAFB] h-[40px]">
                <th scope="col" style={{ width: '12%' }} className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 px-3.5 py-2 text-left align-middle whitespace-nowrap">Date &amp; Time</th>
                <th scope="col" style={{ width: '9%' }} className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 px-3.5 py-2 text-left align-middle whitespace-nowrap">Reference</th>
                <th scope="col" style={{ width: '10%' }} className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 px-3.5 py-2 text-left align-middle whitespace-nowrap">Activity / Type</th>
                <th scope="col" style={{ width: '7%' }} className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 px-3.5 py-2 text-left align-middle whitespace-nowrap">Direction</th>
                <th scope="col" style={{ width: '12%' }} className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 px-3.5 py-2 text-left align-middle whitespace-nowrap">Amount (ZMW)</th>
                <th scope="col" style={{ width: '13%' }} className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 px-3.5 py-2 text-left align-middle whitespace-nowrap">Balance After (ZMW)</th>
                <th scope="col" style={{ width: '16%' }} className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 px-3.5 py-2 text-left align-middle whitespace-nowrap">Attribution / Source</th>
                <th scope="col" style={{ width: '9%' }} className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 px-3.5 py-2 text-left align-middle whitespace-nowrap">Status</th>
                <th scope="col" style={{ width: '12%' }} className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 px-3.5 py-2 text-left align-middle whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredActivities.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                    <p className="text-sm font-medium">No wallet activity records found matching criteria.</p>
                    {hasActiveFilters && (
                      <button
                        onClick={resetFilters}
                        className="mt-2 text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                      >
                        Reset filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredActivities.map((act) => {
                  const isFundingOrWithdrawal =
                    act.transactionType === 'Funding' ||
                    act.transactionType === 'Business Wallet Funding' ||
                    act.transactionType === 'Withdrawal';

                  const isCredit = act.credit !== null && act.credit > 0;
                  const displayAmount = isCredit ? act.credit! : (act.debit || 0);

                  return (
                    <tr key={act.id} className="h-[50px] hover:bg-slate-50/80 transition-colors">
                      {/* Date & Time */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-left align-middle text-slate-700 font-medium">
                        {act.dateTime}
                      </td>

                      {/* Reference */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-left align-middle">
                        <span className="font-mono font-medium text-sky-800 bg-sky-50 px-2 py-0.5 rounded border border-sky-100">
                          {act.reference}
                        </span>
                      </td>

                      {/* Activity / Type */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-left align-middle">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${getTypeBadge(
                            act.transactionType
                          )}`}
                        >
                          {act.transactionType === 'Business Wallet Funding'
                            ? 'Funding'
                            : act.transactionType === 'TellerBud Charge'
                            ? 'Charge'
                            : act.transactionType === 'Commission'
                            ? 'Service Earnings'
                            : act.transactionType}
                        </span>
                      </td>

                      {/* Direction */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-left align-middle">
                        {isCredit ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Credit
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            Debit
                          </span>
                        )}
                      </td>

                      {/* Amount (ZMW) */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-left align-middle font-mono font-bold">
                        {isCredit ? (
                          <span className="text-emerald-600">+{formatZmwListingAmount(displayAmount)}</span>
                        ) : (
                          <span className="text-rose-600">-{formatZmwListingAmount(displayAmount)}</span>
                        )}
                      </td>

                      {/* Balance After (ZMW) */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-left align-middle font-mono font-bold text-slate-900">
                        {formatZmwListingAmount(act.balanceAfter)}
                      </td>

                      {/* Attribution / Source */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-left align-middle">
                        {isFundingOrWithdrawal ? (
                          <div className="flex items-center justify-start gap-1.5">
                            <div className="w-5 h-5 rounded-full bg-sky-100 text-sky-800 flex items-center justify-center text-[9px] font-bold shrink-0">
                              CM
                            </div>
                            <span className="font-medium text-slate-900 text-xs">
                              Chileshe Mwamba <span className="text-[10px] text-slate-400">({act.externalProvider ? act.externalProvider.split(' ')[0] : 'Owner'})</span>
                            </span>
                          </div>
                        ) : act.agent ? (
                          <div className="flex items-center justify-start gap-1.5">
                            <div className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center text-[9px] font-bold shrink-0">
                              {act.agent.avatarInitials || act.agent.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="font-medium text-slate-900 text-xs">{act.agent.name}</span>
                              <span className="text-[9px] px-1 bg-slate-100 text-slate-600 rounded font-mono">
                                {act.agent.id}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-600 font-medium">TellerBud Billing</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-left align-middle">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getStatusBadge(
                            act.status
                          )}`}
                        >
                          {act.status}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-left align-middle">
                        <div className="flex items-center justify-start">
                          <button
                            id={`view-activity-details-btn-${act.id}`}
                            onClick={(e) => openActivityDetails(act, e)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sky-800 bg-sky-50 hover:bg-sky-100 rounded-lg border border-sky-200 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span>View Details</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary (Sticky/Fixed at bottom of table container) */}
        <div className="shrink-0 px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            Showing <span className="font-semibold text-slate-700">{filteredActivities.length}</span> of{' '}
            <span className="font-semibold text-slate-700">{validWalletActivities.length}</span> recorded activities
          </div>
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* MODALS */}

      {/* 1. Activity Details Modal */}
      <ActivityDetailsModal
        activity={selectedActivity}
        isOpen={Boolean(selectedActivity)}
        onClose={() => setSelectedActivity(null)}
        triggerButtonRef={lastActiveTriggerRef as React.RefObject<HTMLButtonElement | null>}
        onActivityUpdated={(updated) => {
          setSelectedActivity(updated);
          loadData();
        }}
      />

      {/* 4. Global Wallet Ledger Modal */}
      {isLedgerOpen && (
        <div
          id="global-wallet-ledger-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="global-wallet-ledger-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setIsLedgerOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-800 flex items-center justify-center shrink-0 border border-sky-100">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="global-wallet-ledger-title" className="text-base font-bold text-slate-900">
                    Global Wallet Ledger
                  </h3>
                  <p className="text-xs text-slate-500">
                    {wallet.businessName} ({wallet.businessId}) — Central Core Ledger
                  </p>
                </div>
              </div>
              <button
                id="close-wallet-ledger-modal"
                onClick={() => setIsLedgerOpen(false)}
                aria-label="Close Global Wallet Ledger"
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Ledger Balances Ribbon */}
            <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs shrink-0">
              <div>
                <span className="text-[10px] uppercase text-slate-400 block font-semibold">Available Balance</span>
                <span className="font-bold text-slate-900 font-mono text-sm">{formatZMW(currentAvailableBalance)}</span>
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                Currency: <span className="font-semibold text-slate-700">{wallet.currency}</span>
              </div>
            </div>

            {/* Ledger Table */}
            <div className="overflow-y-auto flex-1 max-h-[500px]">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-700 uppercase tracking-wider sticky top-0 border-b border-slate-200">
                  <tr>
                    <th scope="col" className="px-4 py-3">Reference</th>
                    <th scope="col" className="px-4 py-3">Timestamp</th>
                    <th scope="col" className="px-4 py-3">Type</th>
                    <th scope="col" className="px-4 py-3">Description</th>
                    <th scope="col" className="px-4 py-3 text-left amount-heading">Debit (ZMW)</th>
                    <th scope="col" className="px-4 py-3 text-left amount-heading">Credit (ZMW)</th>
                    <th scope="col" className="px-4 py-3 text-left amount-heading">Balance After (ZMW)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono font-medium text-sky-800">
                        {entry.reference}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {entry.timestamp}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                          {entry.type === 'Commission' ? 'Service Earnings' : entry.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 max-w-xs text-slate-600">
                        {entry.description}
                      </td>
                      <td className="px-4 py-3 text-left font-mono font-medium amount-cell">
                        {entry.direction === 'Debit' ? (
                          <span className="text-rose-600">-{formatZmwListingAmount(entry.amount)}</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-left font-mono font-medium amount-cell">
                        {entry.direction === 'Credit' ? (
                          <span className="text-emerald-600">+{formatZmwListingAmount(entry.amount)}</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-left font-mono font-semibold text-slate-900 amount-cell">
                        {formatZmwListingAmount(entry.balanceAfter)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Modal Footer */}
            <div className="p-3 sm:p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
              <span className="text-xs text-slate-500">
                {ledgerEntries.length} chronological ledger records
              </span>
              <button
                id="close-ledger-bottom-btn"
                type="button"
                onClick={() => setIsLedgerOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
