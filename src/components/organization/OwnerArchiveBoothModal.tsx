import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Archive, Loader2, RefreshCw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  boothIsArchivedStatus,
  canOwnerArchiveBooth,
  describeBoothArchiveBlocker,
  isStaleBoothVersionError,
  isValidBoothVersion,
  mapBusinessBoothsError,
} from '../../auth/businessBooths';
import { useAuth } from '../../context/AuthContext';
import {
  archiveBusinessBooth,
  reloadBusinessBooth,
} from '../../services/businessBoothsService';
import type { BusinessBoothListItem } from '../../types/businessBooths';

interface OwnerArchiveBoothModalProps {
  storeId: string;
  boothId: string;
  onClose: () => void;
  onArchived: (booth: BusinessBoothListItem, created: boolean) => void;
}

/**
 * Live Owner Archive Booth — archiveBusinessBooth only.
 * Soft archive; record remains in directory history.
 */
export const OwnerArchiveBoothModal: React.FC<OwnerArchiveBoothModalProps> = ({
  storeId,
  boothId,
  onClose,
  onArchived,
}) => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessOwnerId || ''}|${currentUser?.businessId || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [target, setTarget] = useState<BusinessBoothListItem | null>(null);
  const [expectedVersion, setExpectedVersion] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [staleNotice, setStaleNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [blocker, setBlocker] = useState<{
    message: string;
    reviewPath: string;
    reviewLabel: string;
  } | null>(null);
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
        'Booth version is missing or invalid. Refresh and try again before archiving.'
      );
      return;
    }
    setTarget(next);
    setExpectedVersion(next.version);
    setVersionBlocked(false);
  };

  const reloadRecord = async (opts?: { stale?: boolean }) => {
    const requestId = ++loadRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoadingRecord(true);
    setFormError(null);
    setBlocker(null);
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
          'Saved booth reloaded after a stale-version abort. Review before retrying archive.'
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
    setReason('');
    setStaleNotice(null);
    setFormError(null);
    setBlocker(null);
    setVersionBlocked(false);
    void reloadRecord();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, boothId, sessionKey]);

  const canSubmit =
    !!target &&
    canOwnerArchiveBooth(target) &&
    expectedVersion !== null &&
    !versionBlocked &&
    !submitting &&
    !loadingRecord &&
    reason.trim() !== '';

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
    setBlocker(null);
    setStaleNotice(null);
    const keyAtStart = sessionKeyRef.current;
    const versionAtSubmit = expectedVersion;

    try {
      const result = await archiveBusinessBooth({
        storeId: target.storeId,
        boothId: target.boothId,
        expectedVersion: versionAtSubmit,
        reason,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      onArchived(result.booth, result.created);
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessBoothsError(err);
      if (isStaleBoothVersionError(mapped) || mapped.kind === 'aborted') {
        await reloadRecord({ stale: true });
        return;
      }
      const described = describeBoothArchiveBlocker(mapped);
      if (described) {
        setBlocker(described);
        return;
      }
      if (
        mapped.kind === 'service_unavailable' ||
        /network|unavailable|internal|deadline/i.test(mapped.message)
      ) {
        try {
          const saved = await reloadBusinessBooth({ storeId, boothId });
          if (keyAtStart !== sessionKeyRef.current) return;
          if (boothIsArchivedStatus(saved)) {
            onArchived(saved, false);
            return;
          }
          applyBooth(saved);
          setFormError(
            'Result unconfirmed after a network issue. Reloaded saved booth — it is not Archived yet. Review before retrying.'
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

  const notActive =
    target && !canOwnerArchiveBooth(target) && !loadingRecord;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="owner-archive-booth-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-100">
          <div>
            <h2
              id="owner-archive-booth-title"
              className="text-sm font-bold text-gray-900 inline-flex items-center gap-1.5"
            >
              <Archive className="w-4 h-4 text-slate-500" />
              Archive Booth
            </h2>
            <p className="text-xs text-gray-500 mt-0.5 font-mono">{boothId}</p>
            {target && (
              <p className="text-xs text-gray-700 mt-1 font-semibold">
                {target.boothName}
              </p>
            )}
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
            Archive keeps this Booth in history. It is not deleted. Archived
            Booths stay visible under the All filter and cannot receive new
            staff assignments or device placement.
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

          {blocker && (
            <div
              role="alert"
              className="flex flex-col gap-2 p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-950"
            >
              <div className="flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{blocker.message}</p>
              </div>
              <Link
                to={blocker.reviewPath}
                className="inline-flex self-start font-semibold underline text-[#0D93AA]"
                onClick={onClose}
              >
                {blocker.reviewLabel}
              </Link>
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

          {notActive && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
              Only an Active Booth can be archived. Current status:{' '}
              <strong>{target?.status}</strong>.
            </p>
          )}

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              Reason (required)
            </span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting || loadingRecord || versionBlocked || !!notActive}
              rows={3}
              placeholder="Why is this Booth being archived?"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm resize-y"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-700 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Archive
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
