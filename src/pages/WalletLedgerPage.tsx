import React, { useState, useMemo, useCallback } from 'react';
import {
  getMockLedgerKpis,
  listMockAuthoritativeLedger,
} from '../data/mockWalletLedgerData';
import { LedgerSummaryKPIs } from '../types/walletLedger';
import { WalletLedgerKPICards } from '../components/wallet-ledger/WalletLedgerKPICards';
import {
  WalletLedgerFilters,
  WalletLedgerFilterState,
} from '../components/wallet-ledger/WalletLedgerFilters';
import { WalletLedgerTable } from '../components/wallet-ledger/WalletLedgerTable';
import { useAuth } from '../context/AuthContext';
import {
  isLiveFirebaseSession,
  LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE,
} from '../auth/liveFinancialSession';
import { isLiveFirebaseSuperAdminSession } from '../auth/liveSuperAdminSession';
import {
  isLiveFirebaseBusinessAdminSession,
  isLiveFirebaseBusinessOwnerSession,
} from '../auth/liveOwnerSession';
import { LiveUnavailablePage } from '../components/admin/LiveUnavailablePage';
import { LiveBusinessWalletLedger } from '../components/wallet-ledger/LiveBusinessWalletLedger';

export const WalletLedgerPage: React.FC = () => {
  const { currentUser } = useAuth();
  const liveFirebaseSession = isLiveFirebaseSession(currentUser);

  // Filter state
  const [filters, setFilters] = useState<WalletLedgerFilterState>({
    walletType: 'ALL',
    entryType: 'ALL',
    reconciliation: 'ALL',
    dateFrom: '',
    dateTo: '',
  });

  // Loading / refreshing state
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const ledgerRecords = useMemo(
    () => listMockAuthoritativeLedger(currentUser),
    [currentUser]
  );
  const ledgerKpis: LedgerSummaryKPIs = useMemo(
    () => getMockLedgerKpis(currentUser),
    [currentUser]
  );

  // Filter handlers
  const handleFilterChange = useCallback(
    (newFilters: Partial<WalletLedgerFilterState>) => {
      setFilters((prev) => ({ ...prev, ...newFilters }));
    },
    []
  );

  const handleClearFilters = useCallback(() => {
    setFilters({
      walletType: 'ALL',
      entryType: 'ALL',
      reconciliation: 'ALL',
      dateFrom: '',
      dateTo: '',
    });
  }, []);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 400);
  }, []);

  // Filtered dataset
  const filteredRecords = useMemo(() => {
    return ledgerRecords.filter((item) => {
      // 1. Wallet Type
      if (filters.walletType !== 'ALL') {
        if (item.walletType !== filters.walletType) {
          return false;
        }
      }

      // 2. Entry Type
      if (filters.entryType !== 'ALL') {
        if (item.entryType !== filters.entryType) {
          return false;
        }
      }

      // 3. Reconciliation State
      if (filters.reconciliation !== 'ALL') {
        if (item.reconciliation !== filters.reconciliation) {
          return false;
        }
      }

      // 4. Date Range
      if (filters.dateFrom) {
        const itemTime = new Date(item.rawDate).getTime();
        const fromTime = new Date(filters.dateFrom).getTime();
        if (itemTime < fromTime) {
          return false;
        }
      }

      if (filters.dateTo) {
        const itemTime = new Date(item.rawDate).getTime();
        // End of the day
        const toTime = new Date(`${filters.dateTo}T23:59:59.999Z`).getTime();
        if (itemTime > toTime) {
          return false;
        }
      }

      return true;
    });
  }, [filters, ledgerRecords]);

  // Export filtered records to CSV
  const handleExport = useCallback(() => {
    if (liveFirebaseSession || filteredRecords.length === 0) {
      return;
    }

    const headers = [
      'Ledger Entry Reference',
      'Timestamp',
      'Account Holder',
      'Wallet ID',
      'Wallet Type',
      'Entry Type',
      'Direction',
      'Source Reference',
      'Reversal Reference',
      'Debit (ZMW)',
      'Credit (ZMW)',
      'Balance After (ZMW)',
      'Reconciliation State',
      'Reconciliation Notes',
    ];

    const rows = filteredRecords.map((r) => [
      `"${r.ledgerEntry}"`,
      `"${r.timestamp}"`,
      `"${r.holderName.replace(/"/g, '""')}"`,
      `"${r.walletId}"`,
      `"${r.walletType}"`,
      `"${r.entryType}"`,
      `"${r.direction}"`,
      `"${r.sourceReference}"`,
      `"${r.originalLedgerReference || ''}"`,
      r.debit !== null && r.direction !== 'Hold Memo' ? r.debit.toFixed(2) : '—',
      r.credit !== null && r.direction !== 'Hold Memo' ? r.credit.toFixed(2) : '—',
      r.balanceAfter.toFixed(2),
      `"${r.reconciliation}"`,
      `"${(r.reconciliationNotes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `tellerbud-wallet-ledger-${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredRecords, liveFirebaseSession]);

  if (
    isLiveFirebaseSuperAdminSession(currentUser) ||
    isLiveFirebaseBusinessOwnerSession(currentUser) ||
    isLiveFirebaseBusinessAdminSession(currentUser)
  ) {
    return <LiveBusinessWalletLedger />;
  }

  if (liveFirebaseSession) {
    return (
      <LiveUnavailablePage title="Wallet Ledger unavailable">
        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE}
        </p>
      </LiveUnavailablePage>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full select-none">
      {/* 1. Five compact KPI Cards (Frozen upper section) */}
      <div className="shrink-0">
        <WalletLedgerKPICards kpis={ledgerKpis} />
      </div>

      {/* 2. Compact Search & Filter Section (Frozen upper section) */}
      <div className="shrink-0">
        <WalletLedgerFilters
          filters={filters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          onRefresh={handleRefresh}
          onExport={handleExport}
          isRefreshing={isRefreshing}
          filteredCount={filteredRecords.length}
        />
      </div>

      {/* 3. Read-Only Ledger Table (Flex-1 container with sticky thead, scrollable rows, and fixed pagination) */}
      <WalletLedgerTable
        records={filteredRecords}
        totalEntriesCount={ledgerKpis.totalLedgerEntries}
      />
    </div>
  );
};
