import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BusinessOnboardingApplication } from '../../types/businessOnboarding';
import type { ActivatePasscodeSetupDeliverySummary } from '../../types/businessOnboardingActivation';
import { passcodeSetupDeliveryOutcomeMessage } from '../../auth/businessOnboardingActivation';

interface ActivateBusinessModalProps {
  application: BusinessOnboardingApplication;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  /** Shown separately from Business Active after a successful activation receipt. */
  deliverySummary?: ActivatePasscodeSetupDeliverySummary | null;
  activationSucceeded?: boolean;
}

function deliveryTone(
  outcome: ActivatePasscodeSetupDeliverySummary['outcome']
): string {
  switch (outcome) {
    case 'sent':
    case 'already_sent':
    case 'skipped_admin_initial_passcode':
      return 'bg-emerald-50 border-emerald-200 text-emerald-900';
    case 'failed':
      return 'bg-rose-50 border-rose-200 text-rose-900';
    case 'uncertain':
    case 'skipped_existing_token':
    case 'pending_unconfigured':
    default:
      return 'bg-amber-50 border-amber-200 text-amber-950';
  }
}

export const ActivateBusinessModal: React.FC<ActivateBusinessModalProps> = ({
  application,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting = false,
  errorMessage = null,
  deliverySummary = null,
  activationSucceeded = false,
}) => {
  if (!isOpen) return null;

  const recipientEmail = (application.websiteData.email || '').trim();
  const hasApplicationEmail = recipientEmail.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-teal-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-100 text-teal-700">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Activate Business Account</h3>
              <p className="text-xs text-slate-500">Final Administrative Activation</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 text-xs text-slate-600">
          {activationSucceeded ? (
            <>
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-semibold text-xs leading-relaxed flex items-start gap-2">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <span>
                  Business is <strong>Active</strong>
                  {application.businessId ? ` (${application.businessId})` : ''}.
                  Next: issue the Owner initial passcode for out-of-band handoff.
                  Owner portal sign-in stays gated until that passcode is issued.
                </span>
              </div>

              {deliverySummary && (
                <div
                  role="status"
                  className={`p-3.5 border rounded-xl text-xs leading-relaxed flex items-start gap-2 ${deliveryTone(deliverySummary.outcome)}`}
                >
                  <Mail size={16} className="shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">
                      {deliverySummary.outcome ===
                      'skipped_admin_initial_passcode'
                        ? 'Owner passcode path'
                        : `Passcode setup email: ${deliverySummary.outcome}`}
                    </p>
                    <p className="font-medium">
                      {passcodeSetupDeliveryOutcomeMessage(deliverySummary)}
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="p-3.5 bg-teal-50/80 border border-teal-200 rounded-xl text-teal-900 font-semibold text-xs leading-relaxed">
                “Are you sure you want to activate this Business and Business Owner account?”
              </div>

              {!hasApplicationEmail && (
                <div
                  role="alert"
                  className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-medium text-rose-800"
                >
                  Application email is missing. Activation requires the website
                  application email — do not invent an address.
                </div>
              )}

              <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Business:</span>
                  <span className="font-semibold text-slate-900">{application.websiteData.businessName}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Business ID:</span>
                  <span className="font-mono font-bold text-teal-700">{application.businessId}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Owner Full Name:</span>
                  <span className="font-semibold text-slate-900">
                    {application.digitalOnboarding?.ownerFullLegalName || application.websiteData.ownerFullName}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Owner ID:</span>
                  <span className="font-mono font-bold text-teal-700">{application.businessOwnerId}</span>
                </div>
                <div className="flex justify-between items-center text-xs gap-2">
                  <span className="text-slate-500 shrink-0">
                    Application email (Owner sign-in):
                  </span>
                  <span className="font-mono font-medium text-slate-800 text-right">
                    {hasApplicationEmail ? (
                      recipientEmail
                    ) : (
                      <span className="text-rose-700">Missing</span>
                    )}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-[11.5px] text-slate-600">
                <p className="font-semibold text-slate-800">Upon Activation:</p>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  <li>Marks the onboarding application <strong className="text-emerald-700">Active</strong>.</li>
                  <li>Binds the website application email for Owner sign-in.</li>
                  <li>
                    Skips passcode-setup email / SMTP — Admin issues the initial
                    six-digit passcode next for out-of-band handoff.
                  </li>
                </ul>
              </div>
            </>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs font-medium text-red-700"
            >
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
          {activationSucceeded ? (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              Done
            </button>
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
                disabled={isSubmitting || !hasApplicationEmail}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-70"
              >
                {isSubmitting ? (
                  <span>Activating…</span>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    <span>Confirm & Activate Business</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
