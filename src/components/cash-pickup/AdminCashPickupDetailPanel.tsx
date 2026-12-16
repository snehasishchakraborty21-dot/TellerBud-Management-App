import React from 'react';
import { ArrowLeft, AlertCircle, RefreshCw } from 'lucide-react';
import {
  LIVE_ADMIN_CASH_PICKUP_DEADLINE_PASSED_LABEL,
  LIVE_ADMIN_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL,
  LIVE_ADMIN_CASH_PICKUP_SCOPE_LABEL,
  adminCashPickupDispatchSummaryLabel,
  adminCashPickupHoldStateDescription,
  adminCashPickupHoldStateLabel,
  adminCashPickupStatusLabel,
  formatAdminCashPickupAssignment,
} from '../../auth/adminCashPickup';
import type { AdminCashPickupRequestView } from '../../types/adminCashPickup';
import {
  ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN,
} from '../../types/adminCashPickup';
import { formatWithdrawalDate } from '../../utils/formatters';

interface AdminCashPickupDetailPanelProps {
  request: AdminCashPickupRequestView | null;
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

export const AdminCashPickupDetailPanel: React.FC<
  AdminCashPickupDetailPanelProps
> = ({
  request,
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
          Loading Cash Pickup details…
        </p>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to list
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">
            Cash Pickup unavailable
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This request was not found, is ambiguous across multiple documents, or cannot be shown from the allowlisted Admin read.'}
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
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  const businessUnknown =
    request.assignment.state === ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to list
        </button>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        )}
      </div>

      <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
        <p>
          {LIVE_ADMIN_CASH_PICKUP_SCOPE_LABEL}. Read-only — no reassignment,
          force-complete, cancellation, approval, payout, or wallet controls.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Latest refresh failed ({error}). Showing the last loaded request may
            be stale. A failed get never substitutes a different row.
          </p>
        </div>
      )}

      {request.acceptanceDeadlinePassed && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{LIVE_ADMIN_CASH_PICKUP_DEADLINE_PASSED_LABEL}</p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div>
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Reference
            </div>
            <div className="font-mono text-sm font-bold text-[#0D93AA]">
              {request.requestId}
            </div>
          </div>
          <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-cyan-50 text-[#0D93AA] border-cyan-200">
            {adminCashPickupStatusLabel(request.status)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Amount">ZMW {request.amount}</Fact>
          <Fact label="Vendor">
            {request.vendorName} ({request.vendorCode}) ·{' '}
            {request.vendorType.toUpperCase()}
          </Fact>
          <Fact label="Transaction type">{request.transactionType}</Fact>
          <Fact label="Reservation fee">
            {request.reservationFee != null
              ? `ZMW ${request.reservationFee}`
              : '—'}
          </Fact>
          <Fact label="Assignment">
            {formatAdminCashPickupAssignment(request.assignment)}
          </Fact>
          <Fact label="Assigned at">
            {request.assignedAt
              ? formatWithdrawalDate(request.assignedAt)
              : request.assignment.assignedAt
                ? formatWithdrawalDate(request.assignment.assignedAt)
                : '—'}
          </Fact>
          <Fact label="Created">
            {request.createdAt
              ? formatWithdrawalDate(request.createdAt)
              : '—'}
          </Fact>
          <Fact label="Completed">
            {request.completedAt
              ? formatWithdrawalDate(request.completedAt)
              : '—'}
          </Fact>
          <Fact label="Cancelled">
            {request.cancelledAt
              ? formatWithdrawalDate(request.cancelledAt)
              : '—'}
          </Fact>
          <Fact label="Expired">
            {request.expiredAt
              ? formatWithdrawalDate(request.expiredAt)
              : '—'}
          </Fact>
        </div>

        {businessUnknown && (
          <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900">
            <p className="font-semibold">Business assignment unavailable</p>
            <p className="mt-1 leading-relaxed">
              {request.assignment.businessUnknownNote}
            </p>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">
          Saved dispatch ledger
        </h3>
        <p className="text-xs text-gray-600 leading-relaxed">
          {request.dispatch.note}
        </p>
        <div className="text-xs font-semibold text-gray-900">
          {adminCashPickupDispatchSummaryLabel(request.dispatch.summary)}
        </div>
        <p className="text-[11px] text-gray-400 font-mono">
          ledgerStatus:{' '}
          {request.dispatch.ledgerStatus ?? 'null'}
        </p>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          Not a live Agent offer countdown and not a guarantee that offers
          remain open.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">
          Provider confirmation
        </h3>
        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_ADMIN_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL}
        </p>
        <div className="text-xs font-semibold text-gray-900">
          {request.hasProviderConfirmation
            ? 'Agent entered a provider reference'
            : 'No Agent-entered provider confirmation recorded'}
        </div>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {request.providerConfirmationNote}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">Wallet hold state</h3>
        <div className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-gray-50 text-gray-700 border-gray-200">
          {adminCashPickupHoldStateLabel(request.holdState)}
        </div>
        <p className="text-xs text-gray-600 leading-relaxed">
          {adminCashPickupHoldStateDescription(request.holdState)}
        </p>
      </div>
    </div>
  );
};
