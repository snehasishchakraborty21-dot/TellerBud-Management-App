import React from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  LIVE_OWNER_WALK_IN_AMOUNT_NOTE,
  LIVE_OWNER_WALK_IN_SCOPE_LABEL,
  LIVE_OWNER_WALK_IN_SNAPSHOT_NOTE,
  LIVE_OWNER_WALK_IN_STATUS_NOTE,
  formatOwnerWalkInAmount,
  formatOwnerWalkInAgent,
  formatOwnerWalkInPlacementSnapshot,
  formatOwnerWalkInRecordedAt,
  ownerWalkInTransactionTypeLabel,
  ownerWalkInUiStatusLabel,
} from '../../auth/businessOwnerWalkIn';
import type { BusinessOwnerWalkInRecordView } from '../../types/businessOwnerWalkIn';
import {
  formatAdminNullableText,
  formatAdminWalkInAgentName,
  formatAdminWalkInPlacementUnavailable,
} from '../../auth/adminNullableDisplay';

export interface WalkInActivityDetailPanelProps {
  record: BusinessOwnerWalkInRecordView | null;
  loading?: boolean;
  error?: string | null;
  onBack: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  /** Role-scoped copy — does not change authorization. */
  scopeLabel?: string;
  backLabel?: string;
  unavailableTitle?: string;
  unavailableFallback?: string;
  /** Super Admin: show Unavailable for absent nullable names and vendor fields. */
  labelUnavailableNames?: boolean;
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

/**
 * Shared Walk-In activity detail presentation for Owner and Super Admin.
 * Callers supply data from their own role-scoped callables.
 */
export const WalkInActivityDetailPanel: React.FC<
  WalkInActivityDetailPanelProps
> = ({
  record,
  loading = false,
  error = null,
  onBack,
  onRefresh,
  isRefreshing = false,
  scopeLabel = LIVE_OWNER_WALK_IN_SCOPE_LABEL,
  backLabel = 'Back to Walk-In Activity',
  unavailableTitle = 'Walk-In activity unavailable',
  unavailableFallback =
    'This Walk-In record was not found for the selected scope, or cannot be shown from the allowlisted read.',
  labelUnavailableNames = false,
}) => {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading Walk-In activity…
        </p>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {backLabel}
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">{unavailableTitle}</h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error || unavailableFallback}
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
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {backLabel}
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
          {scopeLabel}. {LIVE_OWNER_WALK_IN_STATUS_NOTE}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div>
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Reference
            </div>
            <div className="font-mono text-sm font-bold text-[#0D93AA]">
              {record.walkInId}
            </div>
          </div>
          <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-amber-50 text-amber-800 border-amber-200">
            {ownerWalkInUiStatusLabel()}
          </span>
        </div>

        <p className="text-[11px] text-gray-500 leading-relaxed">
          {record.statusDescription}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Type">
            {ownerWalkInTransactionTypeLabel(record.transactionType)}
          </Fact>
          <Fact label="Vendor">
            {labelUnavailableNames
              ? formatAdminNullableText(record.vendorName)
              : record.vendorName}
            <div className="text-[11px] font-medium text-gray-500 mt-0.5">
              {record.vendorType.toUpperCase()} ·{' '}
              {labelUnavailableNames
                ? formatAdminNullableText(record.vendorCode)
                : record.vendorCode}
            </div>
          </Fact>
          <Fact label="Amount (Agent-entered)">
            {formatOwnerWalkInAmount(record)}
          </Fact>
          <Fact label="Recorded (Africa/Lusaka)">
            {formatOwnerWalkInRecordedAt(record.recordedAt)}
          </Fact>
          <Fact label="Agent snapshot (at record)">
            {labelUnavailableNames
              ? formatAdminWalkInAgentName(record)
              : formatOwnerWalkInAgent(record)}
            <div className="font-mono text-[11px] font-medium text-gray-500 mt-0.5">
              {record.publicAgentId}
            </div>
          </Fact>
          <Fact label="Store / booth snapshot (at record)">
            {labelUnavailableNames
              ? formatAdminWalkInPlacementUnavailable(record)
              : formatOwnerWalkInPlacementSnapshot(record)}
          </Fact>
          <Fact label="Provider verification">Unverified</Fact>
          <Fact label="Provider confirmed at">—</Fact>
        </div>

        <p className="text-[11px] text-gray-400 leading-relaxed">
          {LIVE_OWNER_WALK_IN_AMOUNT_NOTE}
        </p>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {LIVE_OWNER_WALK_IN_SNAPSHOT_NOTE}
        </p>
      </div>
    </div>
  );
};
