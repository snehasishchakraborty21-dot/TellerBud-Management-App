import React from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  LIVE_OWNER_CF_TXN_EVENTS_NOTE,
  LIVE_OWNER_CF_TXN_RECEIPT_NOTE,
  LIVE_OWNER_CF_TXN_SCOPE_LABEL,
  LIVE_OWNER_CF_TXN_SNAPSHOT_NOTE,
  LIVE_OWNER_CF_TXN_STATUS_NOTE,
  formatOwnerCashFloatTxnAgent,
  formatOwnerCashFloatTxnAmount,
  formatOwnerCashFloatTxnCompletedAt,
  formatOwnerCashFloatTxnPlacement,
  ownerCashFloatTxnFulfilmentMethodLabel,
  ownerCashFloatTxnRequestTypeLabel,
  ownerCashFloatTxnUiStatusLabel,
} from '../../auth/businessOwnerCashFloatTransactions';
import type { BusinessOwnerCompletedCashFloatTransactionView } from '../../types/businessOwnerCashFloatTransactions';
import { OWNER_CF_TXN_TYPE_FLOAT } from '../../types/businessOwnerCashFloatTransactions';

export interface OwnerCashFloatTransactionDetailPanelProps {
  transaction: BusinessOwnerCompletedCashFloatTransactionView | null;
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

export const OwnerCashFloatTransactionDetailPanel: React.FC<
  OwnerCashFloatTransactionDetailPanelProps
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
          Loading completed Owner Cash/Float…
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
          Back to Completed Owner Cash/Float
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">
            Owner Cash/Float transaction unavailable
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This Owner Cash/Float transaction was not found for your Business, or cannot be shown from the allowlisted completed read (foreign, stale, or legacy).'}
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

  const agent = transaction.agent;
  const fulfilment = transaction.ownerFulfilment;
  const receipt = transaction.agentReceipt;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Completed Owner Cash/Float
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
            {ownerCashFloatTxnUiStatusLabel()}
          </span>
        </div>

        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_OWNER_CF_TXN_SCOPE_LABEL}. {LIVE_OWNER_CF_TXN_STATUS_NOTE}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Completed">
            {formatOwnerCashFloatTxnCompletedAt(transaction.completedAt)}
          </Fact>
          <Fact label="Type">
            {ownerCashFloatTxnRequestTypeLabel(transaction.requestType)}
          </Fact>
          <Fact label="Amount">
            {formatOwnerCashFloatTxnAmount(transaction)}
          </Fact>
          {transaction.requestType === OWNER_CF_TXN_TYPE_FLOAT &&
          transaction.vendorName ? (
            <Fact label="Float vendor">
              {transaction.vendorName}
              {transaction.vendorCode ? ` (${transaction.vendorCode})` : ''}
            </Fact>
          ) : null}
          <Fact label="Agent">
            {formatOwnerCashFloatTxnAgent(agent)}
            <div className="font-mono text-[11px] font-normal text-gray-500 mt-0.5">
              {agent.publicAgentId}
            </div>
          </Fact>
          {(agent.storeName ||
            agent.storeId ||
            agent.boothName ||
            agent.boothId ||
            agent.servicePointName) && (
            <Fact label="Store / booth snapshot">
              {formatOwnerCashFloatTxnPlacement(agent)}
            </Fact>
          )}
        </div>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {LIVE_OWNER_CF_TXN_SNAPSHOT_NOTE}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">Owner fulfilment</h3>
        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_OWNER_CF_TXN_EVENTS_NOTE}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Delivered full amount">
            {fulfilment.deliveredFullAmount ? 'Yes' : '—'}
          </Fact>
          <Fact label="Fulfilment amount">
            {fulfilment.currency} {fulfilment.amount}
          </Fact>
          <Fact label="Method">
            {ownerCashFloatTxnFulfilmentMethodLabel(fulfilment.method)}
          </Fact>
          <Fact label="Reported at">
            {formatOwnerCashFloatTxnCompletedAt(fulfilment.reportedAt)}
          </Fact>
          {fulfilment.manualReference ? (
            <Fact label="Manual reference">
              <span className="font-mono text-[11px]">
                {fulfilment.manualReference}
              </span>
            </Fact>
          ) : null}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">
          Agent full-amount receipt
        </h3>
        <p className="text-xs text-gray-600 leading-relaxed">
          {LIVE_OWNER_CF_TXN_RECEIPT_NOTE}
        </p>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {transaction.receiptNote}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Received full amount">
            {receipt.receivedFullAmount ? 'Yes' : '—'}
          </Fact>
          <Fact label="Receipt amount">
            {receipt.currency} {receipt.amount}
          </Fact>
          <Fact label="Confirmed at">
            {formatOwnerCashFloatTxnCompletedAt(receipt.confirmedAt)}
          </Fact>
          <Fact label="Confirmed by">
            <span className="font-mono text-[11px]">
              {receipt.confirmedByPublicAgentId}
            </span>
          </Fact>
        </div>
      </div>
    </div>
  );
};
