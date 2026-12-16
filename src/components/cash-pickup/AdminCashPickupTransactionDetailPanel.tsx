import React from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  LIVE_ADMIN_CP_TXN_FEE_NOTE,
  LIVE_ADMIN_CP_TXN_SCOPE_LABEL,
  LIVE_ADMIN_CP_TXN_SNAPSHOT_NOTE,
  LIVE_ADMIN_CP_TXN_STATUS_NOTE,
  adminCashPickupTxnTransactionTypeLabel,
  adminCashPickupTxnUiStatusLabel,
  formatAdminCashPickupTxnAmount,
  formatAdminCashPickupTxnCompletedAt,
} from '../../auth/adminCashPickupTransactions';
import {
  formatAdminCashPickupAgentName,
  formatAdminCashPickupAssignmentUnavailable,
  formatAdminNullableText,
  formatAdminSavedMoney,
} from '../../auth/adminNullableDisplay';
import type { AdminCompletedCashPickupTransactionView } from '../../types/adminCashPickupTransactions';

export interface AdminCashPickupTransactionDetailPanelProps {
  transaction: AdminCompletedCashPickupTransactionView | null;
  loading?: boolean;
  error?: string | null;
  onBack: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
      <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
        {label}
      </span>
      <div className="text-xs font-semibold text-gray-900">{children}</div>
    </div>
  );
}

export const AdminCashPickupTransactionDetailPanel: React.FC<
  AdminCashPickupTransactionDetailPanelProps
> = ({
  transaction,
  loading = false,
  error = null,
  onBack,
  onRefresh,
  isRefreshing = false,
}) => {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading completed Cash Pickup…
        </p>
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Completed Cash Pickup
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">
            Cash Pickup transaction unavailable
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This Cash Pickup transaction was not found for the selected Business, or cannot be shown from the allowlisted completed read (foreign, stale, or legacy).'}
          </p>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Completed Cash Pickup
        </button>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
            />
            Refresh
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div>
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Request reference
            </div>
            <div className="font-mono text-sm font-bold text-[#0D93AA]">
              {transaction.requestId}
            </div>
            <div className="font-mono text-[11px] text-gray-400 mt-0.5">
              {transaction.transactionId}
            </div>
          </div>
          <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
            {adminCashPickupTxnUiStatusLabel()}
          </span>
        </div>

        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_ADMIN_CP_TXN_SCOPE_LABEL}. {LIVE_ADMIN_CP_TXN_STATUS_NOTE}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Completed">
            {formatAdminCashPickupTxnCompletedAt(transaction.completedAt)}
          </Fact>
          <Fact label="Transaction type">
            {adminCashPickupTxnTransactionTypeLabel(transaction.transactionType)}
          </Fact>
          <Fact label="Vendor">
            {formatAdminNullableText(transaction.vendorName)} (
            {formatAdminNullableText(transaction.vendorCode)}) ·{' '}
            {transaction.vendorType.toUpperCase()}
          </Fact>
          <Fact label="Principal amount">
            {formatAdminCashPickupTxnAmount(transaction)}
          </Fact>
          <Fact label="Agent snapshot">
            {formatAdminCashPickupAgentName(transaction.assigned)}
            <div className="font-mono text-[11px] font-normal text-gray-500 mt-0.5">
              {transaction.assigned.publicAgentId}
            </div>
          </Fact>
          <Fact label="Assignment snapshot">
            {formatAdminCashPickupAssignmentUnavailable(transaction.assigned)}
          </Fact>
          <Fact label="Reservation fee (saved)">
            {formatAdminSavedMoney(transaction.reservationFee)}
          </Fact>
          <Fact label="Agent-visible share (saved)">
            {formatAdminSavedMoney(transaction.agentVisibleShare)}
          </Fact>
        </div>

        <p className="text-[11px] text-gray-400 leading-relaxed">
          {LIVE_ADMIN_CP_TXN_FEE_NOTE}
        </p>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {transaction.feeFieldsNote}
        </p>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {LIVE_ADMIN_CP_TXN_SNAPSHOT_NOTE}
        </p>
      </div>
    </div>
  );
};
