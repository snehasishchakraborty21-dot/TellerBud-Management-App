import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  applicationHasOwnerInitialPasscodeAudit,
  isOwnerInitialPasscodeDigits,
  mapBusinessOwnerInitialPasscodeError,
} from '../../auth/businessOwnerInitialPasscode';
import { issueBusinessOwnerInitialPasscode } from '../../services/businessOwnerInitialPasscodeService';
import type { IssueBusinessOwnerInitialPasscodeResponse } from '../../types/businessOwnerInitialPasscode';
import type { BusinessOnboardingApplication } from '../../types/businessOnboarding';

interface IssueOwnerInitialPasscodePanelProps {
  application: BusinessOnboardingApplication;
  /** Reload authoritative application detail (audit / delivery). */
  onReloadStatus: () => Promise<BusinessOnboardingApplication | null>;
  onToast?: (message: string) => void;
}

type PanelPhase =
  | 'idle'
  | 'form'
  | 'submitting'
  | 'handoff'
  | 'already_issued'
  | 'ambiguous'
  | 'blocked_missing_email';

/**
 * Live Super Admin: issue Admin-typed initial Owner passcode.
 * Typed passcode is shown once for out-of-band handoff only — never persisted.
 */
export const IssueOwnerInitialPasscodePanel: React.FC<
  IssueOwnerInitialPasscodePanelProps
