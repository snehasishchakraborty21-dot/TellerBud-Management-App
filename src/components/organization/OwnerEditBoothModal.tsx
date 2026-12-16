import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, X } from 'lucide-react';
import {
  boothMatchesIntendedUpdate,
  buildOwnerBoothUpdateChanges,
  isStaleBoothVersionError,
  isValidBoothVersion,
  mapBusinessBoothsError,
  ownerBoothUpdateChangesAreEmpty,
} from '../../auth/businessBooths';
import { useAuth } from '../../context/AuthContext';
import {
  reloadBusinessBooth,
  updateBusinessBooth,
} from '../../services/businessBoothsService';
import type {
  BusinessBoothListItem,
  UpdateBusinessBoothChanges,
} from '../../types/businessBooths';

interface OwnerEditBoothModalProps {
  storeId: string;
  boothId: string;
  onClose: () => void;
  onUpdated: (booth: BusinessBoothListItem, created: boolean) => void;
}

/**
 * Live Owner Edit Booth — updateBusinessBooth only.
 * Fields: boothName only.
 * expectedVersion comes from the freshly loaded record only — never invent 0.
 */
export const OwnerEditBoothModal: React.FC<OwnerEditBoothModalProps> = ({
  storeId,
  boothId,
  onClose,
  onUpdated,
}) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessOwnerId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [target, setTarget] = useState<BusinessBoothListItem | null>(null);
  const [boothName, setBoothName] = useState('');
  const [expectedVersion, setExpectedVersion] = useState<number | null>(null);
  const [staleNotice, setStaleNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [noopNotice, setNoopNotice] = useState<string | null>(null);
  const [versionBlocked, setVersionBlocked] = useState(false);
  const [loadingRecord, setLoadingRecord] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const loadRequestIdRef = useRef(0);

  const applyBooth = (next: BusinessBoothListItem) => {
    if (!isValidBoothVersion(next.version)) {
      setTarget(null);
      setExpectedVersion(null);
      setVersionBlocked(true);
      setFormError(
        'Booth version is missing or invalid. Refresh and try again before editing.'
      );
      return;
    }
    setTarget(next);
    setBoothName(next.boothName);
    setExpectedVersion(next.version);
    setVersionBlocked(false);
  };

  const reloadRecord = async (opts?: { stale?: boolean }) => {
    const requestId = ++loadRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoadingRecord(true);
    setFormError(null);
    setVersionBlocked(false);
    try {
      const res = await reloadBusinessBooth({ storeId, boothId });
      if (
        requestId !== loadRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      applyBooth(res);
      if (opts?.stale) {
        setStaleNotice(
          'Saved booth reloaded after a stale-version abort. Review the name below before retrying.'
        );
      }
    } catch (err) {
      if (
        requestId !== loadRequestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setTarget(null);
      setExpectedVersion(null);
      const mapped = mapBusinessBoothsError(err);
      setFormError(mapped.message);
      if (/version/i.test(mapped.message)) {
        setVersionBlocked(true);
      }
    } finally {
      if (
        requestId === loadRequestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoadingRecord(false);
      }
    }
  };

  useEffect(() => {
    setTarget(null);
    setExpectedVersion(null);
    setStaleNotice(null);
    setFormError(null);
    setNoopNotice(null);
    setVersionBlocked(false);
    void reloadRecord();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when booth/session changes
  }, [storeId, boothId, sessionKey]);

  const canSubmit =
    !!target &&
    expectedVersion !== null &&
    !versionBlocked &&
    !submitting &&
    !loadingRecord &&
    boothName.trim() !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      submitLockRef.current ||
      !canSubmit ||
      !target ||
      expectedVersion === null
    ) {
      return;
    }
    submitLockRef.current = true;
    setSubmitting(true);
    setFormError(null);
    setStaleNotice(null);
    setNoopNotice(null);
    const keyAtStart = sessionKeyRef.current;
    const versionAtSubmit = expectedVersion;

    const changes = buildOwnerBoothUpdateChanges({
      loaded: target,
      boothName,
    });

    if (ownerBoothUpdateChangesAreEmpty(changes)) {
      setNoopNotice('No changes to save.');
      submitLockRef.current = false;
      setSubmitting(false);
      return;
    }

    const intended: UpdateBusinessBoothChanges = { ...changes };

    try {
      const result = await updateBusinessBooth({
        storeId: target.storeId,
        boothId: target.boothId,
        expectedVersion: versionAtSubmit,
        changes,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      onUpdated(result.booth, result.created);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessBoothsError(err);
      if (isStaleBoothVersionError(mapped) || mapped.kind === 'aborted') {
        await reloadRecord({ stale: true });
        return;
      }
      if (
        mapped.kind === 'service_unavailable' ||
        /network|unavailable|internal|deadline/i.test(mapped.message)
      ) {
        try {
          const saved = await reloadBusinessBooth({ storeId, boothId });
          if (keyAtStart !== sessionKeyRef.current) return;
          const fieldsMatch = boothMatchesIntendedUpdate({ saved, intended });
          const versionAdvanced = saved.version > versionAtSubmit;
          if (fieldsMatch && versionAdvanced) {
            onUpdated(saved, true);
            return;
          }
          applyBooth(saved);
          setFormError(
            'Result unconfirmed after a network issue. Reloaded saved booth — review before retrying.'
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="owner-edit-booth-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div>
            <h2
              id="owner-edit-booth-title"
              className="text-sm font-bold text-gray-900"
            >
              Edit Booth
            </h2>
            <p className="text-xs text-gray-500 mt-0.5 font-mono">{boothId}</p>
            {expectedVersion !== null && (
              <p className="text-[11px] text-gray-400 mt-0.5">
                version {expectedVersion}
              </p>
            )}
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
            Update booth name only. Status, parent store, and assignments are
            unchanged here.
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

          {noopNotice && (
            <div
              role="status"
              className="flex gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-700"
            >
              <p>{noopNotice}</p>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex flex-col gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800"
            >
              <div className="flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{formError}</p>
              </div>
              {(versionBlocked || /version|Refresh/i.test(formError)) && (
                <button
                  type="button"
                  onClick={() => void reloadRecord()}
                  disabled={loadingRecord || submitting}
                  className="inline-flex items-center gap-1.5 self-start px-2.5 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingRecord ? 'animate-spin' : ''}`}
                  />
                  Refresh
                </button>
              )}
            </div>
          )}

          {loadingRecord && (
            <p className="text-xs text-gray-500 inline-flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading current booth…
            </p>
          )}

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Booth name
            </span>
            <input
              type="text"
              value={boothName}
              onChange={(e) => setBoothName(e.target.value)}
              disabled={submitting || loadingRecord || versionBlocked}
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
