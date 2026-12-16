import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import {
  canBusinessAdminEditAgentStaff,
  mapBusinessAdminStaffError,
  normalizeBaAgentEditEmail,
  normalizeBaAgentEditPhone,
} from '../../auth/businessAdminStaff';
import { useAuth } from '../../context/AuthContext';
import { updateBusinessAdminAgentStaff } from '../../services/businessAdminAgentStaffMutateService';
import { getBusinessAdminStaff } from '../../services/businessAdminStaffService';
import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';
import { BA_STAFF_NAME_MAX_LENGTH } from '../../types/businessAdminStaff';

interface BusinessAdminEditAgentModalProps {
  staff: BusinessAdminStaffView;
  onClose: () => void;
  onUpdated: (staff: BusinessAdminStaffView, created: boolean) => void;
}

/**
 * Live BA Edit Agent — updateBusinessAdminAgentStaff only.
 * firstName, lastName, email, optional phone; expectedProfileVersion when known.
 */
export const BusinessAdminEditAgentModal: React.FC<
  BusinessAdminEditAgentModalProps
> = ({ staff, onClose, onUpdated }) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessAdminId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [target, setTarget] = useState(staff);
  const [firstName, setFirstName] = useState(staff.firstName);
  const [lastName, setLastName] = useState(staff.lastName);
  const [email, setEmail] = useState(staff.email || '');
  const [phone, setPhone] = useState(staff.phone || '');
  const [expectedVersion, setExpectedVersion] = useState<number | null>(
    staff.profileVersion
  );
  const [staleNotice, setStaleNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const loadRequestIdRef = useRef(0);

  const applyStaff = (next: BusinessAdminStaffView) => {
    setTarget(next);
    setFirstName(next.firstName);
    setLastName(next.lastName);
    setEmail(next.email || '');
    setPhone(next.phone || '');
    setExpectedVersion(next.profileVersion);
  };

  const reloadProfile = async (opts?: { stale?: boolean }) => {
    const requestId = ++loadRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoadingProfile(true);
    setFormError(null);
    try {
      const res = await getBusinessAdminStaff(target.staffId);
      if (
        requestId !== loadRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      applyStaff(res.staff);
      if (opts?.stale) {
        setStaleNotice(
          'Saved profile reloaded after a stale-version abort. Review the fields below before retrying.'
        );
      }
    } catch (err) {
      if (
        requestId !== loadRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setFormError(mapBusinessAdminStaffError(err).message);
    } finally {
      if (
        requestId === loadRequestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoadingProfile(false);
      }
    }
  };

  useEffect(() => {
    applyStaff(staff);
    setStaleNotice(null);
    setFormError(null);
    void reloadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when staff/session changes
  }, [staff.staffId, sessionKey]);

  const canSubmit =
    canBusinessAdminEditAgentStaff(target) &&
    !submitting &&
    !loadingProfile &&
    firstName.trim() !== '' &&
    lastName.trim() !== '' &&
    email.trim() !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || !canSubmit) return;
    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    setStaleNotice(null);
    const keyAtStart = sessionKeyRef.current;

    const emailNorm = normalizeBaAgentEditEmail(email);
    if (emailNorm.ok === false) {
      setFormError(emailNorm.message);
      submitLockRef.current = false;
      setSubmitting(false);
      return;
    }
    const phoneNorm = normalizeBaAgentEditPhone(phone);
    if (phoneNorm.ok === false) {
      setFormError(phoneNorm.message);
      submitLockRef.current = false;
      setSubmitting(false);
      return;
    }
    if (
      firstName.trim().length > BA_STAFF_NAME_MAX_LENGTH ||
      lastName.trim().length > BA_STAFF_NAME_MAX_LENGTH
    ) {
      setFormError(`Names must be at most ${BA_STAFF_NAME_MAX_LENGTH} characters.`);
      submitLockRef.current = false;
      setSubmitting(false);
      return;
    }

    try {
      const result = await updateBusinessAdminAgentStaff({
        staffId: target.staffId,
        firstName,
        lastName,
        email: emailNorm.email,
        phone: phoneNorm.phone,
        expectedProfileVersion: expectedVersion,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      onUpdated(result.staff, result.created);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessAdminStaffError(err);
      if (mapped.kind === 'aborted') {
        await reloadProfile({ stale: true });
        return;
      }
      if (
        mapped.kind === 'service_unavailable' ||
        /network|unavailable|internal|deadline/i.test(mapped.message)
      ) {
        try {
          const res = await getBusinessAdminStaff(target.staffId);
          if (keyAtStart !== sessionKeyRef.current) return;
          const saved = res.staff;
          const matched =
            saved.firstName.trim() === firstName.trim().replace(/\s+/g, ' ') &&
            saved.lastName.trim() === lastName.trim().replace(/\s+/g, ' ') &&
            (saved.email || '').toLowerCase() === emailNorm.email &&
            (saved.phone || null) === phoneNorm.phone;
          if (matched) {
            onUpdated(saved, false);
            return;
          }
          applyStaff(saved);
          setFormError(
            'Result unconfirmed after a network issue. Reloaded saved profile — review before retrying.'
          );
          return;
        } catch {
          /* fall through */
        }
      }
      setFormError(mapped.message);
    } finally {
      if (keyAtStart === sessionKeyRef.current) {
        submitLockRef.current = false;
        setSubmitting(false);
      }
    }
  };

  if (!canBusinessAdminEditAgentStaff(target)) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ba-edit-agent-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div>
            <h2
              id="ba-edit-agent-title"
              className="text-sm font-bold text-gray-900"
            >
              Edit Agent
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-gray-600">
            Update first name, last name, email, and optional phone only. Role,
            status, booth, and Auth are unchanged here.
          </p>

          {staleNotice && (
            <div
              role="status"
              className="flex gap-2 p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{staleNotice}</p>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{formError}</p>
            </div>
          )}

          {loadingProfile && (
            <p className="text-xs text-gray-500 inline-flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading current profile…
            </p>
          )}

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              First name
            </span>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              disabled={submitting || loadingProfile}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              autoComplete="off"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Last name
            </span>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              disabled={submitting || loadingProfile}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              autoComplete="off"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Email
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting || loadingProfile}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              autoComplete="off"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Phone (optional)
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={submitting || loadingProfile}
              placeholder="+260XXXXXXXXX"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              autoComplete="off"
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
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
