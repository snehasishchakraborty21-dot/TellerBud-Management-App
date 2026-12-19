import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import {
  LIVE_BA_CASH_FLOAT_ATTESTATION_NOTE,
  LIVE_BA_CASH_FLOAT_OWNER_FULFILLED_NOTE,
  LIVE_BA_CASH_FLOAT_READ_ONLY_NOTE,
  LIVE_BA_CASH_FLOAT_SCOPE_LABEL,
  baCashFloatFulfilmentMethodLabel,
  baCashFloatRequestTypeLabel,
  baCashFloatStatusLabel,
  formatBaCashFloatAgent,
  formatBaCashFloatAmount,
  formatBaCashFloatPlacement,
  mapBusinessAdminCashFloatError,
} from '../../auth/businessAdminCashFloat';
import { getBusinessAdminCashFloatRequest } from '../../services/businessAdminCashFloatService';
import type { BusinessAdminCashFloatRequestView } from '../../types/businessAdminCashFloat';
import {
  BA_CASH_FLOAT_STATUS_COMPLETED,
  BA_CASH_FLOAT_STATUS_OWNER_FULFILLED,
  BA_CASH_FLOAT_STATUS_REJECTED,
} from '../../types/businessAdminCashFloat';
import { formatWithdrawalDate } from '../../utils/formatters';

export interface BusinessAdminCashFloatRequestDetailPanelProps {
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

export const BusinessAdminCashFloatRequestDetailPanel: React.FC<
  BusinessAdminCashFloatRequestDetailPanelProps
> = ({ requestId, onBack }) => {
  const [request, setRequest] = useState<BusinessAdminCashFloatRequestView | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const detailRequestIdRef = useRef(0);

  const loadDetail = useCallback(async (id: string) => {
    const seq = ++detailRequestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessAdminCashFloatRequest(id);
      if (seq !== detailRequestIdRef.current) return;
      setRequest(res.request);
    } catch (err) {
      if (seq !== detailRequestIdRef.current) return;
      setError(mapBusinessAdminCashFloatError(err).message);
      // Missing/foreign: never keep a list row as authoritative detail.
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
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center w-full">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading Cash / Float request…
        </p>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4 w-full">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Cash / Float Requests
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">
            Cash / Float request unavailable
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This request was not found for your Business, is outside your Business Admin scope, or cannot be shown from the allowlisted read.'}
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

  return (
    <div className="space-y-4 w-full">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Cash / Float Requests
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
        <p>
          {LIVE_BA_CASH_FLOAT_SCOPE_LABEL} {LIVE_BA_CASH_FLOAT_READ_ONLY_NOTE}
        </p>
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
            {baCashFloatStatusLabel(request.status)}
          </span>
        </div>

        {request.status === BA_CASH_FLOAT_STATUS_OWNER_FULFILLED && (
          <p className="text-xs text-gray-600 leading-relaxed">
            {LIVE_BA_CASH_FLOAT_OWNER_FULFILLED_NOTE}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Amount">{formatBaCashFloatAmount(request)}</Fact>
          <Fact label="Type">
            {baCashFloatRequestTypeLabel(request.requestType)}
          </Fact>
          <Fact label="Agent">{formatBaCashFloatAgent(request)}</Fact>
          <Fact label="Placement snapshot">
            {formatBaCashFloatPlacement(request)}
          </Fact>
          {request.requestType === 'float' && (
            <Fact label="Float vendor">
              {request.vendorName
                ? `${request.vendorName}${
                    request.vendorCode ? ` (${request.vendorCode})` : ''
                  }${request.vendorType ? ` · ${request.vendorType.toUpperCase()}` : ''}`
                : '—'}
            </Fact>
          )}
          <Fact label="Created">
            {formatWithdrawalDate(request.createdAt)}
          </Fact>
          <Fact label="Decided">
            {request.decidedAt
              ? formatWithdrawalDate(request.decidedAt)
              : '—'}
          </Fact>
          {request.status === BA_CASH_FLOAT_STATUS_REJECTED && (
            <Fact label="Rejection reason">
              {request.rejectionReason?.trim() || '—'}
            </Fact>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">Owner fulfilment</h3>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          {LIVE_BA_CASH_FLOAT_ATTESTATION_NOTE}
        </p>
        {request.ownerFulfilment ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Fact label="Delivered amount">
              {request.ownerFulfilment.currency}{' '}
              {request.ownerFulfilment.amount}
            </Fact>
            <Fact label="Method">
              {baCashFloatFulfilmentMethodLabel(
                request.ownerFulfilment.method
              )}
            </Fact>
            <Fact label="Reported at">
              {formatWithdrawalDate(request.ownerFulfilment.reportedAt)}
            </Fact>
            <Fact label="Manual reference">
              {request.ownerFulfilment.manualReference?.trim() || '—'}
            </Fact>
          </div>
        ) : (
          <p className="text-xs text-gray-500">
            No Owner fulfilment report recorded.
          </p>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">Agent receipt</h3>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          Completed only when the server returns completed with Agent receipt.
        </p>
        {request.status === BA_CASH_FLOAT_STATUS_COMPLETED &&
        request.agentReceipt ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Fact label="Received amount">
              {request.agentReceipt.currency} {request.agentReceipt.amount}
            </Fact>
            <Fact label="Confirmed at">
              {formatWithdrawalDate(request.agentReceipt.confirmedAt)}
            </Fact>
            <Fact label="Confirmed by">
              {request.agentReceipt.confirmedByPublicAgentId}
            </Fact>
          </div>
        ) : (
          <p className="text-xs text-gray-500">
            {request.status === BA_CASH_FLOAT_STATUS_OWNER_FULFILLED
              ? 'Awaiting Agent receipt attestation.'
              : 'No Agent receipt recorded.'}
          </p>
        )}
      </div>
    </div>
  );
};
