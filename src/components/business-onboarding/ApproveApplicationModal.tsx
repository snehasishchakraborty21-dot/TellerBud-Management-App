import React from 'react';
import { AlertCircle, Building2, CheckCircle2, X } from 'lucide-react';
import { BusinessOnboardingApplication } from '../../types/businessOnboarding';
import type { ApproveBusinessOnboardingApplicationResponse } from '../../types/businessOnboardingApprove';

interface ApproveApplicationModalProps {
  application: BusinessOnboardingApplication;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  approvalSucceeded?: boolean;
  approvalReceipt?: ApproveBusinessOnboardingApplicationResponse | null;
  /** Approval worked but list/detail refresh failed — offer retry without re-approving. */
  refreshFailed?: boolean;
  refreshErrorMessage?: string | null;
  isRefreshing?: boolean;
  onRetryRefresh?: () => void;
}

export const ApproveApplicationModal: React.FC<ApproveApplicationModalProps> = ({
  application,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting = false,
  errorMessage = null,
  approvalSucceeded = false,
  approvalReceipt = null,
  refreshFailed = false,
  refreshErrorMessage = null,
  isRefreshing = false,
  onRetryRefresh,
}) => {
  if (!isOpen) return null;

  const busy = isSubmitting || isRefreshing;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-100/80 text-sky-700">
              <Building2 size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Approve Business Application</h3>
              <p className="text-xs text-slate-500">Initial Administrative Approval</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs text-slate-600">
          {approvalSucceeded && approvalReceipt ? (
            <>
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-semibold text-xs leading-relaxed flex items-start gap-2">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <span>
                  Application approved
                  {approvalReceipt.created ? '' : ' (already approved)'}. Status is{' '}
                  <strong>{approvalReceipt.status}</strong>.
                </span>
              </div>

              <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Business ID:</span>
                  <span className="font-mono font-bold text-sky-800">
                    {approvalReceipt.businessId}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Business Owner ID:</span>
                  <span className="font-mono font-bold text-sky-800">
                    {approvalReceipt.businessOwnerId}
                  </span>
                </div>
              </div>

              {refreshFailed && (
                <div
                  role="alert"
                  className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs font-medium text-amber-950"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p>
                      Approval succeeded, but refreshing the live list/detail failed.
                      Retry refresh — do not approve again.
                    </p>
                    {refreshErrorMessage && (
                      <p className="font-normal text-amber-900/90">{refreshErrorMessage}</p>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="p-3.5 bg-sky-50/70 border border-sky-200/80 rounded-xl text-sky-900 font-medium text-xs leading-relaxed">
                “Approve this Business application and create the pending Business Owner account?”
              </div>

              {/* Display-only context — not submitted to the callable (request is { applicationId } only). */}
              <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Business Name:</span>
                  <span className="font-semibold text-slate-900">
                    {application.websiteData.businessName}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Business Owner:</span>
                  <span className="font-semibold text-slate-900">
                    {application.websiteData.ownerFullName}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Operating Cities:</span>
                  <span className="font-semibold text-slate-900">
                    {application.websiteData.operatingCities.join(', ') || '—'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Agents:</span>
                  <span className="font-semibold text-slate-900">
                    {application.websiteData.numberOfAgents} Agents
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-[11.5px] text-slate-600">
                <p className="font-semibold text-slate-800">What happens upon approval:</p>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  <li>
                    Allocates server-reserved IDs (
                    <span className="font-mono font-bold text-slate-800">TB-BIZ-######</span> and{' '}
                    <span className="font-mono font-bold text-slate-800">TB-BOO-######</span>).
                  </li>
                  <li>
                    Sets status to{' '}
                    <span className="font-semibold text-sky-700">
                      Approved – Onboarding Pending
                    </span>
                    .
                  </li>
                  <li>
                    Account remains inactive until final activation (no Owner login yet).
                  </li>
                  <li>Enables assignment to a TellerBud Executive for physical onboarding.</li>
                </ul>
              </div>
            </>
          )}

          {errorMessage && !approvalSucceeded && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
          {approvalSucceeded ? (
            <>
              {refreshFailed && onRetryRefresh && (
                <button
                  type="button"
                  onClick={onRetryRefresh}
                  disabled={isRefreshing}
                  className="px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs font-semibold hover:bg-amber-100 transition-colors disabled:opacity-60"
                >
                  {isRefreshing ? 'Refreshing…' : 'Retry refresh'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                disabled={isRefreshing}
                className="px-4 py-2 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60"
              >
                Done
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-70"
              >
                {isSubmitting ? 'Approving…' : 'Confirm & Approve Application'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
