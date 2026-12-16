import React from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  LIVE_ADMIN_PEER_CF_RECEIPT_NOTE,
  LIVE_ADMIN_PEER_CF_SCOPE_NOTE,
  LIVE_ADMIN_PEER_CF_SNAPSHOT_NOTE,
  LIVE_ADMIN_PEER_CF_STATUS_NOTE,
  formatAdminPeerCashFloatAmount,
  formatAdminPeerCashFloatCompletedAt,
  adminPeerCashFloatRequestTypeLabel,
  adminPeerCashFloatUiStatusLabel,
} from '../../auth/adminPeerCashFloatTransactions';
import type { AdminCompletedPeerCashFloatView } from '../../types/adminPeerCashFloatTransactions';
import {
  formatAdminNamedAgent,
  formatAdminNullableText,
} from '../../auth/adminNullableDisplay';
export interface AdminPeerCashFloatTransactionDetailPanelProps {
  transaction: AdminCompletedPeerCashFloatView | null;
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

function ParticipantBlock({
  title,
  participant,
}: {
  title: string;
  participant: AdminCompletedPeerCashFloatView['requester'];
}) {
  const storeName = participant.storeName?.trim() || '';
  const boothName = participant.boothName?.trim() || '';
  const storeId = participant.storeId?.trim() || '';
  const boothId = participant.boothId?.trim() || '';
  const hasPlacement =
    !!storeName || !!boothName || !!storeId || !!boothId;

  return (
    <div className="space-y-2">
      <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
        {title}
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Fact label="Public Agent">
          {formatAdminNamedAgent(participant)}
          <div className="font-mono text-[11px] font-normal text-gray-500 mt-0.5">
            {participant.publicAgentId}
          </div>
        </Fact>
        {participant.businessId ? (
          <Fact label="Business ID">
            <span className="font-mono text-[11px]">{participant.businessId}</span>
          </Fact>
        ) : null}
        <Fact label="Store">
          {formatAdminNullableText(storeName || null)}
          {storeId ? (
            <div className="font-mono text-[11px] font-normal text-gray-500 mt-0.5">
              {storeId}
            </div>
          ) : null}
        </Fact>
        <Fact label="Booth">
          {formatAdminNullableText(boothName || null)}
          {boothId ? (
            <div className="font-mono text-[11px] font-normal text-gray-500 mt-0.5">
              {boothId}
            </div>
          ) : null}
        </Fact>
        {!hasPlacement && (
          <Fact label="Placement">{formatAdminNullableText(null)}</Fact>
        )}
      </div>
    </div>
  );
}

export const AdminPeerCashFloatTransactionDetailPanel: React.FC<
  AdminPeerCashFloatTransactionDetailPanelProps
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
          Loading completed Agent Liquidity…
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
          Back to Completed Agent Liquidity
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">
            Agent Liquidity transaction unavailable
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This peer Cash/Float transaction was not found for the selected Business, or cannot be shown from the allowlisted completed read (foreign, stale, or legacy).'}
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
          Back to Completed Agent Liquidity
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
              Reference
            </div>
            <div className="font-mono text-sm font-bold text-[#0D93AA]">
              {transaction.requestId}
            </div>
            <div className="font-mono text-[11px] text-gray-400 mt-0.5">
              {transaction.transactionId}
            </div>
          </div>
          <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
            {adminPeerCashFloatUiStatusLabel()}
          </span>
        </div>

        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_ADMIN_PEER_CF_SCOPE_NOTE}
        </p>
        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_ADMIN_PEER_CF_STATUS_NOTE}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Completed">
            {formatAdminPeerCashFloatCompletedAt(transaction.completedAt)}
          </Fact>
          <Fact label="Type">
            {adminPeerCashFloatRequestTypeLabel(transaction.requestType)}
          </Fact>
          <Fact label="Amount">
            {formatAdminPeerCashFloatAmount(transaction)}
          </Fact>
          <Fact label="Vendor">
            {formatAdminNullableText(transaction.vendorName)}
            {transaction.vendorName?.trim() ? (
              <div className="text-[11px] font-medium text-gray-500 mt-0.5">
                {formatAdminNullableText(transaction.vendorCode)}
              </div>
            ) : null}
          </Fact>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <ParticipantBlock title="Requester" participant={transaction.requester} />
        <ParticipantBlock
          title="Matched Agent"
          participant={transaction.matchedAgent}
        />
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {LIVE_ADMIN_PEER_CF_SNAPSHOT_NOTE}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">
          Full-amount receipt (saved)
        </h3>
        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_ADMIN_PEER_CF_RECEIPT_NOTE}
        </p>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {transaction.receiptNote}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Received full amount">
            {transaction.receipt.receivedFullAmount ? 'Yes' : '—'}
          </Fact>
          <Fact label="Receipt amount">
            {transaction.receipt.currency} {transaction.receipt.amount}
          </Fact>
          <Fact label="Recorded">
            {formatAdminPeerCashFloatCompletedAt(transaction.receipt.recordedAt)}
          </Fact>
          <Fact label="Confirmed by">
            <span className="font-mono text-[11px]">
              {transaction.receipt.confirmedByPublicAgentId}
            </span>
          </Fact>
        </div>
      </div>
    </div>
  );
};
