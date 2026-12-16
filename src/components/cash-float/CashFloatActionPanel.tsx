import React from 'react';
import { CashFloatStatus } from '../../types/admin';
import { formatWithdrawalDate } from '../../utils/formatters';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Ban,
  ShieldCheck,
  Check,
  PackageCheck,
} from 'lucide-react';

export type CashFloatModalAction =
  | 'Approve'
  | 'Mark Processing'
  | 'Mark Fulfilled'
  | 'Report Fulfilment'
  | 'Reject';

interface CashFloatActionPanelProps {
  status: CashFloatStatus;
  onInitiateAction: (action: CashFloatModalAction) => void;
  disabled?: boolean;
  title?: string;
  /**
   * Live Firebase Owner: Approve/Reject for pending_review; Report Fulfilment
   * for approved. Processing / mock Fulfilled / Agent notification are not offered.
   */
  liveDecisionOnly?: boolean;
  /** ISO decidedAt for live approved/rejected display. */
  decidedAt?: string | null;
  /** Rejection reason for live rejected display. */
  rejectionReason?: string | null;
  /** Owner fulfilment method label from server. */
  fulfilmentMethod?: string | null;
  /** ISO Owner fulfilment reportedAt. */
  fulfilmentReportedAt?: string | null;
  /** Optional Owner manual reference. */
  fulfilmentManualReference?: string | null;
  /** ISO Agent receipt confirmedAt when completed. */
  agentReceiptConfirmedAt?: string | null;
  /** Confirming Agent public id when returned by get/list. */
  agentReceiptConfirmedByPublicAgentId?: string | null;
}

