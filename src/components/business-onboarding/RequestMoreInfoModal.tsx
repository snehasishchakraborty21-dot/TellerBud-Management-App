import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, HelpCircle, X } from 'lucide-react';
import { BusinessOnboardingApplication } from '../../types/businessOnboarding';
import type { RequestBusinessOnboardingMoreInfoResponse } from '../../types/businessOnboardingMoreInfo';
import { MAX_MORE_INFO_REASON_LENGTH } from '../../types/businessOnboardingMoreInfo';

interface RequestMoreInfoModalProps {
  application: BusinessOnboardingApplication;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  requestSucceeded?: boolean;
  requestReceipt?: RequestBusinessOnboardingMoreInfoResponse | null;
  /** Write worked but list/detail refresh failed — offer retry without re-submitting. */
  refreshFailed?: boolean;
  refreshErrorMessage?: string | null;
  isRefreshing?: boolean;
  onRetryRefresh?: () => void;
}

export const RequestMoreInfoModal: React.FC<RequestMoreInfoModalProps> = ({
  application,
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  errorMessage = null,
  requestSucceeded = false,
  requestReceipt = null,
  refreshFailed = false,
  refreshErrorMessage = null,
  isRefreshing = false,
  onRetryRefresh,
}) => {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (requestSucceeded) return;
    setReason(application.moreInfoRequestReason || '');
    setLocalError(null);
  }, [isOpen, application.id, application.moreInfoRequestReason, requestSucceeded]);

  if (!isOpen) return null;

  const busy = isSubmitting || isRefreshing;
  const trimmedLength = reason.trim().length;
  const canSubmit =
    trimmedLength >= 1 && trimmedLength <= MAX_MORE_INFO_REASON_LENGTH;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (requestSucceeded || isSubmitting) return;
    setLocalError(null);

    const trimmed = reason.trim();
    if (!trimmed) {
      setLocalError(
        'Please provide specific details or documents required from the applicant.'
      );
      return;
    }
    if (trimmed.length > MAX_MORE_INFO_REASON_LENGTH) {
      setLocalError(
        `Reason must be at most ${MAX_MORE_INFO_REASON_LENGTH} characters.`
      );
      return;
    }

    onSubmit(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-orange-100 text-orange-700">
              <HelpCircle size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Request More Information
              </h3>
              <p className="text-xs text-slate-500">
                Applicant Clarification Request
              </p>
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

        {requestSucceeded && requestReceipt ? (
          <div className="p-6 space-y-4 text-xs text-slate-600">
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-semibold text-xs leading-relaxed flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>
                Information request recorded
                {requestReceipt.created ? '' : ' (same reason already saved)'}.
                Status is <strong>{requestReceipt.status}</strong>.
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
              <div className="flex justify-between items-center gap-3">
                <span className="text-slate-500">Status:</span>
                <span className="font-semibold text-orange-800">
                  {requestReceipt.status}
                </span>
              </div>
              <div className="pt-1 border-t border-slate-200/80">
                <p className="text-slate-500 mb-1">Saved reason</p>
                <p className="text-slate-800 whitespace-pre-wrap">
                  {requestReceipt.moreInfoRequestReason}
                </p>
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
                    Request succeeded, but refreshing the live detail failed.
                    Retry refresh — do not send the request again.
                  </p>
                  {refreshErrorMessage && (
                    <p className="font-normal text-amber-900/90">
                      {refreshErrorMessage}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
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
                className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
            {(localError || errorMessage) && (
              <div
                role="alert"
                className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-center gap-2"
              >
                <AlertCircle size={14} className="shrink-0" />
                <span>{localError || errorMessage}</span>
              </div>
            )}

            <div className="text-slate-600">
              Specify the additional documentation, business premises
              clarification, or licensing credentials required from{' '}
              <strong className="text-slate-900">
                {application.websiteData.ownerFullName}
              </strong>{' '}
              ({application.websiteData.businessName}).
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-700">
                Information / Clarification Request Reason{' '}
                <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={4}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (localError) setLocalError(null);
                }}
                disabled={busy}
                maxLength={MAX_MORE_INFO_REASON_LENGTH}
                placeholder="e.g. Please provide certified PACRA certificate of incorporation, valid council trading permit for Kafue location, and utility bill..."
                className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:ring-2 focus:ring-orange-500 focus:border-transparent disabled:opacity-60"
                required
              />
              <p className="text-[11px] text-slate-500 text-right">
                {trimmedLength}/{MAX_MORE_INFO_REASON_LENGTH}
              </p>
            </div>

            <p className="text-[11px] text-slate-500">
              The application will remain in the Business Onboarding directory
              with status{' '}
              <span className="font-semibold text-orange-700">
                More Information Required
              </span>
              .
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !canSubmit}
                className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Sending Request...' : 'Send Information Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
