import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import {
  baDeviceAssignmentMatchesTarget,
  canBusinessAdminAssignDevice,
  canBusinessAdminReassignOrUnmapDevice,
  formatBaDeviceAssignment,
  formatBaDevicePlacement,
  formatBaDevicePublicActorLabel,
  isBaStaleDeviceAssignmentError,
  isEligibleBaDeviceAssignAgent,
  mapBusinessAdminDevicesError,
} from '../../auth/businessAdminDevices';
import {
  baStaffDisplayName,
  formatBaStaffAssignment,
} from '../../auth/businessAdminStaff';
import { useAuth } from '../../context/AuthContext';
import {
  assignBusinessAdminDeviceToAgent,
  listEligibleBusinessAdminAgentsForDeviceAssign,
  reassignBusinessAdminDeviceToAgent,
  unmapBusinessAdminDevice,
} from '../../services/businessAdminDevicesMutateService';
import { getBusinessAdminDevice } from '../../services/businessAdminDevicesService';
import type { BusinessAdminDeviceView } from '../../types/businessAdminDevices';
import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';

export type BusinessAdminDeviceMutationMode =
  | 'assign'
  | 'reassign'
  | 'unmap';

interface BusinessAdminDeviceMutationModalProps {
  mode: BusinessAdminDeviceMutationMode;
  device: BusinessAdminDeviceView;
  onClose: () => void;
  onSuccess: (device: BusinessAdminDeviceView, created: boolean) => void;
}

/**
 * Live BA device Assign / Reassign / Unmap.
 * Uses only BA device mutators + BA staff/device reads.
 */
export const BusinessAdminDeviceMutationModal: React.FC<
  BusinessAdminDeviceMutationModalProps
