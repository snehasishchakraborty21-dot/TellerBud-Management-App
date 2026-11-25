import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { BusinessOnboardingApplication } from '../../types/businessOnboarding';
import type {
  BusinessOnboardingReturnCorrectionErrorKind,
  ReturnBusinessOnboardingForCorrectionResponse,
} from '../../types/businessOnboardingReturnCorrection';
import { MAX_CORRECTION_NOTES_LENGTH } from '../../types/businessOnboardingReturnCorrection';

interface ReturnForCorrectionModalProps {
  application: BusinessOnboardingApplication;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  errorKind?: BusinessOnboardingReturnCorrectionErrorKind | null;
  returnSucceeded?: boolean;
  returnReceipt?: ReturnBusinessOnboardingForCorrectionResponse | null;
  /** Write worked but list/detail refresh failed — offer retry without re-submitting. */
  refreshFailed?: boolean;
  refreshErrorMessage?: string | null;
  isRefreshing?: boolean;
  onRetryRefresh?: () => void;
  /** For aborted / failed-precondition: refresh current application before retrying. */
  onRefreshApplication?: () => void;
}

export const ReturnForCorrectionModal: React.FC<
  ReturnForCorrectionModalProps
> = ({
  application,
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  errorMessage = null,
  errorKind = null,
  returnSucceeded = false,
  returnReceipt = null,
  refreshFailed = false,
  refreshErrorMessage = null,
  isRefreshing = false,
  onRetryRefresh,
  onRefreshApplication,
}) => {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (returnSucceeded) return;
    setReason('');
    setLocalError(null);
  }, [isOpen, application.id, returnSucceeded]);

  if (!isOpen) return null;

  const busy = isSubmitting || isRefreshing;
  const trimmedLength = reason.trim().length;
  const canSubmit =
    trimmedLength >= 1 && trimmedLength <= MAX_CORRECTION_NOTES_LENGTH;
  const needsApplicationRefresh =
    errorKind === 'aborted' || errorKind === 'failed_precondition';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (returnSucceeded || isSubmitting) return;
    setLocalError(null);

    const trimmed = reason.trim();
    if (!trimmed) {
      setLocalError(
        'Please provide specific correction instructions for the Executive.'
      );
      return;
    }
    if (trimmed.length > MAX_CORRECTION_NOTES_LENGTH) {
      setLocalError(
        `Correction notes must be at most ${MAX_CORRECTION_NOTES_LENGTH} characters.`
      );
      return;
    }

    onSubmit(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-rose-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-100 text-rose-700">
              <RotateCcw size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Return Onboarding for Correction
              </h3>
              <p className="text-xs text-slate-500">
                Field Executive Remediation Request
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

        {returnSucceeded && returnReceipt ? (
          <div className="p-6 space-y-4 text-xs text-slate-600">
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-semibold text-xs leading-relaxed flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>
                Returned for correction
                {returnReceipt.created
                  ? ''
                  : ' (same correction notes already saved)'}
                . Status is <strong>{returnReceipt.status}</strong>.
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
              <div className="flex justify-between items-center gap-3">
                <span className="text-slate-500">Status:</span>
                <span className="font-semibold text-rose-800">
                  {returnReceipt.status}
                </span>
              </div>
              <div className="pt-1 border-t border-slate-200/80">
                <p className="text-slate-500 mb-1">Saved correction notes</p>
                <p className="text-slate-800 whitespace-pre-wrap">
                  {returnReceipt.correctionNotes}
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
                    Return succeeded, but refreshing the live detail failed.
                    Retry refresh — do not return again.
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
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60"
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
                className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  <span>{localError || errorMessage}</span>
                </div>
                {needsApplicationRefresh && onRefreshApplication && (
                  <button
                    type="button"
                    onClick={onRefreshApplication}
                    disabled={isRefreshing}
                    className="ml-5 px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-rose-800 text-[11px] font-semibold hover:bg-rose-100 transition-colors disabled:opacity-60"
                  >
                    {isRefreshing
                      ? 'Refreshing…'
                      : 'Refresh application before retrying'}
                  </button>
                )}
              </div>
            )}

            <div className="text-slate-600">
              Specify the document rescans, NRC corrections, or details needed
              from assigned Executive{' '}
              <strong className="text-slate-900">
                {application.executiveAssignment?.executiveName ||
                  'Field Executive'}
              </strong>
              .
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-700">
                Correction Explanation & Instructions{' '}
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
                maxLength={MAX_CORRECTION_NOTES_LENGTH}
                placeholder="e.g. NRC reverse side document image was blurred and unreadable. Please recapture in bright lighting and re-verify owner position..."
                className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:ring-2 focus:ring-rose-500 focus:border-transparent disabled:opacity-60"
                required
              />
              <p className="text-[11px] text-slate-500 text-right">
                {trimmedLength}/{MAX_CORRECTION_NOTES_LENGTH}
              </p>
            </div>

            <p className="text-[11.5px] text-slate-500">
              Status will change to{' '}
              <span className="font-semibold text-rose-700">
                Returned for Correction
              </span>
              . Only the assigned Executive can modify and resubmit the tablet
              record.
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
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Returning...' : 'Return for Correction'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
