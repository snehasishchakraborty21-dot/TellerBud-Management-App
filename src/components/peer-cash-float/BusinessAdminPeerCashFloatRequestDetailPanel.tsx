import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  LIVE_BA_PEER_CF_REQ_PRE_MATCH_NOTE,
  LIVE_BA_PEER_CF_REQ_READ_ONLY_NOTE,
  LIVE_BA_PEER_CF_REQ_RECEIPT_NOTE,
  LIVE_BA_PEER_CF_REQ_SCOPE_LABEL,
  LIVE_BA_PEER_CF_REQ_SCOPE_NOTE,
  baPeerCashFloatRequestTypeLabel,
  baPeerCashFloatStatusLabel,
  formatBaPeerCashFloatAgent,
  formatBaPeerCashFloatAmount,
  formatBaPeerCashFloatPlacement,
  mapBusinessAdminPeerCashFloatError,
} from '../../auth/businessAdminPeerCashFloat';
import { getBusinessAdminPeerCashFloatRequest } from '../../services/businessAdminPeerCashFloatService';
import type { BusinessAdminPeerCashFloatRequestView } from '../../types/businessAdminPeerCashFloat';
import {
  BA_PEER_CF_REQ_STATUS_CANCELLED,
  BA_PEER_CF_REQ_STATUS_COMPLETED,
  BA_PEER_CF_REQ_STATUS_IN_PROGRESS,
  BA_PEER_CF_REQ_STATUS_MATCHED,
  BA_PEER_CF_REQ_STATUS_NO_AGENT,
  BA_PEER_CF_REQ_STATUS_SEARCHING,
  BA_PEER_CF_REQ_STATUS_TIMED_OUT,
} from '../../types/businessAdminPeerCashFloat';
import { formatWithdrawalDate } from '../../utils/formatters';

