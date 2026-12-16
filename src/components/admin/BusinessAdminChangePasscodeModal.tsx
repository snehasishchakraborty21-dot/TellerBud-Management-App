import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, KeyRound, Loader2, X } from 'lucide-react';
import {
  BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE,
  BA_PASSCODE_CHANGED_SIGN_IN_NOTICE,
  beginBusinessAdminPasscodeSignOut,
  isValidBusinessAdminSelfServicePasscode,
  mapBusinessAdminChangePasscodeError,
  validateBusinessAdminChangePasscodeFields,
} from '../../auth/businessAdminAuth';
import { useAuth } from '../../context/AuthContext';
import { changeBusinessAdminPasscode } from '../../services/businessAdminChangePasscodeService';
import {
  MAX_BUSINESS_ADMIN_PASSCODE_DIGITS,
  MIN_BUSINESS_ADMIN_PASSCODE_DIGITS,
} from '../../types/businessStaff';
import { useNavigate } from 'react-router-dom';

interface BusinessAdminChangePasscodeModalProps {
  onClose: () => void;
}

/**
 * Live BA self-service Change Passcode — changeBusinessAdminPasscode only.
 * On confirmed success: clear Firebase session and return to BA sign-in with a one-time notice.
 * Ambiguous network: local sign-out + guidance; never claim success or blind-retry.
 */
export const BusinessAdminChangePasscodeModal: React.FC<
  BusinessAdminChangePasscodeModalProps
> = ({ onClose }) => {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessAdminId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [finished, setFinished] = useState(false);
  const submitLockRef = useRef(false);

  const clearPasscodeFields = () => {
    setCurrentPasscode('');
    setNewPasscode('');
    setConfirmPasscode('');
  };

  useEffect(() => {
    clearPasscodeFields();
    setFormError(null);
    setFinished(false);
  }, [sessionKey]);

  const leaveToSignIn = async (notice: string) => {
    clearPasscodeFields();
    setFinished(true);
    // Arm before logout so the shared Staff Directory guard cannot send this
    // sign-out to the Owner portal while the session is already cleared.
    beginBusinessAdminPasscodeSignOut(notice);
    await logout();
    navigate('/login?portal=business-admin', {
      replace: true,
      state: { baPasscodeNotice: notice },
    });
  };

  const canSubmit =
    !submitting &&
    !finished &&
    isValidBusinessAdminSelfServicePasscode(currentPasscode) &&
    isValidBusinessAdminSelfServicePasscode(newPasscode) &&
    newPasscode === confirmPasscode &&
    newPasscode !== currentPasscode;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || !canSubmit) return;

    const validationError = validateBusinessAdminChangePasscodeFields({
      currentPasscode,
      newPasscode,
      confirmPasscode,
    });
    if (validationError) {
      setFormError(validationError);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    const keyAtStart = sessionKeyRef.current;

    try {
      const result = await changeBusinessAdminPasscode({
        currentPasscode,
        newPasscode,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      if (result.passcodeChanged !== true) {
        clearPasscodeFields();
        await leaveToSignIn(BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE);
        return;
      }
      clearPasscodeFields();
      await leaveToSignIn(BA_PASSCODE_CHANGED_SIGN_IN_NOTICE);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessAdminChangePasscodeError(err);
      if (
        mapped.kind === 'service_unavailable' ||
        /network|unavailable|internal|deadline/i.test(mapped.message)
      ) {
        clearPasscodeFields();
        await leaveToSignIn(BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE);
        return;
      }
      if (mapped.kind === 'inactive_session') {
        clearPasscodeFields();
        await leaveToSignIn(mapped.message);
        return;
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

  if (
    currentUser?.role !== 'business_admin' ||
    currentUser.authSource !== 'firebase'
  ) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ba-change-passcode-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0D93AA]/10 text-[#0D93AA] flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="ba-change-passcode-title"
                className="text-sm font-bold text-gray-900"
              >
                Change Passcode
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Business Admin self-service — not an Owner administrative reset.
              </p>
            </div>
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

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="p-5 space-y-4"
          autoComplete="off"
        >
          <p className="text-xs text-gray-600">
            After a successful change you will be signed out and must sign in
            with the new passcode. Passcodes are never shown again after save.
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
              Current passcode
            </span>
            <input
              type="password"
              inputMode="numeric"
              maxLength={MAX_BUSINESS_ADMIN_PASSCODE_DIGITS}
              value={currentPasscode}
              onChange={(e) =>
                setCurrentPasscode(
                  e.target.value
                    .replace(/\D/g, '')
                    .slice(0, MAX_BUSINESS_ADMIN_PASSCODE_DIGITS)
                )
              }
              disabled={submitting || finished}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm tracking-widest"
              autoComplete="current-password"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              New {MIN_BUSINESS_ADMIN_PASSCODE_DIGITS}–
              {MAX_BUSINESS_ADMIN_PASSCODE_DIGITS}-digit passcode
            </span>
            <input
              type="password"
              inputMode="numeric"
              maxLength={MAX_BUSINESS_ADMIN_PASSCODE_DIGITS}
              value={newPasscode}
              onChange={(e) =>
                setNewPasscode(
                  e.target.value
                    .replace(/\D/g, '')
                    .slice(0, MAX_BUSINESS_ADMIN_PASSCODE_DIGITS)
                )
              }
              disabled={submitting || finished}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm tracking-widest"
              autoComplete="new-password"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Confirm new passcode
            </span>
            <input
              type="password"
              inputMode="numeric"
              maxLength={MAX_BUSINESS_ADMIN_PASSCODE_DIGITS}
              value={confirmPasscode}
              onChange={(e) =>
                setConfirmPasscode(
                  e.target.value
                    .replace(/\D/g, '')
                    .slice(0, MAX_BUSINESS_ADMIN_PASSCODE_DIGITS)
                )
              }
              disabled={submitting || finished}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm tracking-widest"
              autoComplete="new-password"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3 py-2 text-xs font-semibold text-gray-600 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg hover:bg-[#0B7F93] disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Change passcode
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
