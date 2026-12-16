import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  MapPin,
  Pencil,
  Power,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  LIVE_BA_STAFF_READ_ONLY_NOTE,
  LIVE_BA_STAFF_SCOPE_LABEL,
  baStaffDisplayName,
  baStaffRoleLabel,
  businessAdminAgentStatusAction,
  canBusinessAdminAssignAgentBooth,
  canBusinessAdminEditAgentStaff,
  canBusinessAdminProvisionAgentAuth,
  canBusinessAdminResetAgentPasscode,
  formatBaStaffAssignment,
  mapBusinessAdminStaffError,
} from '../../auth/businessAdminStaff';
import { getBusinessAdminStaff } from '../../services/businessAdminStaffService';
import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';
import { BusinessAdminAgentStatusModal } from './BusinessAdminAgentStatusModal';
import { BusinessAdminAssignBoothModal } from './BusinessAdminAssignBoothModal';
import { BusinessAdminEditAgentModal } from './BusinessAdminEditAgentModal';
import { BusinessAdminProvisionAgentModal } from './BusinessAdminProvisionAgentModal';
import { BusinessAdminResetAgentPasscodeModal } from './BusinessAdminResetAgentPasscodeModal';

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
      <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
        {label}
      </span>
      <div className="text-xs font-semibold text-gray-900">{children}</div>
    </div>
  );
}

type AgentModal =
  | 'edit'
  | 'status'
  | 'passcode'
  | 'assign'
  | 'provision'
  | null;

interface BusinessAdminStaffDetailPanelProps {
  staffId: string;
  onBack: () => void;
}

export const BusinessAdminStaffDetailPanel: React.FC<
  BusinessAdminStaffDetailPanelProps
> = ({ staffId, onBack }) => {
  const [staff, setStaff] = useState<BusinessAdminStaffView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [modal, setModal] = useState<AgentModal>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessAdminStaff(staffId);
      if (requestId !== requestIdRef.current) return;
      setStaff(res.staff);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setStaff(null);
      setError(mapBusinessAdminStaffError(err).message);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [staffId]);

  useEffect(() => {
    requestIdRef.current += 1;
    setStaff(null);
    setModal(null);
    setFeedback(null);
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading staff detail…
        </p>
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Staff Directory
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">
            Staff unavailable
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This staff member was not found for your Business, or cannot be shown from the allowlisted Business Admin read.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setIsRefreshing(true);
              void load();
            }}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>
    );
  }

  const statusAction = businessAdminAgentStatusAction(staff);

  return (
    <div className="space-y-4">
      {modal === 'assign' && (
        <BusinessAdminAssignBoothModal
          staff={staff}
          onClose={() => setModal(null)}
          onAssigned={(updated) => {
            setStaff(updated);
            setModal(null);
            setFeedback(
              `${baStaffDisplayName(updated)} (${updated.staffId}) saved at ${formatBaStaffAssignment(updated)}.`
            );
            void load();
          }}
        />
      )}
      {modal === 'edit' && (
        <BusinessAdminEditAgentModal
          staff={staff}
          onClose={() => setModal(null)}
          onUpdated={(updated, created) => {
            setStaff(updated);
            setModal(null);
            setFeedback(
              created
                ? `Agent profile updated for ${baStaffDisplayName(updated)} (${updated.staffId}).`
                : `Agent profile already matched for ${baStaffDisplayName(updated)} (${updated.staffId}).`
            );
            void load();
          }}
        />
      )}
      {modal === 'status' && (
        <BusinessAdminAgentStatusModal
          staff={staff}
          onClose={() => setModal(null)}
          onUpdated={(updated, created) => {
            setStaff(updated);
            setModal(null);
            setFeedback(
              created
                ? `Agent status set to ${updated.status} for ${baStaffDisplayName(updated)} (${updated.staffId}).`
                : `Agent status already ${updated.status} for ${baStaffDisplayName(updated)} (${updated.staffId}).`
            );
            void load();
          }}
        />
      )}
      {modal === 'passcode' && (
        <BusinessAdminResetAgentPasscodeModal
          staff={staff}
          onClose={() => setModal(null)}
          onReset={(id, _profileVersion) => {
            setModal(null);
            setFeedback(
              `Passcode reset confirmed for ${id}. The Agent must sign in again. The new passcode is not shown here.`
            );
            void load();
          }}
          onUnconfirmed={(message) => {
            setFeedback(message);
            void load();
          }}
        />
      )}
      {modal === 'provision' && (
        <BusinessAdminProvisionAgentModal
          staff={staff}
          onClose={() => setModal(null)}
          onProvisioned={(updated, created) => {
            setStaff(updated);
            setModal(null);
            const retryNote = created
              ? ''
              : ' Account was already provisioned.';
            setFeedback(
              `Agent account provisioned. Agent ID ${updated.staffId}.${retryNote}`
            );
            void load();
          }}
        />
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Staff Directory
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          {canBusinessAdminEditAgentStaff(staff) && (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModal('edit');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] px-2.5 py-1.5 rounded-lg border border-gray-200 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
          )}
          {statusAction && (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModal('status');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] px-2.5 py-1.5 rounded-lg border border-gray-200 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              {statusAction === 'activate' ? 'Activate' : 'Deactivate'}
            </button>
          )}
          {canBusinessAdminResetAgentPasscode(staff) && (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModal('passcode');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] px-2.5 py-1.5 rounded-lg border border-gray-200 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Reset Passcode
            </button>
          )}
          {canBusinessAdminAssignAgentBooth(staff) && (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModal('assign');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7F93] px-3 py-1.5 rounded-lg cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              {staff.storeId && staff.boothId ? 'Change Booth' : 'Assign Booth'}
            </button>
          )}
          {canBusinessAdminProvisionAgentAuth(staff) && (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModal('provision');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] px-2.5 py-1.5 rounded-lg border border-gray-200 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Provision Agent Account
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsRefreshing(true);
              void load();
            }}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-start gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          <p className="font-medium flex-1">{feedback}</p>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
        <p>
          {LIVE_BA_STAFF_SCOPE_LABEL}. {LIVE_BA_STAFF_READ_ONLY_NOTE}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <div>
          <h1 className="text-lg font-bold text-gray-900">
            {baStaffDisplayName(staff)}
          </h1>
          <p className="font-mono text-xs text-[#0D93AA] mt-0.5">
            {staff.staffId}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Role">{baStaffRoleLabel(staff.role)}</Fact>
          <Fact label="Status">{staff.status}</Fact>
          <Fact label="Current assignment">
            {formatBaStaffAssignment(staff)}
          </Fact>
          <Fact label="Auth provisioned">
            {staff.authProvisioned ? 'Yes' : 'No — unprovisioned'}
          </Fact>
          <Fact label="Created">
            {staff.createdAt?.trim() || '—'}
          </Fact>
        </div>
      </div>
    </div>
  );
};
