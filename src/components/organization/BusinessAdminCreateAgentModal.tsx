import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import {
  businessAdminAgentCreateIntentFingerprint,
  generateBusinessAdminAgentCreateIdempotencyKey,
  mapBusinessAdminStaffError,
  validateCreateBusinessAdminAgentStaffForm,
} from '../../auth/businessAdminStaff';
import { useAuth } from '../../context/AuthContext';
import { createBusinessAdminAgentStaff } from '../../services/businessAdminAgentStaffCreateService';
import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';
import {
  BA_AGENT_CREATE_OWNER_PROVISION_NOTE,
  BA_AGENT_PASSCODE_DIGIT_COUNT,
} from '../../types/businessAdminStaff';

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  username: '',
  email: '',
  phone: '',
  passcode: '',
  confirmPasscode: '',
};

interface BusinessAdminCreateAgentModalProps {
  onClose: () => void;
  onCreated: (staff: BusinessAdminStaffView, created: boolean) => void;
}

/**
 * Live BA Create Agent — createBusinessAdminAgentStaff only.
 * One idempotencyKey per create intent; never persist passcode.
 */
export const BusinessAdminCreateAgentModal: React.FC<
  BusinessAdminCreateAgentModalProps
> = ({ onClose, onCreated }) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessAdminId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [needsNewIntent, setNeedsNewIntent] = useState(false);
  const [showPasscode, setShowPasscode] = useState(false);

  const idempotencyKeyRef = useRef(generateBusinessAdminAgentCreateIdempotencyKey());
  const boundFingerprintRef = useRef<string | null>(null);
  const submitLockRef = useRef(false);
  const uncertainOutcomeRef = useRef(false);

  useEffect(() => {
    // New session → new create intent.
    idempotencyKeyRef.current = generateBusinessAdminAgentCreateIdempotencyKey();
    boundFingerprintRef.current = null;
    uncertainOutcomeRef.current = false;
    setNeedsNewIntent(false);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowPasscode(false);
  }, [sessionKey]);

  const clearPasscodeFields = () => {
    setForm((prev) => ({ ...prev, passcode: '', confirmPasscode: '' }));
  };

  const startNewCreateIntent = () => {
    idempotencyKeyRef.current = generateBusinessAdminAgentCreateIdempotencyKey();
    boundFingerprintRef.current = null;
    uncertainOutcomeRef.current = false;
    setNeedsNewIntent(false);
    setFormError(null);
  };

  const currentFingerprint = () =>
    businessAdminAgentCreateIntentFingerprint({
      firstName: form.firstName,
      lastName: form.lastName,
      username: form.username,
      email: form.email,
      phone: form.phone,
      passcode: form.passcode,
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;

    const validationError = validateCreateBusinessAdminAgentStaffForm(form);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const fingerprint = currentFingerprint();

    if (
      uncertainOutcomeRef.current &&
      boundFingerprintRef.current !== null &&
      boundFingerprintRef.current !== fingerprint
    ) {
      setNeedsNewIntent(true);
      setFormError(
        'Form details changed after an uncertain create result. Start a new create intent before submitting again — the previous key will not be reused for different details.'
      );
      return;
    }

    if (needsNewIntent) {
      setFormError(
        'Start a new create intent before submitting different Agent details.'
      );
      return;
    }

    if (boundFingerprintRef.current === null) {
      boundFingerprintRef.current = fingerprint;
    } else if (boundFingerprintRef.current !== fingerprint) {
      // Form changed before any uncertain outcome — require explicit new intent.
      setNeedsNewIntent(true);
      setFormError(
        'Form details changed for this create key. Start a new create intent to submit the updated details.'
      );
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    const keyAtStart = sessionKeyRef.current;
    const idempotencyKey = idempotencyKeyRef.current;

    try {
      const result = await createBusinessAdminAgentStaff({
        firstName: form.firstName,
        lastName: form.lastName,
        username: form.username.trim() || undefined,
        email: form.email,
        phone: form.phone.trim() || undefined,
        passcode: form.passcode,
        idempotencyKey,
      });
      if (keyAtStart !== sessionKeyRef.current) return;

      // Success (created true or identical replay created:false).
      clearPasscodeFields();
      setShowPasscode(false);
      uncertainOutcomeRef.current = false;
      onCreated(result.staff, result.created);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessAdminStaffError(err);

      if (mapped.kind === 'already_exists') {
        // Conflict — not success. Keep passcode cleared from display after error path?
        // Do not claim success; allow new intent if fingerprint conflict message.
        setFormError(mapped.message);
        if (/different request details/i.test(mapped.message)) {
          setNeedsNewIntent(true);
        }
        clearPasscodeFields();
        return;
      }

      if (
        mapped.kind === 'service_unavailable' ||
        mapped.kind === 'unknown'
      ) {
        uncertainOutcomeRef.current = true;
        // Ambiguous: try to reconcile via BA get if we somehow know staffId — we don't.
        // Keep same key + fingerprint for identical retry; do not claim success.
        setFormError(
          `${mapped.message} If the Agent may already exist, retry with the same details (same create key) or refresh the directory. Do not change the form unless you start a new create intent.`
        );
        // Attempt directory reconcile is caller's job after retry; optionally probe is N/A without id.
        return;
      }

      setFormError(mapped.message);
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div
        className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto"
        role="dialog"
        aria-label="Create Agent"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-slate-900 text-base">Create Agent</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Role is fixed to Agent. {BA_AGENT_CREATE_OWNER_PROVISION_NOTE}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-md cursor-pointer disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-3 text-xs"
          autoComplete="off"
        >
          {formError && (
            <div
              className="flex items-start gap-2 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-950"
              role="alert"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-2 min-w-0">
                <p className="font-medium">{formError}</p>
                {needsNewIntent && (
                  <button
                    type="button"
                    onClick={startNewCreateIntent}
                    className="text-[11px] font-bold text-[#0D93AA] cursor-pointer"
                  >
                    Start new create intent
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ba-create-first-name"
                className="block text-slate-700 font-semibold mb-1"
              >
                First name *
              </label>
              <input
                id="ba-create-first-name"
                type="text"
                required
                disabled={submitting}
                value={form.firstName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, firstName: e.target.value }))
                }
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="ba-create-last-name"
                className="block text-slate-700 font-semibold mb-1"
              >
                Last name *
              </label>
              <input
                id="ba-create-last-name"
                type="text"
                required
                disabled={submitting}
                value={form.lastName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, lastName: e.target.value }))
                }
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ba-create-username"
              className="block text-slate-700 font-semibold mb-1"
            >
              Username (optional)
            </label>
            <input
              id="ba-create-username"
              type="text"
              disabled={submitting}
              value={form.username}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, username: e.target.value }))
              }
              placeholder="Derived from name if blank"
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="ba-create-email"
              className="block text-slate-700 font-semibold mb-1"
            >
              Email *
            </label>
            <input
              id="ba-create-email"
              type="email"
              required
              disabled={submitting}
              value={form.email}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, email: e.target.value }))
              }
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="ba-create-phone"
              className="block text-slate-700 font-semibold mb-1"
            >
              Phone (optional)
            </label>
            <input
              id="ba-create-phone"
              type="tel"
              disabled={submitting}
              value={form.phone}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, phone: e.target.value }))
              }
              placeholder="+260XXXXXXXXX"
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="ba-create-passcode"
              className="block text-slate-700 font-semibold mb-1"
            >
              Agent passcode (exactly {BA_AGENT_PASSCODE_DIGIT_COUNT} digits) *
            </label>
            <input
              id="ba-create-passcode"
              type={showPasscode ? 'text' : 'password'}
              inputMode="numeric"
              autoComplete="new-password"
              required
              disabled={submitting}
              maxLength={BA_AGENT_PASSCODE_DIGIT_COUNT}
              value={form.passcode}
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, '').slice(
                  0,
                  BA_AGENT_PASSCODE_DIGIT_COUNT
                );
                setForm((prev) => ({ ...prev, passcode: next }));
              }}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100 font-mono tracking-widest"
            />
          </div>

          <div>
            <label
              htmlFor="ba-create-confirm-passcode"
              className="block text-slate-700 font-semibold mb-1"
            >
              Confirm passcode *
            </label>
            <input
              id="ba-create-confirm-passcode"
              type={showPasscode ? 'text' : 'password'}
              inputMode="numeric"
              autoComplete="new-password"
              required
              disabled={submitting}
              maxLength={BA_AGENT_PASSCODE_DIGIT_COUNT}
              value={form.confirmPasscode}
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, '').slice(
                  0,
                  BA_AGENT_PASSCODE_DIGIT_COUNT
                );
                setForm((prev) => ({ ...prev, confirmPasscode: next }));
              }}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100 font-mono tracking-widest"
            />
            <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
              <input
                type="checkbox"
                checked={showPasscode}
                disabled={submitting}
                onChange={(e) => setShowPasscode(e.target.checked)}
              />
              Show passcode while typing
            </label>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Passcode is sent once and never stored in this browser. Creating a
            Business Admin or provisioning Auth is not available here.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || needsNewIntent}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-white bg-[#0D93AA] hover:bg-[#0B7F93] rounded-lg font-semibold shadow-2xs cursor-pointer disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Create Agent
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
