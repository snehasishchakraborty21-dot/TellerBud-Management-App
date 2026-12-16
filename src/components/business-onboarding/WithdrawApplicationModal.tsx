import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Ban, X } from 'lucide-react';
import { BusinessOnboardingApplication } from '../../types/businessOnboarding';
import type {
  BusinessOnboardingWithdrawErrorKind,
  WithdrawBusinessOnboardingApplicationResponse,
} from '../../types/businessOnboardingWithdraw';
import { MAX_WITHDRAWAL_REASON_LENGTH } from '../../types/businessOnboardingWithdraw';

interface WithdrawApplicationModalProps {
  application: BusinessOnboardingApplication;
  isOpen: boolean;
  onClose: () => void;
  onWithdraw: (reason: string) => void;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  errorKind?: BusinessOnboardingWithdrawErrorKind | null;
  withdrawalSucceeded?: boolean;
  withdrawalReceipt?: WithdrawBusinessOnboardingApplicationResponse | null;
  /** Withdrawal worked but list/detail refresh failed — offer retry without re-withdrawing. */
  refreshFailed?: boolean;
  refreshErrorMessage?: string | null;
  isRefreshing?: boolean;
  onRetryRefresh?: () => void;
  /** For aborted / failed-precondition / ambiguous: refresh before retrying. */
  onRefreshApplication?: () => void;
}

export const WithdrawApplicationModal: React.FC<
  WithdrawApplicationModalProps
> = ({
  application,
  isOpen,
  onClose,
  onWithdraw,
  isSubmitting = false,
  errorMessage = null,
  errorKind = null,
  withdrawalSucceeded = false,
  withdrawalReceipt = null,
  refreshFailed = false,
  refreshErrorMessage = null,
  isRefreshing = false,
  onRetryRefresh,
  onRefreshApplication,
}) => {
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (withdrawalSucceeded) return;
    setReason('');
    setConfirmed(false);
    setLocalError(null);
  }, [isOpen, application.id, withdrawalSucceeded]);

  if (!isOpen) return null;

  const busy = isSubmitting || isRefreshing;
  const trimmedLength = reason.trim().length;
  const canSubmit =
    confirmed &&
    trimmedLength >= 1 &&
    trimmedLength <= MAX_WITHDRAWAL_REASON_LENGTH;
  const needsApplicationRefresh =
    errorKind === 'aborted' ||
    errorKind === 'failed_precondition' ||
    errorKind === 'ambiguous';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (withdrawalSucceeded || isSubmitting) return;
    setLocalError(null);

    const trimmed = reason.trim();
    if (!trimmed) {
      setLocalError('Please provide a withdrawal reason.');
      return;
    }
    if (trimmed.length > MAX_WITHDRAWAL_REASON_LENGTH) {
      setLocalError(
        `Reason must be at most ${MAX_WITHDRAWAL_REASON_LENGTH} characters.`
      );
      return;
    }
    if (!confirmed) {
      setLocalError('Please confirm the withdrawal checkbox.');
      return;
    }

    onWithdraw(trimmed);
  };

  const businessName = application.websiteData.businessName || '—';
  const businessId = application.businessId || 'Pending ID assignment';
  const ownerId = application.businessOwnerId || 'Pending ID assignment';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-slate-200 text-slate-700">
              <Ban size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Withdraw Application
              </h3>
              <p className="text-xs text-slate-500">
                Close onboarding — no reopen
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

        {withdrawalSucceeded && withdrawalReceipt ? (
          <div className="p-6 space-y-4 text-xs text-slate-600">
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-semibold text-xs leading-relaxed flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>
                Application withdrawn
                {withdrawalReceipt.created
                  ? ''
                  : ' (same withdrawal already saved)'}
                . Status is <strong>{withdrawalReceipt.status}</strong>.
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
              <div className="flex justify-between items-center gap-3">
                <span className="text-slate-500">Status:</span>
                <span className="font-semibold text-slate-800">
                  {withdrawalReceipt.status}
                </span>
              </div>
              <div className="pt-1 border-t border-slate-200/80">
                <p className="text-slate-500 mb-1">Saved withdrawal reason</p>
                <p className="text-slate-800 whitespace-pre-wrap">
                  {withdrawalReceipt.withdrawalReason}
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
                    Withdrawal succeeded, but refreshing the live detail failed.
                    Retry refresh — do not withdraw again.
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
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60"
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

            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-slate-600 space-y-2">
              <p>
                <span className="font-semibold text-slate-900">{businessName}</span>
              </p>
              <div className="grid grid-cols-1 gap-1 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Application ID</span>
                  <span className="font-mono text-slate-800">{application.id}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Business ID</span>
                  <span className="font-mono text-slate-800">{businessId}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Owner ID</span>
                  <span className="font-mono text-slate-800">{ownerId}</span>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11.5px] leading-relaxed">
              Withdrawal permanently closes this onboarding application. There
              is no reopen action. Audit history and reserved IDs are preserved.
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-700">
                Withdrawal Reason <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (localError) setLocalError(null);
                }}
                disabled={busy || needsApplicationRefresh}
                maxLength={MAX_WITHDRAWAL_REASON_LENGTH}
                placeholder="e.g. Applicant withdrew interest, duplicate registration, jurisdiction change..."
                className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:ring-2 focus:ring-slate-500 focus:border-transparent disabled:opacity-60"
                required
              />
              <p className="text-[11px] text-slate-500 text-right">
                {trimmedLength}/{MAX_WITHDRAWAL_REASON_LENGTH}
              </p>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                disabled={busy || needsApplicationRefresh}
                className="mt-0.5 rounded border-slate-300 text-slate-800 focus:ring-slate-500"
              />
              <span className="text-[11.5px] text-slate-600">
                I confirm this application should be withdrawn. Onboarding will
                close with no reopen action.
              </span>
            </label>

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
                disabled={busy || !canSubmit || needsApplicationRefresh}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Withdrawing...' : 'Confirm Withdrawal'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
