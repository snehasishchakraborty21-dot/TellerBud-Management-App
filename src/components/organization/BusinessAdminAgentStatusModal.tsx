import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import {
  BA_AGENT_DEACTIVATE_EFFECT_COPY,
  businessAdminAgentStatusAction,
  mapBusinessAdminStaffError,
} from '../../auth/businessAdminStaff';
import { useAuth } from '../../context/AuthContext';
import { setBusinessAdminAgentStaffStatus } from '../../services/businessAdminAgentStaffMutateService';
import { getBusinessAdminStaff } from '../../services/businessAdminStaffService';
import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';
import {
  BA_STAFF_STATUS_ACTIVE,
  BA_STAFF_STATUS_INACTIVE,
} from '../../types/businessAdminStaff';

interface BusinessAdminAgentStatusModalProps {
  staff: BusinessAdminStaffView;
  onClose: () => void;
  onUpdated: (staff: BusinessAdminStaffView, created: boolean) => void;
}

/**
 * Live BA Activate / Deactivate Agent — setBusinessAdminAgentStaffStatus only.
 * Never offers Suspended as a BA transition.
 */
export const BusinessAdminAgentStatusModal: React.FC<
  BusinessAdminAgentStatusModalProps
> = ({ staff, onClose, onUpdated }) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessAdminId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [target, setTarget] = useState(staff);
  const [expectedVersion, setExpectedVersion] = useState<number | null>(
    staff.profileVersion
  );
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const action = businessAdminAgentStatusAction(target);
  const targetStatus =
    action === 'activate'
      ? BA_STAFF_STATUS_ACTIVE
      : action === 'deactivate'
        ? BA_STAFF_STATUS_INACTIVE
        : null;
  const title =
    action === 'activate'
      ? 'Activate Agent'
      : action === 'deactivate'
        ? 'Deactivate Agent'
        : 'Status unavailable';

  useEffect(() => {
    setTarget(staff);
    setExpectedVersion(staff.profileVersion);
    setReason('');
    setConfirmed(false);
    setFormError(null);
  }, [staff.staffId, staff.status, staff.profileVersion, sessionKey]);

  const canSubmit =
    action !== null &&
    targetStatus !== null &&
    confirmed &&
    !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || !canSubmit || !targetStatus) return;
    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    const keyAtStart = sessionKeyRef.current;

    try {
      const result = await setBusinessAdminAgentStaffStatus({
        staffId: target.staffId,
        status: targetStatus,
        reason: reason.trim() || null,
        expectedProfileVersion: expectedVersion,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      onUpdated(result.staff, result.created);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessAdminStaffError(err);
      if (mapped.kind === 'aborted') {
        try {
          const res = await getBusinessAdminStaff(target.staffId);
          if (keyAtStart !== sessionKeyRef.current) return;
          setTarget(res.staff);
          setExpectedVersion(res.staff.profileVersion);
          setConfirmed(false);
          setFormError(
            'Saved profile reloaded after a stale-version abort. Review status and confirm again before retrying.'
          );
        } catch {
          setFormError(mapped.message);
        }
        return;
      }
      if (
        mapped.kind === 'service_unavailable' ||
        /network|unavailable|internal|deadline/i.test(mapped.message)
      ) {
        try {
          const res = await getBusinessAdminStaff(target.staffId);
          if (keyAtStart !== sessionKeyRef.current) return;
          if (res.staff.status === targetStatus) {
            onUpdated(res.staff, false);
            return;
          }
          setTarget(res.staff);
          setExpectedVersion(res.staff.profileVersion);
          setFormError(
            'Result unconfirmed after a network issue. Reloaded saved status — review before retrying.'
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

  if (action === null || targetStatus === null) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
        <div
          role="dialog"
          aria-modal="true"
          className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-gray-900">{title}</h2>
          <p className="text-xs text-gray-600">
            Business Admins can only Activate or Deactivate Agents. Suspended
            is not an available BA transition for this staff member.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-[#0D93AA] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ba-agent-status-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div>
            <h2
              id="ba-agent-status-title"
              className="text-sm font-bold text-gray-900"
            >
              {title}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5 font-mono">
              {target.staffId} · current {target.status}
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
          {action === 'deactivate' && (
            <p className="text-xs text-gray-700 bg-amber-50 border border-amber-100 rounded-xl p-3">
              {BA_AGENT_DEACTIVATE_EFFECT_COPY}
            </p>
          )}
          {action === 'activate' && (
            <p className="text-xs text-gray-600">
              Activation restores Agent eligibility for sign-in and new offers
              when Auth is provisioned. Suspended is not offered here.
            </p>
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

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Reason (optional)
            </span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting}
              rows={2}
              maxLength={500}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />
          </label>

          <label className="flex items-start gap-2 text-xs text-gray-800">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={submitting}
              className="mt-0.5"
            />
            <span>
              I confirm setting status to <strong>{targetStatus}</strong> for
              this Agent.
            </span>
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
              {action === 'activate' ? 'Activate' : 'Deactivate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