export const CashFloatActionPanel: React.FC<CashFloatActionPanelProps> = ({
  status,
  onInitiateAction,
  disabled = false,
  title = 'Business Owner Actions',
  liveDecisionOnly = false,
  decidedAt = null,
  rejectionReason = null,
  fulfilmentMethod = null,
  fulfilmentReportedAt = null,
  fulfilmentManualReference = null,
  agentReceiptConfirmedAt = null,
  agentReceiptConfirmedByPublicAgentId = null,
}) => {
  /** Portal Africa/Lusaka display — same formatter as status history. */
  const formatReportedAt = (iso: string) => formatWithdrawalDate(iso);

  return (
    <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
        <ShieldCheck className="w-4 h-4 text-[#0D93AA]" />
        <h2 className="text-sm font-bold text-[#102025]">{title}</h2>
      </div>

      {/* 1. Pending Review State */}
      {status === 'Pending Review' && (
        <div className="space-y-3">
          {liveDecisionOnly && (
            <p className="text-[11px] text-gray-500 leading-relaxed">
              Approve or Reject records an Owner decision only. This is not a
              payment, transfer, or fulfilment.
            </p>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onInitiateAction('Approve')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0D93AA] text-white text-sm font-semibold rounded-lg hover:bg-[#0b8296] active:bg-[#096e80] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Approve</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onInitiateAction('Reject')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-red-600 border border-red-200 text-sm font-semibold rounded-lg hover:bg-red-50 hover:border-red-300 active:bg-red-100 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
            <span>Reject</span>
          </button>
        </div>
      )}

      {/* 2. Approved — live: Report Fulfilment */}
      {status === 'Approved' && liveDecisionOnly && (
        <div className="space-y-3">
          <div className="py-2 text-center space-y-1">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-[#0D93AA] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7 text-[#0D93AA]" />
            </div>
            <div className="text-sm font-bold text-[#102025]">
              Decision: Approved
            </div>
            {decidedAt && (
              <p className="text-[11px] text-gray-500">
                Decided {formatReportedAt(decidedAt)}
              </p>
            )}
          </div>
          <p className="text-[11px] text-gray-500 leading-relaxed">
            Report Fulfilment records that you delivered the full saved amount
            by physical Cash handover or manual Float transfer. It does not
            verify a payment or provider transaction, and does not confirm Agent
            receipt.
          </p>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onInitiateAction('Report Fulfilment')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0D93AA] text-white text-sm font-semibold rounded-lg hover:bg-[#0b8296] active:bg-[#096e80] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
          >
            <PackageCheck className="w-4 h-4" />
            <span>Report Fulfilment</span>
          </button>
        </div>
      )}

      {status === 'Approved' && !liveDecisionOnly && (
        <div className="space-y-3">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onInitiateAction('Mark Processing')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0D93AA] text-white text-sm font-semibold rounded-lg hover:bg-[#0b8296] active:bg-[#096e80] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
          >
            <Clock className="w-4 h-4" />
            <span>Mark Processing</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onInitiateAction('Reject')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-red-600 border border-red-200 text-sm font-semibold rounded-lg hover:bg-red-50 hover:border-red-300 active:bg-red-100 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
            <span>Reject</span>
          </button>
        </div>
      )}

      {/* 3. Processing State — mock workflow only */}
      {status === 'Processing' && !liveDecisionOnly && (
        <div className="space-y-3">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onInitiateAction('Mark Fulfilled')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0D93AA] text-white text-sm font-semibold rounded-lg hover:bg-[#0b8296] active:bg-[#096e80] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Mark Fulfilled</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onInitiateAction('Reject')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-red-600 border border-red-200 text-sm font-semibold rounded-lg hover:bg-red-50 hover:border-red-300 active:bg-red-100 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
            <span>Reject</span>
          </button>
        </div>
      )}

      {status === 'Processing' && liveDecisionOnly && (
        <div className="py-3 text-center text-xs text-gray-500">
          Processing is not used for live Owner decisions.
        </div>
      )}

      {/* 4. Live Owner fulfilment reported */}
      {status === 'Fulfilment Reported' && (
        <div className="py-4 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-sky-50 text-sky-700 flex items-center justify-center mx-auto">
            <PackageCheck className="w-7 h-7" />
          </div>
          <div className="text-sm font-bold text-[#102025] px-1 leading-snug">
            Fulfilment Reported — Awaiting Agent Confirmation
          </div>
          {fulfilmentMethod && (
            <p className="text-[11px] text-gray-600">
              Method: {fulfilmentMethod}
            </p>
          )}
          {fulfilmentReportedAt && (
            <p className="text-[11px] text-gray-500">
              Reported {formatReportedAt(fulfilmentReportedAt)}
            </p>
          )}
          {fulfilmentManualReference && (
            <p className="text-[11px] text-gray-600 font-mono bg-gray-50 border border-gray-100 rounded-lg px-2 py-1.5">
              Ref: {fulfilmentManualReference}
            </p>
          )}
          <p className="text-[11px] text-gray-500 px-2 leading-relaxed">
            Agent receipt confirmation is a separate step and is not available
            here.
          </p>
        </div>
      )}

      {/* 5. Live completed (Agent confirmed) — no decision/report actions */}
      {status === 'Completed' && (
        <div className="py-4 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="text-sm font-bold text-emerald-800">
            Completed — Agent Confirmed Receipt of Full Amount
          </div>
          <p className="text-[11px] text-gray-500 px-2 leading-relaxed">
            Completed means the submitting Agent confirmed receipt of the full
            saved amount. It does not mean a wallet debit, provider transfer, or
            independently verified payment.
          </p>
          {fulfilmentMethod && (
            <p className="text-[11px] text-gray-600">
              Owner method: {fulfilmentMethod}
            </p>
          )}
          {fulfilmentReportedAt && (
            <p className="text-[11px] text-gray-500">
              Owner reported {formatReportedAt(fulfilmentReportedAt)}
            </p>
          )}
          {fulfilmentManualReference && (
            <p className="text-[11px] text-gray-600 font-mono bg-gray-50 border border-gray-100 rounded-lg px-2 py-1.5">
              Owner ref: {fulfilmentManualReference}
            </p>
          )}
          {agentReceiptConfirmedAt && (
            <p className="text-[11px] text-gray-500">
              Agent confirmed {formatReportedAt(agentReceiptConfirmedAt)}
            </p>
          )}
          {agentReceiptConfirmedByPublicAgentId && (
            <p className="text-[11px] text-gray-600 font-mono">
              Confirmed by {agentReceiptConfirmedByPublicAgentId}
            </p>
          )}
        </div>
      )}

      {/* 6. Mock Fulfilled Terminal State */}
      {status === 'Fulfilled' && (
        <div className="py-4 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-[#0D93AA] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7 text-[#0D93AA]" />
          </div>
          <div className="text-sm font-bold text-[#102025]">
            Status: Fulfilled
          </div>
        </div>
      )}

      {/* 7. Rejected Terminal State */}
      {status === 'Rejected' && (
        <div className="py-4 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto">
            <XCircle className="w-7 h-7" />
          </div>
          <div className="text-sm font-bold text-red-600">
            {liveDecisionOnly ? 'Decision: Rejected' : 'Status: Rejected'}
          </div>
          {liveDecisionOnly && decidedAt && (
            <p className="text-[11px] text-gray-500">
              Decided {formatReportedAt(decidedAt)}
            </p>
          )}
          {liveDecisionOnly && rejectionReason && (
            <p className="text-[11px] text-gray-600 px-2 leading-relaxed text-left bg-red-50/60 border border-red-100 rounded-lg p-2">
              {rejectionReason}
            </p>
          )}
        </div>
      )}

      {/* 8. Cancelled Terminal State */}
      {status === 'Cancelled' && (
        <div className="py-4 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center mx-auto">
            <Ban className="w-7 h-7" />
          </div>
          <div className="text-sm font-bold text-gray-700">
            Status: Cancelled
          </div>
        </div>
      )}
    </div>
  );
};
