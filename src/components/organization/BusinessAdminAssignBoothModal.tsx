import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import {
  canBusinessAdminAssignAgentBooth,
  formatBaStaffAssignment,
  mapBusinessAdminStaffError,
} from '../../auth/businessAdminStaff';
import { useAuth } from '../../context/AuthContext';
import { listBusinessAdminBoothsPage } from '../../services/businessAdminBoothsService';
import { assignBusinessAdminStaffToBooth } from '../../services/businessAdminStaffAssignService';
import { getBusinessAdminStaff } from '../../services/businessAdminStaffService';
import { listBusinessAdminStoresPage } from '../../services/businessAdminStoresService';
import type { BusinessAdminBoothView } from '../../types/businessAdminBooths';
import { BA_BOOTH_STATUS_ACTIVE } from '../../types/businessAdminBooths';
import type { BusinessAdminStaffView } from '../../types/businessAdminStaff';
import { BA_STORE_STATUS_ACTIVE } from '../../types/businessAdminStores';
import type { BusinessAdminStoreView } from '../../types/businessAdminStores';

interface BusinessAdminAssignBoothModalProps {
  staff: BusinessAdminStaffView;
  onClose: () => void;
  onAssigned: (staff: BusinessAdminStaffView) => void;
}

async function listAllActiveBaStores(): Promise<BusinessAdminStoreView[]> {
  const stores: BusinessAdminStoreView[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessAdminStoresPage({
      status: BA_STORE_STATUS_ACTIVE,
      pageSize: 50,
      pageToken,
    });
    stores.push(...page.stores.filter((s) => s.status === BA_STORE_STATUS_ACTIVE));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return stores;
}

async function listAllActiveBaBoothsForStore(
  storeId: string
): Promise<BusinessAdminBoothView[]> {
  const booths: BusinessAdminBoothView[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessAdminBoothsPage({
      storeId,
      status: BA_BOOTH_STATUS_ACTIVE,
      pageSize: 50,
      pageToken,
    });
    booths.push(
      ...page.booths.filter((b) => b.status === BA_BOOTH_STATUS_ACTIVE)
    );
    pageToken = page.nextPageToken;
  } while (pageToken);
  return booths;
}

/**
 * Live BA Assign / Change Booth for Active Agents.
 * Uses BA stores/booths/staff reads + assignBusinessAdminStaffToBooth only.
 */
export const BusinessAdminAssignBoothModal: React.FC<
  BusinessAdminAssignBoothModalProps
> = ({ staff, onClose, onAssigned }) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessAdminId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [target, setTarget] = useState(staff);
  const [stores, setStores] = useState<BusinessAdminStoreView[]>([]);
  const [booths, setBooths] = useState<BusinessAdminBoothView[]>([]);
  const [storeId, setStoreId] = useState(staff.storeId || '');
  const [boothId, setBoothId] = useState(staff.boothId || '');
  const [reason, setReason] = useState('');
  const [expectedVersion, setExpectedVersion] = useState<number | null>(
    staff.assignmentVersion
  );
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [boothsLoading, setBoothsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const submitLockRef = useRef(false);
  const catalogRequestIdRef = useRef(0);
  const boothsRequestIdRef = useRef(0);

  const isChange = Boolean(target.storeId && target.boothId);
  const canSubmit =
    canBusinessAdminAssignAgentBooth(target) &&
    Boolean(storeId) &&
    Boolean(boothId) &&
    !submitting &&
    !catalogLoading;

  const loadCatalog = useCallback(async () => {
    const requestId = ++catalogRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setCatalogLoading(true);
    setFormError(null);
    try {
      const activeStores = await listAllActiveBaStores();
      if (
        requestId !== catalogRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setStores(activeStores);
      setStoreId((prev) => {
        if (prev && activeStores.some((s) => s.storeId === prev)) return prev;
        return activeStores[0]?.storeId || '';
      });
    } catch (err) {
      if (
        requestId !== catalogRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setStores([]);
      setFormError(mapBusinessAdminStaffError(err).message);
    } finally {
      if (requestId === catalogRequestIdRef.current) {
        setCatalogLoading(false);
      }
    }
  }, []);

  const loadBooths = useCallback(async (nextStoreId: string) => {
    if (!nextStoreId) {
      setBooths([]);
      setBoothId('');
      return;
    }
    const requestId = ++boothsRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setBoothsLoading(true);
    try {
      const activeBooths = await listAllActiveBaBoothsForStore(nextStoreId);
      if (
        requestId !== boothsRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setBooths(activeBooths);
      setBoothId((prev) => {
        if (prev && activeBooths.some((b) => b.boothId === prev)) return prev;
        return activeBooths[0]?.boothId || '';
      });
    } catch (err) {
      if (
        requestId !== boothsRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setBooths([]);
      setBoothId('');
      setFormError(mapBusinessAdminStaffError(err).message);
    } finally {
      if (requestId === boothsRequestIdRef.current) {
        setBoothsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!canBusinessAdminAssignAgentBooth(staff)) {
      setFormError(
        'Only Active Agents can be assigned or moved to a booth.'
      );
      return;
    }
    void loadCatalog();
  }, [staff, loadCatalog, sessionKey]);

  useEffect(() => {
    if (!storeId) {
      setBooths([]);
      setBoothId('');
      return;
    }
    void loadBooths(storeId);
  }, [storeId, loadBooths]);

  const reloadCurrentPlacement = async (): Promise<BusinessAdminStaffView | null> => {
    try {
      const res = await getBusinessAdminStaff(target.staffId);
      if (sessionKeyRef.current !== sessionKey) return null;
      setTarget(res.staff);
      setExpectedVersion(res.staff.assignmentVersion);
      setStoreId(res.staff.storeId || '');
      setBoothId(res.staff.boothId || '');
      return res.staff;
    } catch {
      return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || submitLockRef.current) return;
    if (!canBusinessAdminAssignAgentBooth(target)) {
      setFormError('Only Active Agents can be assigned or moved to a booth.');
      return;
    }
    if (!storeId || !boothId) {
      setFormError('Select an Active Store and Active Booth.');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    const keyAtStart = sessionKeyRef.current;
    const intendedStoreId = storeId;
    const intendedBoothId = boothId;

    try {
      const result = await assignBusinessAdminStaffToBooth({
        staffId: target.staffId,
        storeId: intendedStoreId,
        boothId: intendedBoothId,
        reason: reason.trim() || undefined,
        expectedAssignmentVersion: expectedVersion,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      setTarget(result.staff);
      setExpectedVersion(result.staff.assignmentVersion);
      onAssigned(result.staff);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessAdminStaffError(err);

      if (mapped.kind === 'aborted') {
        const current = await reloadCurrentPlacement();
        const placement = current
          ? formatBaStaffAssignment(current)
          : 'unknown';
        setFormError(
          `${mapped.message} Current placement: ${placement}. Review before submitting again.`
        );
        return;
      }

      if (
        mapped.kind === 'service_unavailable' ||
        mapped.kind === 'unknown'
      ) {
        // Ambiguous network: reread before claiming success; never blind-retry.
        const current = await reloadCurrentPlacement();
        if (
          current &&
          current.storeId === intendedStoreId &&
          current.boothId === intendedBoothId
        ) {
          onAssigned(current);
          return;
        }
        const placement = current
          ? formatBaStaffAssignment(current)
          : 'could not be confirmed';
        setFormError(
          `Assignment outcome is unclear. Current placement: ${placement}. Review before submitting again — do not retry blindly.`
        );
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
        className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4"
        role="dialog"
        aria-label={isChange ? 'Change Booth' : 'Assign Booth'}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-slate-900 text-base">
              {isChange ? 'Change Booth' : 'Assign Booth'}
            </h3>
            <p className="text-xs text-slate-500">
              {target.firstName} {target.lastName} ({target.staffId})
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Current: {formatBaStaffAssignment(target)}
              {expectedVersion !== null
                ? ` · version ${expectedVersion}`
                : ''}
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

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-xs">
          {formError && (
            <div className="flex items-start gap-2 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="font-medium">{formError}</p>
            </div>
          )}

          {catalogLoading && (
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading Active Stores and Booths…
            </p>
          )}

          <div>
            <label
              htmlFor="ba-assign-store"
              className="block text-slate-700 font-semibold mb-1"
            >
              Target Branch Store *
            </label>
            <select
              id="ba-assign-store"
              required
              disabled={submitting || catalogLoading}
              value={storeId}
              onChange={(e) => {
                setStoreId(e.target.value);
                setBoothId('');
              }}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100"
            >
              <option value="">-- Select Store --</option>
              {stores.map((s) => (
                <option key={s.storeId} value={s.storeId}>
                  {s.storeName}
                  {s.storeNumber ? ` (${s.storeNumber})` : ''}
                  {typeof s.assignedStaffCount === 'number'
                    ? ` · ${s.assignedStaffCount} staff`
                    : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ba-assign-booth"
              className="block text-slate-700 font-semibold mb-1"
            >
              Target Service Booth *
            </label>
            <select
              id="ba-assign-booth"
              required
              disabled={!storeId || submitting || catalogLoading || boothsLoading}
              value={boothId}
              onChange={(e) => setBoothId(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">-- Select Booth --</option>
              {booths.map((b) => (
                <option key={b.boothId} value={b.boothId}>
                  {b.boothName}
                  {b.boothNumber ? ` (${b.boothNumber})` : ''}
                </option>
              ))}
            </select>
            {boothsLoading && (
              <p className="text-[11px] text-slate-400 mt-1">Loading booths…</p>
            )}
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Assignment Reason
            </label>
            <input
              type="text"
              disabled={submitting}
              placeholder="e.g. Branch relief assignment"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D93AA] text-xs disabled:bg-slate-100"
            />
          </div>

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
              disabled={!canSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-white bg-[#0D93AA] hover:bg-[#0B7F93] rounded-lg font-semibold shadow-2xs cursor-pointer disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isChange ? 'Save Placement' : 'Assign Booth'}
            </button>
          </div>
        </form>

        <p className="text-[11px] text-slate-400">
          Only Active Stores and their Active Booths are listed. Unassign is not
          available for Business Admin.
        </p>
      </div>
    </div>
  );
};
