import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import {
  BA_AGENT_PROVISION_EFFECT_COPY,
  canBusinessAdminProvisionAgentAuth,
  mapBusinessAdminStaffError,
} from '../../auth/businessAdminStaff';
import { useAuth } from '../../context/AuthContext';
import { provisionBusinessAdminAgentAuth } from '../../services/businessAdminAgentAuthProvisionService';
import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';

interface BusinessAdminProvisionAgentModalProps {
  staff: BusinessAdminStaffView;
  onClose: () => void;
  onProvisioned: (staff: BusinessAdminStaffView, created: boolean) => void;
}

/**
 * Live BA Provision Agent Account — provisionBusinessAdminAgentAuth only.
 * Cancel sends no request. Duplicate submit blocked while pending.
 */
export const BusinessAdminProvisionAgentModal: React.FC<
  BusinessAdminProvisionAgentModalProps
> = ({ staff, onClose, onProvisioned }) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessAdminId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [target, setTarget] = useState(staff);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  useEffect(() => {
    setTarget(staff);
    setFormError(null);
  }, [staff.staffId, staff.status, staff.authProvisioned, sessionKey]);

  const eligible = canBusinessAdminProvisionAgentAuth(target);

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const handleConfirm = async () => {
    if (submitLockRef.current || submitting || !eligible) return;
    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    const keyAtStart = sessionKeyRef.current;

    try {
      const result = await provisionBusinessAdminAgentAuth({
        staffId: target.staffId,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      onProvisioned(result.staff, result.created);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      setFormError(mapBusinessAdminStaffError(err).message);
    } finally {
      if (keyAtStart === sessionKeyRef.current) {
        submitLockRef.current = false;
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div
        className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4"
        role="dialog"
        aria-modal="true"
        aria-label="Provision Agent Account"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-slate-900 text-base">
              Provision Agent Account
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {target.firstName} {target.lastName} ({target.staffId})
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-md cursor-pointer disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {formError && (
          <div
            className="flex items-start gap-2 p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-900 text-xs"
            role="alert"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <p className="font-medium">{formError}</p>
          </div>
        )}

        {!eligible ? (
          <p className="text-xs text-slate-600">
            Provision Agent Account is only available for Active Agents in this
            Business that are not already Auth-provisioned. Business Admin
            accounts and inactive Agents cannot be provisioned here.
          </p>
        ) : (
          <div className="space-y-2 text-xs text-slate-700">
            <p>
              Create the Agent Auth link for{' '}
              <span className="font-semibold font-mono">{target.staffId}</span>.
              Booth Assignment is separate — Unassigned Agents can still be
              provisioned.
            </p>
            <p className="text-slate-500">{BA_AGENT_PROVISION_EFFECT_COPY}</p>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!eligible || submitting}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg font-semibold shadow-2xs cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {submitting ? 'Provisioning…' : 'Confirm Provision'}
          </button>
        </div>
      </div>
    </div>
  );
};
