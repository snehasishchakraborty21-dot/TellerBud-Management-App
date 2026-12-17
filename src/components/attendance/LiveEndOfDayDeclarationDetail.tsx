import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  LIVE_EOD_DECLARATION_REVIEW_NOTICE,
  createEndOfDayReviewRequest,
  endOfDayDeclarationStatusLabel,
  endOfDayFlagReasonLabel,
  formatEndOfDayDeclaredCount,
  isUncertainEndOfDayReviewError,
  mapEndOfDayDeclarationError,
  notifyEndOfDayDeclarationsChanged,
} from '../../auth/endOfDayDeclaration';
import {
  formatOwnerWorkShiftClockTime,
  formatOwnerWorkShiftStoreBoothSnapshot,
} from '../../auth/businessOwnerAgentWorkShift';
import type {
  EndOfDayDeclarationDetail,
  EndOfDayDeclarationError,
  EndOfDayFlagReasonCode,
  EndOfDayReviewRequest,
  GetEndOfDayDeclarationResponse,
  ReviewEndOfDayDeclarationResponse,
} from '../../types/endOfDayDeclaration';
import {
  END_OF_DAY_FLAG_REASON_CODES,
  END_OF_DAY_NOTE_MAX_LENGTH,
  END_OF_DAY_REVIEW_ACKNOWLEDGE,
  END_OF_DAY_REVIEW_FLAG,
} from '../../types/endOfDayDeclaration';
import { AGENT_WORK_SHIFT_ID_PATTERN } from '../../types/businessOwnerAgentWorkShift';

