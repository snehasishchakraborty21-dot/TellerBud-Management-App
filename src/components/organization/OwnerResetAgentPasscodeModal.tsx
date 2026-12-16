import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import {
  OWNER_AGENT_PASSCODE_RESET_EFFECT_COPY,
  OWNER_AGENT_PASSCODE_RESULT_UNCONFIRMED,
  canOwnerResetAgentPasscode,
  isValidOwnerAgentFourDigitPasscode,
  mapBusinessStaffError,
} from '../../auth/businessStaff';
import { useAuth } from '../../context/AuthContext';
import {
  reloadBusinessAgentStaff,
  resetBusinessAgentStaffPasscode,
} from '../../services/businessAgentStaffMutateService';
import type { BusinessStaffListItem } from '../../types/businessStaff';
import { AGENT_PASSCODE_DIGIT_COUNT } from '../../types/businessStaff';

interface OwnerResetAgentPasscodeModalProps {
  staff: BusinessStaffListItem;
  onClose: () => void;
  onReset: (staffId: string, profileVersion: number) => void;
  onUnconfirmed: (message: string) => void;
}

/**
 * Live Owner Reset Agent passcode — resetBusinessAgentStaffPasscode only.
 * Masked inputs; never display or persist passcode after save; no current passcode.
 */
export const OwnerResetAgentPasscodeModal: React.FC<
  OwnerResetAgentPasscodeModalProps
> = ({ staff, onClose, onReset, onUnconfirmed }) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessOwnerId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [target, setTarget] = useState(staff);
  const [expectedVersion, setExpectedVersion] = useState<number | null>(
    staff.profileVersion
  );
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [blockResubmit, setBlockResubmit] = useState(false);
  const submitLockRef = useRef(false);

  const clearPasscodeFields = () => {
    setNewPasscode('');
    setConfirmPasscode('');
  };

  useEffect(() => {
    setTarget(staff);
    setExpectedVersion(staff.profileVersion);
    clearPasscodeFields();
    setReason('');
    setFormError(null);
    setBlockResubmit(false);
  }, [staff.staffId, staff.profileVersion, sessionKey]);

  const canSubmit =
    canOwnerResetAgentPasscode(target) &&
    !submitting &&
    !blockResubmit &&
    isValidOwnerAgentFourDigitPasscode(newPasscode) &&
    newPasscode === confirmPasscode &&
    reason.trim() !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || !canSubmit) return;
    if (newPasscode !== confirmPasscode) {
      setFormError('Passcode confirmation does not match.');
      return;
    }
    if (!isValidOwnerAgentFourDigitPasscode(newPasscode)) {
      setFormError(`Passcode must be exactly ${AGENT_PASSCODE_DIGIT_COUNT} digits.`);
      return;
    }
    if (!reason.trim()) {
      setFormError('Reason is required.');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    const keyAtStart = sessionKeyRef.current;
    const versionBefore = expectedVersion;

    try {
      const result = await resetBusinessAgentStaffPasscode({
        staffId: target.staffId,
        newPasscode,
        reason: reason.trim(),
        expectedProfileVersion: expectedVersion,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      clearPasscodeFields();
      onReset(result.staffId, result.profileVersion);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessStaffError(err);
      if (mapped.kind === 'aborted') {
        try {
          const res = await reloadBusinessAgentStaff(target.staffId);
          if (keyAtStart !== sessionKeyRef.current) return;
          setTarget(res);
          setExpectedVersion(res.profileVersion);
          clearPasscodeFields();
          setFormError(
            'Saved profile reloaded after a stale-version abort. Enter a new passcode and reason before retrying.'
          );
        } catch {
          setFormError(mapped.message);
          clearPasscodeFields();
        }
        return;
      }
      if (
        mapped.kind === 'service_unavailable' ||
        /network|unavailable|internal|deadline/i.test(mapped.message)
      ) {
        try {
          const res = await reloadBusinessAgentStaff(target.staffId);
          if (keyAtStart !== sessionKeyRef.current) return;
          setTarget(res);
          setExpectedVersion(res.profileVersion);
          clearPasscodeFields();
          setBlockResubmit(true);
          const advanced =
            versionBefore !== null &&
            res.profileVersion !== null &&
            res.profileVersion > versionBefore;
          const message = advanced
            ? `${OWNER_AGENT_PASSCODE_RESULT_UNCONFIRMED} Profile version advanced; treat as possibly applied.`
            : OWNER_AGENT_PASSCODE_RESULT_UNCONFIRMED;
          setFormError(message);
          onUnconfirmed(message);
          return;
        } catch {
          clearPasscodeFields();
          setBlockResubmit(true);
          setFormError(OWNER_AGENT_PASSCODE_RESULT_UNCONFIRMED);
          onUnconfirmed(OWNER_AGENT_PASSCODE_RESULT_UNCONFIRMED);
          return;
        }
      }
      clearPasscodeFields();
      setFormError(mapped.message);
    } finally {
      if (keyAtStart === sessionKeyRef.current) {
        submitLockRef.current = false;
        setSubmitting(false);
      }
    }
  };

  if (!canOwnerResetAgentPasscode(target)) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="owner-reset-passcode-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div>
            <h2
              id="owner-reset-passcode-title"
              className="text-sm font-bold text-gray-900"
            >
              Reset Agent passcode
            </h2>
            <p className="text-xs text-gray-500 mt-0.5 font-mono">
              {target.staffId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="text-gray-400 hover:text-gray-700 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4" autoComplete="off">
          <p className="text-xs text-gray-700 bg-cyan-50 border border-cyan-100 rounded-xl p-3">
            {OWNER_AGENT_PASSCODE_RESET_EFFECT_COPY}
          </p>
          <p className="text-xs text-gray-500">
            Administrative reset — the Agent’s current passcode is not required.
          </p>

          {formError && (
            <div
              role="alert"
              className="flex gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{formError}</p>
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              New 4-digit passcode
            </span>
            <input
              type="password"
              inputMode="numeric"
              pattern={`\\d{${AGENT_PASSCODE_DIGIT_COUNT}}`}
              maxLength={AGENT_PASSCODE_DIGIT_COUNT}
              value={newPasscode}
              onChange={(e) =>
                setNewPasscode(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
              disabled={submitting || blockResubmit}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm tracking-widest"
              autoComplete="new-password"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Confirm passcode
            </span>
            <input
              type="password"
              inputMode="numeric"
              pattern={`\\d{${AGENT_PASSCODE_DIGIT_COUNT}}`}
              maxLength={AGENT_PASSCODE_DIGIT_COUNT}
              value={confirmPasscode}
              onChange={(e) =>
                setConfirmPasscode(
                  e.target.value.replace(/\D/g, '').slice(0, 4)
                )
              }
              disabled={submitting || blockResubmit}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm tracking-widest"
              autoComplete="new-password"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Reason (required)
            </span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting || blockResubmit}
              rows={2}
              maxLength={500}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3 py-2 text-xs font-semibold text-gray-600 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              {blockResubmit ? 'Close' : 'Cancel'}
            </button>
            {!blockResubmit && (
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0B7F93] disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Reset passcode
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