export interface BusinessAdminPeerCashFloatRequestDetailPanelProps {
  requestId: string;
  onBack: () => void;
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

function formatVendor(request: BusinessAdminPeerCashFloatRequestView): string {
  if (!request.vendorName?.trim()) return '—';
  const code = request.vendorCode?.trim()
    ? ` (${request.vendorCode.trim()})`
    : '';
  const type = request.vendorType ? ` · ${request.vendorType.toUpperCase()}` : '';
  return `${request.vendorName.trim()}${code}${type}`;
}

export const BusinessAdminPeerCashFloatRequestDetailPanel: React.FC<
  BusinessAdminPeerCashFloatRequestDetailPanelProps
> = ({ requestId, onBack }) => {
  const [request, setRequest] =
    useState<BusinessAdminPeerCashFloatRequestView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const detailRequestIdRef = useRef(0);

  const loadDetail = useCallback(async (id: string) => {
    const seq = ++detailRequestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessAdminPeerCashFloatRequest(id);
      if (seq !== detailRequestIdRef.current) return;
      setRequest(res.request);
    } catch (err) {
      if (seq !== detailRequestIdRef.current) return;
      setError(mapBusinessAdminPeerCashFloatError(err).message);
      // Missing/foreign/unmappable: never substitute a cached list row.
      setRequest(null);
    } finally {
      if (seq === detailRequestIdRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadDetail(requestId);
  }, [requestId, loadDetail]);

  if (loading && !request) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading Agent Liquidity request…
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
          Back to Agent-to-Agent Liquidity
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">
            Agent Liquidity request unavailable
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This request was not found for your Business, is outside your Business Admin requester scope, or cannot be shown from the allowlisted read.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setIsRefreshing(true);
              void loadDetail(requestId);
            }}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>
    );
  }

  const isPreMatch =
    request.status === BA_PEER_CF_REQ_STATUS_SEARCHING ||
    request.status === BA_PEER_CF_REQ_STATUS_TIMED_OUT ||
    request.status === BA_PEER_CF_REQ_STATUS_NO_AGENT;

  const showReceipt =
    request.status === BA_PEER_CF_REQ_STATUS_COMPLETED && !!request.receipt;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Agent-to-Agent Liquidity
        </button>
        <button
          type="button"
          onClick={() => {
            setIsRefreshing(true);
            void loadDetail(requestId);
          }}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

      <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
        <div className="space-y-1">
          <p>
            {LIVE_BA_PEER_CF_REQ_SCOPE_LABEL} {LIVE_BA_PEER_CF_REQ_READ_ONLY_NOTE}
          </p>
          <p className="text-[11px] text-cyan-800/80">
            {LIVE_BA_PEER_CF_REQ_SCOPE_NOTE}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Latest refresh failed ({error}). Showing the last loaded request may
            be stale.
          </p>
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
            {baPeerCashFloatStatusLabel(request.status)}
          </span>
        </div>

        {(request.status === BA_PEER_CF_REQ_STATUS_MATCHED ||
          request.status === BA_PEER_CF_REQ_STATUS_IN_PROGRESS) && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            This request is not completed. Matched and In progress are never
            shown as completed, even if a receipt payload is present in
            malformed data.
          </p>
        )}

        {isPreMatch && (
          <p className="text-xs text-gray-600">{LIVE_BA_PEER_CF_REQ_PRE_MATCH_NOTE}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Amount">{formatBaPeerCashFloatAmount(request)}</Fact>
          <Fact label="Type">
            {baPeerCashFloatRequestTypeLabel(request.requestType)}
          </Fact>
          <Fact label="Requester Agent">
            {formatBaPeerCashFloatAgent(request.requester)}
            <div className="text-[11px] font-mono text-gray-500 mt-0.5">
              {request.requester.publicAgentId}
            </div>
          </Fact>
          <Fact label="Requester placement">
            {formatBaPeerCashFloatPlacement(request.requester)}
          </Fact>
          <Fact label="Matched Agent">
            {formatBaPeerCashFloatAgent(request.matchedAgent)}
            {request.matchedAgent && (
              <div className="text-[11px] font-mono text-gray-500 mt-0.5">
                {request.matchedAgent.publicAgentId}
              </div>
            )}
          </Fact>
          <Fact label="Matched Agent placement">
            {formatBaPeerCashFloatPlacement(request.matchedAgent)}
          </Fact>
          {request.requestType === 'float' && (
            <Fact label="Float vendor">{formatVendor(request)}</Fact>
          )}
          <Fact label="Created">
            {formatWithdrawalDate(request.createdAt)}
          </Fact>
          {request.matchedAt && (
            <Fact label="Matched at">
              {formatWithdrawalDate(request.matchedAt)}
            </Fact>
          )}
          {request.inProgressAt && (
            <Fact label="In progress at">
              {formatWithdrawalDate(request.inProgressAt)}
            </Fact>
          )}
          {request.completedAt && (
            <Fact label="Completed at">
              {formatWithdrawalDate(request.completedAt)}
            </Fact>
          )}
          {request.timedOutAt && (
            <Fact label="Timed out at">
              {formatWithdrawalDate(request.timedOutAt)}
            </Fact>
          )}
          {request.noAgentAvailableAt && (
            <Fact label="No Agent available at">
              {formatWithdrawalDate(request.noAgentAvailableAt)}
            </Fact>
          )}
          {request.status === BA_PEER_CF_REQ_STATUS_CANCELLED && (
            <>
              <Fact label="Cancelled at">
                {request.cancelledAt
                  ? formatWithdrawalDate(request.cancelledAt)
                  : '—'}
              </Fact>
              <Fact label="Cancellation reason">
                {request.cancellationReason?.trim() || '—'}
              </Fact>
              <Fact label="Cancelled by">
                {request.cancelledByPublicAgentId?.trim() || '—'}
              </Fact>
            </>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">
          Agent full-amount attestation
        </h3>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {LIVE_BA_PEER_CF_REQ_RECEIPT_NOTE}
        </p>
        {showReceipt && request.receipt ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Fact label="Attested amount">
              {request.receipt.currency} {request.receipt.amount}
            </Fact>
            <Fact label="Recorded at">
              {formatWithdrawalDate(request.receipt.recordedAt)}
            </Fact>
            <Fact label="Confirmed by">
              {request.receipt.confirmedByPublicAgentId}
            </Fact>
            {(request.receipt.vendorName || request.receipt.vendorType) && (
              <Fact label="Receipt vendor">
                {request.receipt.vendorName
                  ? `${request.receipt.vendorName}${
                      request.receipt.vendorCode
                        ? ` (${request.receipt.vendorCode})`
                        : ''
                    }${
                      request.receipt.vendorType
                        ? ` · ${request.receipt.vendorType.toUpperCase()}`
                        : ''
                    }`
                  : request.receipt.vendorType?.toUpperCase() || '—'}
              </Fact>
            )}
          </div>
        ) : (
          <p className="text-xs text-gray-500">
            {request.status === BA_PEER_CF_REQ_STATUS_COMPLETED
              ? 'No Agent full-amount attestation was returned for this completed request.'
              : 'Receipt is shown only for completed requests when the server returns a valid attestation.'}
          </p>
        )}
      </div>
    </div>
  );
};