> = ({ application, onReloadStatus, onToast }) => {
  const ownerEmail = (application.websiteData.email || '').trim().toLowerCase();
  const businessOwnerId = (application.businessOwnerId || '').trim();
  const alreadyFromAudit = applicationHasOwnerInitialPasscodeAudit(
    application.auditLogs
  );

  const [phase, setPhase] = useState<PanelPhase>(() => {
    if (!ownerEmail) return 'blocked_missing_email';
    if (alreadyFromAudit) return 'already_issued';
    return 'idle';
  });
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [handoffPasscode, setHandoffPasscode] = useState<string | null>(null);
  const [receipt, setReceipt] =
    useState<IssueBusinessOwnerInitialPasscodeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const clearTypedSecrets = useCallback(() => {
    setPasscode('');
    setConfirmPasscode('');
    setHandoffPasscode(null);
  }, []);

  // Clear typed secrets on route/application/session change and unmount.
  useEffect(() => {
    clearTypedSecrets();
    setReceipt(null);
    setError(null);
    if (!ownerEmail) {
      setPhase('blocked_missing_email');
    } else if (alreadyFromAudit) {
      setPhase('already_issued');
    } else {
      setPhase('idle');
    }
    return () => {
      clearTypedSecrets();
    };
  }, [
    application.id,
    application.businessOwnerId,
    ownerEmail,
    alreadyFromAudit,
    clearTypedSecrets,
  ]);

  const openForm = () => {
    if (!ownerEmail) {
      setPhase('blocked_missing_email');
      setError(
        'Application email is missing. Stop issuance — do not invent an address.'
      );
      return;
    }
    if (!businessOwnerId) {
      setError('Business Owner ID is missing after activation.');
      return;
    }
    clearTypedSecrets();
    setReceipt(null);
    setError(null);
    setPhase('form');
  };

  const closeForm = () => {
    if (phase === 'submitting') return;
    clearTypedSecrets();
    setError(null);
    setPhase(alreadyFromAudit || receipt?.alreadyIssued ? 'already_issued' : 'idle');
  };

  const closeHandoff = () => {
    clearTypedSecrets();
    setPhase(
      receipt?.alreadyIssued || alreadyFromAudit ? 'already_issued' : 'idle'
    );
  };

  const refreshAuthoritativeStatus = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setError(null);
    try {
      const next = await onReloadStatus();
      clearTypedSecrets();
      if (!next) {
        setPhase('ambiguous');
        setError(
          'Could not refresh issuance status. Retry refresh before another issue attempt.'
        );
        return;
      }
      const issued = applicationHasOwnerInitialPasscodeAudit(next.auditLogs);
      if (issued) {
        setPhase('already_issued');
        setReceipt(null);
        onToast?.('Authoritative status: initial Owner passcode already issued.');
      } else if (!(next.websiteData.email || '').trim()) {
        setPhase('blocked_missing_email');
      } else {
        setPhase('idle');
        onToast?.('Authoritative status: initial passcode not yet recorded.');
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phase === 'submitting') return;
    setError(null);

    if (!ownerEmail) {
      clearTypedSecrets();
      setPhase('blocked_missing_email');
      setError(
        'Application email is missing. Stop issuance — do not invent an address.'
      );
      return;
    }
    if (!businessOwnerId) {
      clearTypedSecrets();
      setError('Business Owner ID is missing after activation.');
      return;
    }
    if (!isOwnerInitialPasscodeDigits(passcode)) {
      setError('Enter a six-digit Owner portal passcode.');
      return;
    }
    if (confirmPasscode !== passcode) {
      setError('Enter matching six-digit passcodes.');
      return;
    }

    const typedForHandoff = passcode;
    setPhase('submitting');
    try {
      const result = await issueBusinessOwnerInitialPasscode({
        businessOwnerId,
        passcode,
        confirmPasscode,
      });
      // Drop form fields immediately; keep handoff copy only if newly issued.
      setPasscode('');
      setConfirmPasscode('');
      setReceipt(result);

      if (result.alreadyIssued) {
        setHandoffPasscode(null);
        setPhase('already_issued');
        onToast?.(
          'Initial passcode was already issued. No new passcode was created or revealed.'
        );
        await onReloadStatus();
        return;
      }

      if (result.passcodeIssued) {
        setHandoffPasscode(typedForHandoff);
        setPhase('handoff');
        onToast?.('Initial Owner passcode issued. Confirm handoff out of band.');
        await onReloadStatus();
        return;
      }

      setHandoffPasscode(null);
      setPhase('ambiguous');
      setError(
        'Issuance response was inconclusive. Refresh authoritative status before another action.'
      );
    } catch (err) {
      const mapped = mapBusinessOwnerInitialPasscodeError(err);
      clearTypedSecrets();
      setReceipt(null);
      if (mapped.kind === 'already_exists') {
        setPhase('already_issued');
        setError(mapped.message);
        await onReloadStatus();
        return;
      }
      if (mapped.kind === 'ambiguous' || mapped.kind === 'service_unavailable') {
        setPhase('ambiguous');
        setError(mapped.message);
        await onReloadStatus();
        return;
      }
      setPhase('form');
      setError(mapped.message);
    }
  };

  if (application.status !== 'Active') return null;

  return (
    <div
      role="region"
      aria-label="Issue Owner initial passcode"
      className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 space-y-3 shadow-xs"
    >
      <div className="flex items-start gap-2.5">
        <KeyRound size={16} className="shrink-0 mt-0.5 text-[#0D93AA]" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-bold text-slate-900">
            Owner initial passcode
          </p>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            After activation, issue a six-digit passcode for the application
            email and hand it to the Owner out of band. The server never returns
            plaintext afterward.
          </p>
          <p className="text-[11px] text-slate-500">
            Sign-in email (read-only):{' '}
            {ownerEmail ? (
              <strong className="font-mono text-slate-800">{ownerEmail}</strong>
            ) : (
              <span className="text-rose-700 font-semibold">
                Missing — issuance blocked
              </span>
            )}
          </p>
          {businessOwnerId && (
            <p className="text-[11px] text-slate-500">
              Owner ID:{' '}
              <strong className="font-mono text-slate-800">
                {businessOwnerId}
              </strong>
            </p>
          )}
        </div>
      </div>

      {phase === 'blocked_missing_email' && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-900">
          <ShieldAlert size={14} className="shrink-0 mt-0.5" />
          <span>
            Application email is missing or conflicting. Do not invent an
            address. Resolve the website application email before issuance.
          </span>
        </div>
      )}

      {phase === 'already_issued' && (
        <div className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-[11px] text-teal-950">
          <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Initial passcode already issued</p>
            <p>
              No passcode is shown or rotated. The Owner signs in with the
              application email and the passcode you handed out of band.
            </p>
            {receipt?.email && (
              <p>
                Bound email:{' '}
                <strong className="font-mono">{receipt.email}</strong>
              </p>
            )}
          </div>
        </div>
      )}

      {phase === 'ambiguous' && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 space-y-2 text-[11px] text-amber-950">
          <div className="flex items-start gap-2">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <p>
              {error ||
                'Issuance result is uncertain. Refresh authoritative status before another action — do not rotate blindly.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshAuthoritativeStatus()}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold underline cursor-pointer disabled:opacity-50"
          >
            <RotateCcw
              size={12}
              className={isRefreshing ? 'animate-spin' : undefined}
            />
            {isRefreshing ? 'Refreshing…' : 'Refresh issuance status'}
          </button>
        </div>
      )}

      {phase === 'idle' && (
        <button
          type="button"
          onClick={openForm}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D93AA] hover:bg-[#0b8296] text-white text-[11px] font-bold cursor-pointer"
        >
          <Lock size={12} />
          Issue Owner Initial Passcode
        </button>
      )}

      {(phase === 'form' || phase === 'submitting') && (
        <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-100 pt-3">
          <p className="text-[11px] text-slate-600">
            Enter and confirm a six-digit passcode. It is shown once after a
            successful issue for out-of-band handoff only.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 text-[10.5px] font-bold text-slate-700 uppercase tracking-wider">
              Passcode
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={passcode}
                disabled={phase === 'submitting'}
                onChange={(e) =>
                  setPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-mono tracking-widest"
              />
            </label>
            <label className="space-y-1 text-[10.5px] font-bold text-slate-700 uppercase tracking-wider">
              Confirm passcode
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={confirmPasscode}
                disabled={phase === 'submitting'}
                onChange={(e) =>
                  setConfirmPasscode(
                    e.target.value.replace(/\D/g, '').slice(0, 6)
                  )
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-mono tracking-widest"
              />
            </label>
          </div>
          {error && (
            <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={
                phase === 'submitting' ||
                !isOwnerInitialPasscodeDigits(passcode) ||
                confirmPasscode !== passcode
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D93AA] hover:bg-[#0b8296] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {phase === 'submitting' ? 'Issuing…' : 'Confirm & issue'}
            </button>
            <button
              type="button"
              onClick={closeForm}
              disabled={phase === 'submitting'}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 cursor-pointer disabled:opacity-50"
            >
              <X size={12} />
              Cancel
            </button>
          </div>
        </form>
      )}

      {phase === 'handoff' && handoffPasscode && receipt && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 space-y-2 text-[11px] text-emerald-950">
          <div className="flex items-start gap-2">
            <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <p className="font-bold">Passcode issued — confirm handoff</p>
              <p>{receipt.adminHandoff.instruction}</p>
              <p>
                Bound email:{' '}
                <strong className="font-mono">{receipt.email}</strong>
              </p>
              <p className="font-mono text-base tracking-[0.35em] bg-white/80 border border-emerald-200 rounded-lg px-3 py-2 w-fit">
                {handoffPasscode}
              </p>
              <p className="text-emerald-800/90">
                This value is shown once here. It is not saved in storage, URL,
                logs, or list/detail state.
              </p>
              {receipt.authLinkOutcome !== 'linked' &&
                receipt.authLinkOutcome !== 'already_linked' && (
                  <p className="text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                    Auth link outcome: {receipt.authLinkOutcome}. Passcode was
                    issued; Auth linking may need a later retry without rotating
                    the passcode.
                  </p>
                )}
            </div>
          </div>
          <button
            type="button"
            onClick={closeHandoff}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
          >
            Done — clear from screen
          </button>
        </div>
      )}
    </div>
  );
};