export const LiveEndOfDayDeclarationDetail: React.FC<{
  shiftId: string;
  load: (shiftId: string) => Promise<GetEndOfDayDeclarationResponse>;
  review: (
    request: EndOfDayReviewRequest
  ) => Promise<ReviewEndOfDayDeclarationResponse>;
}> = ({ shiftId, load, review }) => {
  const navigate = useNavigate();
  const [declaration, setDeclaration] = useState<EndOfDayDeclarationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [retrySeq, setRetrySeq] = useState(0);
  const [pendingAction, setPendingAction] = useState<
    EndOfDayReviewRequest['action'] | null
  >(null);
  const [flagReason, setFlagReason] = useState('');
  const [flagNote, setFlagNote] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const frozenRef = useRef<EndOfDayReviewRequest | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    let active = true;
    setDeclaration(null);
    setError('');
    setNotFound(false);
    setLoading(true);
    setPendingAction(null);
    setUncertain(false);
    setReviewError('');
    frozenRef.current = null;
    if (!AGENT_WORK_SHIFT_ID_PATTERN.test(shiftId)) {
      setNotFound(true);
      setLoading(false);
      return () => {
        active = false;
      };
    }
    void load(shiftId)
      .then((response) => {
        if (!active) return;
        if (response.declaration.shiftId !== shiftId) {
          setDeclaration(null);
          setNotFound(true);
          return;
        }
        setDeclaration(response.declaration);
      })
      .catch((cause) => {
        if (!active) return;
        setDeclaration(null);
        const mapped = mapEndOfDayDeclarationError(cause);
        if (mapped.kind === 'not_found' || mapped.kind === 'invalid_argument') {
          setNotFound(true);
          return;
        }
        setError(mapped.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, shiftId, retrySeq]);

  const flagNoteTrimmed = flagNote.trim();
  const flagReady =
    (END_OF_DAY_FLAG_REASON_CODES as readonly string[]).includes(flagReason) &&
    flagNoteTrimmed.length >= 1 &&
    flagNoteTrimmed.length <= END_OF_DAY_NOTE_MAX_LENGTH;

  const refreshDeclaration = async (id: string) => {
    const fresh = await load(id);
    if (fresh.declaration.shiftId !== id) {
      setDeclaration(null);
      setNotFound(true);
      return;
    }
    setDeclaration(fresh.declaration);
    notifyEndOfDayDeclarationsChanged();
  };

  const submitReview = async () => {
    if (submittingRef.current || !declaration) return;
    if (declaration.status !== 'submitted' && !frozenRef.current) return;
    if (
      !frozenRef.current &&
      pendingAction === END_OF_DAY_REVIEW_FLAG &&
      !flagReady
    ) {
      return;
    }
    let request = frozenRef.current;
    if (!request) {
      if (!pendingAction) return;
      try {
        request = createEndOfDayReviewRequest({
          shiftId: declaration.shiftId,
          action: pendingAction,
          expectedRevision: declaration.revision,
          reasonCode:
            pendingAction === END_OF_DAY_REVIEW_FLAG ? flagReason : undefined,
          note: pendingAction === END_OF_DAY_REVIEW_FLAG ? flagNote : undefined,
        });
      } catch (cause) {
        setReviewError(mapEndOfDayDeclarationError(cause).message);
        return;
      }
      frozenRef.current = request;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setReviewError('');
    try {
      await review(request);
      frozenRef.current = null;
      setUncertain(false);
      setPendingAction(null);
      await refreshDeclaration(declaration.shiftId);
    } catch (cause) {
      const mapped: EndOfDayDeclarationError = mapEndOfDayDeclarationError(cause);
      if (isUncertainEndOfDayReviewError(mapped)) {
        setUncertain(true);
        setReviewError(`${mapped.message} Retry sends the same request.`);
      } else {
        frozenRef.current = null;
        setUncertain(false);
        setReviewError(mapped.message);
        if (
          mapped.kind === 'failed_precondition' ||
          mapped.kind === 'already_exists'
        ) {
          try {
            await refreshDeclaration(declaration.shiftId);
            setPendingAction(null);
          } catch {
            setError(mapped.message);
          }
        }
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const openAcknowledge = () => {
    if (submitting || uncertain || declaration?.status !== 'submitted') return;
    frozenRef.current = null;
    setFlagReason('');
    setFlagNote('');
    setReviewError('');
    setPendingAction(END_OF_DAY_REVIEW_ACKNOWLEDGE);
  };

  const openFlag = () => {
    if (submitting || uncertain || declaration?.status !== 'submitted') return;
    frozenRef.current = null;
    setReviewError('');
    setPendingAction(END_OF_DAY_REVIEW_FLAG);
  };

  const cancelReview = () => {
    if (submitting) return;
    frozenRef.current = null;
    setUncertain(false);
    setPendingAction(null);
    setReviewError('');
  };

  const agentLabel =
    declaration?.agentDisplayName?.trim() || declaration?.publicAgentId || '';
  const confirmDisabled =
    submitting ||
    (pendingAction === END_OF_DAY_REVIEW_FLAG && !uncertain && !flagReady);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-4">
      <button
        type="button"
        onClick={() => navigate('/business-owner/attendance-end-of-day?tab=eod')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to End-of-Day
      </button>
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4 max-w-3xl">
        <div>
          <h1 className="text-base font-bold text-[#102025]">Cash declaration</h1>
          <p className="text-xs text-gray-600 mt-1">{LIVE_EOD_DECLARATION_REVIEW_NOTICE}</p>
        </div>
        {loading && (
          <p role="status" className="text-xs text-gray-500">
            Loading cash declaration...
          </p>
        )}
        {error && (
          <div role="alert" className="text-sm text-red-700">
            {error}
            <button
              type="button"
              onClick={() => setRetrySeq((value) => value + 1)}
              className="ml-2 underline"
            >
              Retry
            </button>
          </div>
        )}
        {notFound && !loading && (
          <h2 className="text-sm font-bold text-gray-900">Cash declaration was not found.</h2>
        )}
        {declaration && (
          <>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Agent</dt>
                <dd className="font-semibold text-gray-900">{agentLabel}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Agent ID</dt>
                <dd className="font-mono text-gray-700">{declaration.publicAgentId}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Shift</dt>
                <dd className="font-mono text-gray-700">{declaration.shiftId}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Declaration</dt>
                <dd className="font-mono text-gray-700">{declaration.declarationId}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Declared count</dt>
                <dd className="font-mono">
                  {formatEndOfDayDeclaredCount(declaration.declaredCash)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Revision</dt>
                <dd className="font-mono">{declaration.revision}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Submitted</dt>
                <dd className="font-mono">
                  {formatOwnerWorkShiftClockTime(declaration.submittedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Review status</dt>
                <dd>{endOfDayDeclarationStatusLabel(declaration.status)}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Location</dt>
                <dd>{formatOwnerWorkShiftStoreBoothSnapshot(declaration)}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase text-gray-400">Business date</dt>
                <dd className="font-mono">
                  {declaration.businessDate} · {declaration.timeZone}
                </dd>
              </div>
              {declaration.reviewNote && (
                <div className="sm:col-span-2">
                  <dt className="text-[11px] font-bold uppercase text-gray-400">Review note</dt>
                  <dd>{declaration.reviewNote}</dd>
                </div>
              )}
              {declaration.flagReasonCode && (
                <div>
                  <dt className="text-[11px] font-bold uppercase text-gray-400">Flag reason</dt>
                  <dd>{endOfDayFlagReasonLabel(declaration.flagReasonCode)}</dd>
                </div>
              )}
            </dl>
            {reviewError && !pendingAction && !uncertain && (
              <p role="alert" className="text-xs text-red-700">
                {reviewError}
              </p>
            )}
            {declaration.status === 'submitted' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={openAcknowledge}
                  disabled={submitting || uncertain || pendingAction !== null}
                  className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white disabled:opacity-40"
                >
                  Acknowledge count
                </button>
                <button
                  type="button"
                  onClick={openFlag}
                  disabled={submitting || uncertain || pendingAction !== null}
                  className="h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white disabled:opacity-40"
                >
                  Flag count
                </button>
              </div>
            )}
            <section aria-label="Amendment history" className="space-y-2">
              <h2 className="text-sm font-bold text-[#102025]">Amendment history</h2>
              {declaration.history.length === 0 ? (
                <p className="text-xs text-gray-500">No earlier declaration.</p>
              ) : (
                declaration.history.map((item) => (
                  <article
                    key={item.declarationId}
                    aria-label={`Reviewed version ${item.declarationId}`}
                    className="rounded-lg border border-gray-200 p-3 text-xs space-y-1"
                  >
                    <p className="font-semibold text-gray-800">
                      Reviewed version {item.declarationId}
                    </p>
                    <p>This reviewed version is unchanged.</p>
                    <p className="font-mono">
                      {formatEndOfDayDeclaredCount(item.declaredCash)} · revision {item.revision} ·{' '}
                      {endOfDayDeclarationStatusLabel(item.status)}
                    </p>
                    <p className="font-mono">
                      Submitted {formatOwnerWorkShiftClockTime(item.submittedAt)}
                    </p>
                    {item.amendmentReason && <p>Amendment: {item.amendmentReason}</p>}
                    {item.reviewNote && <p>Note: {item.reviewNote}</p>}
                  </article>
                ))
              )}
            </section>
          </>
        )}
      </div>
      {(pendingAction || uncertain) && declaration && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm declaration review"
          className="fixed inset-0 z-40 bg-black/30 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl border border-gray-200 p-5 max-w-md w-full space-y-3">
            <h2 className="text-sm font-bold text-[#102025]">
              {pendingAction === END_OF_DAY_REVIEW_FLAG ? 'Flag count' : 'Acknowledge count'}
            </h2>
            <p className="text-sm text-gray-700">
              {pendingAction === END_OF_DAY_REVIEW_FLAG ? 'Flag' : 'Acknowledge'} the declared
              count of {formatEndOfDayDeclaredCount(declaration.declaredCash)} for {agentLabel} on
              shift {declaration.shiftId}. This does not reconcile the count.
            </p>
            {pendingAction === END_OF_DAY_REVIEW_FLAG && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-600">
                  Reason
                  <select
                    aria-label="Flag reason"
                    value={flagReason}
                    disabled={submitting || uncertain}
                    onChange={(event) => setFlagReason(event.target.value)}
                    className="mt-1 w-full h-9 px-2 border border-gray-200 rounded-lg text-sm"
                  >
                    <option value="">Select a reason</option>
                    {END_OF_DAY_FLAG_REASON_CODES.map((code) => (
                      <option key={code} value={code}>
                        {endOfDayFlagReasonLabel(code as EndOfDayFlagReasonCode)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-gray-600">
                  Note
                  <textarea
                    aria-label="Flag note"
                    value={flagNote}
                    disabled={submitting || uncertain}
                    maxLength={END_OF_DAY_NOTE_MAX_LENGTH + 20}
                    onChange={(event) => setFlagNote(event.target.value)}
                    className="mt-1 w-full min-h-20 px-2 py-1 border border-gray-200 rounded-lg text-sm"
                  />
                </label>
                <p className="text-[11px] text-gray-500">
                  {flagNoteTrimmed.length}/{END_OF_DAY_NOTE_MAX_LENGTH}
                </p>
              </div>
            )}
            {reviewError && (
              <p role="alert" className="text-xs text-red-700">
                {reviewError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={cancelReview}
                disabled={submitting}
                className="h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 disabled:opacity-40"
              >
                Cancel
              </button>
              {uncertain ? (
                <button
                  type="button"
                  onClick={() => void submitReview()}
                  disabled={submitting}
                  className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white disabled:opacity-40"
                >
                  Retry same request
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void submitReview()}
                  disabled={confirmDisabled}
                  className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white disabled:opacity-40"
                >
                  {pendingAction === END_OF_DAY_REVIEW_FLAG
                    ? 'Confirm flag'
                    : 'Confirm acknowledge'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