> = ({ mode, device: initialDevice, onClose, onSuccess }) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessAdminId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [device, setDevice] = useState(initialDevice);
  const [agents, setAgents] = useState<BusinessAdminStaffView[]>([]);
  const [staffId, setStaffId] = useState('');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(
    mode === 'assign' || mode === 'reassign'
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [staleNotice, setStaleNotice] = useState<string | null>(null);
  const submitLockRef = useRef(false);
  const catalogRequestIdRef = useRef(0);

  const expectedAssignmentId =
    device.activeDeviceAssignmentId?.trim() || '';

  const selectedAgent = agents.find((a) => a.staffId === staffId) || null;

  const title =
    mode === 'assign'
      ? 'Assign Device'
      : mode === 'reassign'
        ? 'Reassign Device'
        : 'Unmap Device';

  const actorHint = formatBaDevicePublicActorLabel({
    publicActorId: currentUser?.businessAdminId || null,
    displayName: null,
    legacyByOwnerIdField: null,
  });

  const loadAgents = useCallback(async () => {
    if (mode === 'unmap') return;
    const requestId = ++catalogRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setCatalogLoading(true);
    setFormError(null);
    try {
      const eligible = await listEligibleBusinessAdminAgentsForDeviceAssign();
      if (
        requestId !== catalogRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      const filtered =
        mode === 'reassign'
          ? eligible.filter((a) => a.staffId !== device.assignedStaffId)
          : eligible;
      // Prefer other Agents; if empty for reassign fall back to full eligible.
      const list =
        mode === 'reassign' && filtered.length === 0 ? eligible : filtered;
      setAgents(list);
      setStaffId((prev) =>
        prev && list.some((a) => a.staffId === prev)
          ? prev
          : list[0]?.staffId || ''
      );
    } catch (err) {
      if (
        requestId !== catalogRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setAgents([]);
      setFormError(mapBusinessAdminDevicesError(err).message);
    } finally {
      if (
        requestId === catalogRequestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setCatalogLoading(false);
      }
    }
  }, [mode, device.assignedStaffId]);

  const reloadDevice = async (opts?: { stale?: boolean }) => {
    const keyAtStart = sessionKeyRef.current;
    try {
      const res = await getBusinessAdminDevice(device.deviceId);
      if (keyAtStart !== sessionKeyRef.current) return null;
      setDevice(res.device);
      if (opts?.stale) {
        setStaleNotice(
          'Device assignment reloaded after a stale or conflicting change. Review current vs proposed placement before retrying.'
        );
        setConfirmed(false);
      }
      return res.device;
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return null;
      setFormError(mapBusinessAdminDevicesError(err).message);
      return null;
    }
  };

  useEffect(() => {
    setDevice(initialDevice);
    setReason('');
    setConfirmed(false);
    setFormError(null);
    setStaleNotice(null);
    void loadAgents();
  }, [initialDevice.deviceId, mode, sessionKey, loadAgents]);

  const modeAllowed =
    mode === 'assign'
      ? canBusinessAdminAssignDevice(device)
      : canBusinessAdminReassignOrUnmapDevice(device);

  const canSubmit =
    modeAllowed &&
    confirmed &&
    !submitting &&
    !catalogLoading &&
    (mode === 'unmap' ||
      (Boolean(staffId) &&
        selectedAgent !== null &&
        isEligibleBaDeviceAssignAgent(selectedAgent))) &&
    (mode === 'assign' || Boolean(expectedAssignmentId));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || !canSubmit) return;
    if (mode !== 'assign' && !expectedAssignmentId) {
      setFormError(
        'Missing expected assignment ID. Close and reopen after refreshing the device.'
      );
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    setStaleNotice(null);
    const keyAtStart = sessionKeyRef.current;
    const targetStaffId = mode === 'unmap' ? null : staffId;

    try {
      let created = true;
      let nextDevice: BusinessAdminDeviceView;

      if (mode === 'assign') {
        const result = await assignBusinessAdminDeviceToAgent({
          deviceId: device.deviceId,
          staffId,
          reason: reason.trim() || null,
        });
        if (keyAtStart !== sessionKeyRef.current) return;
        created = result.created;
        nextDevice = result.device;
      } else if (mode === 'reassign') {
        const result = await reassignBusinessAdminDeviceToAgent({
          deviceId: device.deviceId,
          expectedAssignmentId,
          staffId,
          reason: reason.trim() || null,
        });
        if (keyAtStart !== sessionKeyRef.current) return;
        created = result.created;
        nextDevice = result.device;
      } else {
        const result = await unmapBusinessAdminDevice({
          deviceId: device.deviceId,
          expectedAssignmentId,
          reason: reason.trim() || null,
        });
        if (keyAtStart !== sessionKeyRef.current) return;
        created = result.created;
        nextDevice = result.device;
      }

      onSuccess(nextDevice, created);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessAdminDevicesError(err);

      if (isBaStaleDeviceAssignmentError(mapped) || mapped.kind === 'already_exists') {
        await reloadDevice({ stale: true });
        setFormError(mapped.message);
        return;
      }

      if (
        mapped.kind === 'service_unavailable' ||
        /network|unavailable|internal|deadline/i.test(mapped.message)
      ) {
        try {
          const refreshed = await getBusinessAdminDevice(device.deviceId);
          if (keyAtStart !== sessionKeyRef.current) return;
          setDevice(refreshed.device);
          const matched = baDeviceAssignmentMatchesTarget(refreshed.device, {
            staffId: targetStaffId,
            assigned: mode !== 'unmap',
          });
          if (matched) {
            onSuccess(refreshed.device, false);
            return;
          }
          setFormError(
            'Result unconfirmed after a network issue. Reloaded device detail — review before retrying. Success is never inferred from list disappearance.'
          );
          setConfirmed(false);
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

  if (!modeAllowed && !staleNotice) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
        <div
          role="dialog"
          aria-modal="true"
          className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-gray-900">{title}</h2>
          <p className="text-xs text-gray-600">
            This device is not eligible for {mode} in its current saved status
            or assignment. Refresh the device detail and try again.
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
        aria-labelledby="ba-device-mutation-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div>
            <h2
              id="ba-device-mutation-title"
              className="text-sm font-bold text-gray-900"
            >
              {title}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5 font-mono">
              {device.deviceId} · {device.status}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              Acting as {actorHint}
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
          <div className="text-xs text-gray-700 space-y-1.5 rounded-xl border border-gray-100 bg-gray-50 p-3">
            <p>
              <span className="font-semibold text-gray-500">Current: </span>
              {formatBaDeviceAssignment(device)}
              {device.assignedStaffId ? (
                <span className="font-mono text-[11px] text-gray-500">
                  {' '}
                  ({device.assignedStaffId})
                </span>
              ) : null}
            </p>
            <p>
              <span className="font-semibold text-gray-500">
                Current placement:{' '}
              </span>
              {formatBaDevicePlacement(device)}
            </p>
            {mode !== 'unmap' && selectedAgent && (
              <p>
                <span className="font-semibold text-gray-500">Proposed: </span>
                {baStaffDisplayName(selectedAgent)}{' '}
                <span className="font-mono text-[11px] text-gray-500">
                  ({selectedAgent.staffId})
                </span>
                {' · '}
                {formatBaStaffAssignment(selectedAgent)}
              </p>
            )}
            {mode === 'unmap' && (
              <p>
                <span className="font-semibold text-gray-500">Proposed: </span>
                Return device to Unmapped business inventory (no Agent).
              </p>
            )}
            {mode !== 'assign' && (
              <p className="font-mono text-[11px] text-gray-500">
                expectedAssignmentId: {expectedAssignmentId || '—'}
              </p>
            )}
          </div>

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

          {(mode === 'assign' || mode === 'reassign') && (
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                Eligible Active Agent
              </span>
              {catalogLoading ? (
                <p className="text-xs text-gray-500 inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Loading eligible Agents…
                </p>
              ) : agents.length === 0 ? (
                <p className="text-xs text-amber-800">
                  No eligible Active Agents with verified Store/Booth placement
                  were found. Complete Booth assignment first.
                </p>
              ) : (
                <select
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  disabled={submitting}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                >
                  {agents.map((agent) => (
                    <option key={agent.staffId} value={agent.staffId}>
                      {baStaffDisplayName(agent)} ({agent.staffId}) ·{' '}
                      {formatBaStaffAssignment(agent)}
                    </option>
                  ))}
                </select>
              )}
            </label>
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
              I confirm this {mode} after reviewing current and proposed
              Agent/placement.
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
              {mode === 'assign'
                ? 'Assign'
                : mode === 'reassign'
                  ? 'Reassign'
                  : 'Unmap'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
