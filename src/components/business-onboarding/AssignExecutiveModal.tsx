import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  FileText,
  UserCheck,
  X,
} from 'lucide-react';
import {
  defaultOnboardingAppointmentLocalValue,
  mapBusinessOnboardingAssignError,
} from '../../auth/businessOnboardingAssign';
import { listBusinessOnboardingExecutives } from '../../services/businessOnboardingAssignService';
import { BusinessOnboardingApplication } from '../../types/businessOnboarding';
import type {
  ActiveExecutiveRosterOption,
  AssignBusinessOnboardingExecutiveResponse,
} from '../../types/businessOnboardingAssign';
import {
  DEFAULT_ONBOARDING_EXECUTIVES_PAGE_SIZE,
  ONBOARDING_APPOINTMENT_TIME_ZONE,
  ONBOARDING_APPOINTMENT_UTC_OFFSET,
} from '../../types/businessOnboardingAssign';

interface AssignExecutiveModalProps {
  application: BusinessOnboardingApplication;
  isOpen: boolean;
  onClose: () => void;
  onAssign: (data: {
    executiveId: string;
    scheduledOnboardingLocal: string;
    appointmentNotes?: string;
  }) => void;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  assignmentSucceeded?: boolean;
  assignmentReceipt?: AssignBusinessOnboardingExecutiveResponse | null;
  /** Assignment worked but list/detail refresh failed — offer retry without re-assigning. */
  refreshFailed?: boolean;
  refreshErrorMessage?: string | null;
  isRefreshing?: boolean;
  onRetryRefresh?: () => void;
  /** Returned for Correction + Pending Reschedule uses the same assign callable. */
  mode?: 'assign' | 'reschedule';
}

const DEFAULT_NOTES =
  'Physical meeting with Business Owner for PACRA verification, NRC scan, live photograph, and tablet e-signature.';

function mergeExecutives(
  existing: ActiveExecutiveRosterOption[],
  incoming: ActiveExecutiveRosterOption[]
): ActiveExecutiveRosterOption[] {
  const seen = new Set(existing.map((e) => e.executiveId));
  const merged = [...existing];
  for (const exec of incoming) {
    if (seen.has(exec.executiveId)) continue;
    seen.add(exec.executiveId);
    merged.push(exec);
  }
  return merged;
}

export const AssignExecutiveModal: React.FC<AssignExecutiveModalProps> = ({
  application,
  isOpen,
  onClose,
  onAssign,
  isSubmitting = false,
  errorMessage = null,
  assignmentSucceeded = false,
  assignmentReceipt = null,
  refreshFailed = false,
  refreshErrorMessage = null,
  isRefreshing = false,
  onRetryRefresh,
  mode = 'assign',
}) => {
  const isReschedule = mode === 'reschedule';
  const [selectedExecId, setSelectedExecId] = useState('');
  const [scheduledDate, setScheduledDate] = useState(
    defaultOnboardingAppointmentLocalValue
  );
  const [appointmentNotes, setAppointmentNotes] = useState(DEFAULT_NOTES);
  const [localError, setLocalError] = useState<string | null>(null);
  const [executives, setExecutives] = useState<ActiveExecutiveRosterOption[]>(
    []
  );
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterLoadingMore, setRosterLoadingMore] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [rosterLoaded, setRosterLoaded] = useState(false);

  const loadRosterPage = useCallback(
    async (opts: { pageToken?: string | null; append: boolean }) => {
      if (opts.append) {
        setRosterLoadingMore(true);
      } else {
        setRosterLoading(true);
        setRosterError(null);
        setRosterLoaded(false);
        setExecutives([]);
        setNextPageToken(null);
      }

      try {
        const page = await listBusinessOnboardingExecutives({
          pageSize: DEFAULT_ONBOARDING_EXECUTIVES_PAGE_SIZE,
          pageToken: opts.pageToken ?? null,
        });
        setExecutives((prev) =>
          opts.append ? mergeExecutives(prev, page.executives) : page.executives
        );
        setNextPageToken(page.nextPageToken);
        setRosterError(null);
        setRosterLoaded(true);
      } catch (err) {
        const mapped = mapBusinessOnboardingAssignError(err);
        if (opts.append) {
          setRosterError(
            mapped.message ||
              'Could not load more Executives. Retry without changing your selection.'
          );
        } else {
          setExecutives([]);
          setNextPageToken(null);
          setRosterLoaded(false);
          setRosterError(mapped.message);
        }
      } finally {
        setRosterLoading(false);
        setRosterLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!isOpen) return;

    const priorExecId =
      isReschedule && application.executiveAssignment?.executiveId
        ? application.executiveAssignment.executiveId
        : '';
    setSelectedExecId(priorExecId);
    setScheduledDate(defaultOnboardingAppointmentLocalValue());
    setAppointmentNotes(
      isReschedule && application.executiveAssignment?.appointmentNotes
        ? application.executiveAssignment.appointmentNotes
        : DEFAULT_NOTES
    );
    setLocalError(null);
    setExecutives([]);
    setNextPageToken(null);
    setRosterError(null);
    setRosterLoaded(false);
    setRosterLoadingMore(false);

    let cancelled = false;
    void (async () => {
      setRosterLoading(true);
      try {
        const page = await listBusinessOnboardingExecutives({
          pageSize: DEFAULT_ONBOARDING_EXECUTIVES_PAGE_SIZE,
        });
        if (cancelled) return;
        setExecutives(page.executives);
        setNextPageToken(page.nextPageToken);
        setRosterError(null);
        setRosterLoaded(true);
        if (
          priorExecId &&
          !page.executives.some((e) => e.executiveId === priorExecId)
        ) {
          // Keep prior selection; Load more may still find them.
          setSelectedExecId(priorExecId);
        }
      } catch (err) {
        if (cancelled) return;
        setExecutives([]);
        setNextPageToken(null);
        setRosterLoaded(false);
        setRosterError(mapBusinessOnboardingAssignError(err).message);
      } finally {
        if (!cancelled) setRosterLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, application.id, application.executiveAssignment, isReschedule]);

  if (!isOpen) return null;

  const busy = isSubmitting || isRefreshing;
  const hasValidAppointment = Boolean(scheduledDate.trim());
  const priorRescheduleExecId =
    isReschedule && application.executiveAssignment?.executiveId
      ? application.executiveAssignment.executiveId
      : '';
  const selectedExecKnown =
    executives.some((e) => e.executiveId === selectedExecId) ||
    (Boolean(priorRescheduleExecId) &&
      selectedExecId === priorRescheduleExecId);
  const hasAnyExecutiveChoice =
    executives.length > 0 || Boolean(priorRescheduleExecId);
  const fieldsReady =
    (rosterLoaded || Boolean(priorRescheduleExecId)) &&
    !rosterLoading &&
    hasAnyExecutiveChoice;
  const canSubmitLive =
    fieldsReady &&
    Boolean(selectedExecId) &&
    hasValidAppointment &&
    selectedExecKnown;

  const handleRetryRoster = () => {
    if (rosterLoading || rosterLoadingMore) return;
    setSelectedExecId('');
    void loadRosterPage({ append: false });
  };

  const handleLoadMore = () => {
    if (!nextPageToken || rosterLoading || rosterLoadingMore || busy) return;
    void loadRosterPage({ pageToken: nextPageToken, append: true });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (assignmentSucceeded || isSubmitting) return;
    setLocalError(null);

    if (!selectedExecId) {
      setLocalError('Select a TellerBud Executive from the roster.');
      return;
    }
    if (!hasValidAppointment) {
      setLocalError(
        'Please specify the scheduled onboarding appointment date and time (Africa/Lusaka).'
      );
      return;
    }
    if (!canSubmitLive) {
      setLocalError(
        'Select an Executive and a valid appointment before assigning.'
      );
      return;
    }

    const notes = appointmentNotes.trim();
    onAssign({
      executiveId: selectedExecId,
      scheduledOnboardingLocal: scheduledDate,
      ...(notes ? { appointmentNotes: notes } : {}),
    });
  };

  const assignment = assignmentReceipt?.executiveAssignment;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-700">
              <UserCheck size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isReschedule
                  ? 'Reschedule Onboarding Appointment'
                  : 'Assign TellerBud Executive'}
              </h3>
              <p className="text-xs text-slate-500">
                {isReschedule
                  ? 'Set a new appointment after return for correction'
                  : 'Physical Tablet Onboarding Assignment'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {assignmentSucceeded && assignment ? (
          <div className="p-6 space-y-4 text-xs text-slate-600">
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-semibold text-xs leading-relaxed flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>
                Executive assigned
                {assignmentReceipt?.created ? '' : ' (already assigned)'}. Status
                is <strong>{assignmentReceipt?.status}</strong>.
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
              <div className="flex justify-between items-center gap-3">
                <span className="text-slate-500">Executive:</span>
                <span className="font-semibold text-slate-900 text-right">
                  {assignment.executiveName}{' '}
                  <span className="font-mono text-indigo-800">
                    ({assignment.executiveId})
                  </span>
                </span>
              </div>
              <div className="flex justify-between items-center gap-3">
                <span className="text-slate-500">Appointment:</span>
                <span className="font-mono font-semibold text-slate-900 text-right">
                  {assignment.scheduledOnboardingDate}
                </span>
              </div>
              {assignment.appointmentNotes ? (
                <div className="pt-1 border-t border-slate-200/80">
                  <p className="text-slate-500 mb-1">Notes</p>
                  <p className="text-slate-800 whitespace-pre-wrap">
                    {assignment.appointmentNotes}
                  </p>
                </div>
              ) : null}
            </div>

            {refreshFailed && (
              <div
                role="alert"
                className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs font-medium text-amber-950"
              >
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p>
                    Assignment succeeded, but refreshing the live list/detail
                    failed. Retry refresh — do not assign again.
                  </p>
                  {refreshErrorMessage && (
                    <p className="font-normal text-amber-900/90">
                      {refreshErrorMessage}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              {refreshFailed && onRetryRefresh && (
                <button
                  type="button"
                  onClick={onRetryRefresh}
                  disabled={isRefreshing}
                  className="px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs font-semibold hover:bg-amber-100 transition-colors disabled:opacity-60"
                >
                  {isRefreshing ? 'Refreshing…' : 'Retry refresh'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                disabled={isRefreshing}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
            {(localError || errorMessage) && (
              <div
                role="alert"
                className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-center gap-2"
              >
                <AlertCircle size={14} className="shrink-0" />
                <span>{localError || errorMessage}</span>
              </div>
            )}

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80 space-y-1 text-slate-600">
              <div className="font-semibold text-slate-900">
                {application.websiteData.businessName}
              </div>
              <div className="text-[11.5px]">
                Owner: {application.websiteData.ownerFullName} •{' '}
                {application.websiteData.phone}
              </div>
              <div className="text-[11px] font-mono text-[#0D93AA]">
                Business ID: {application.businessId || 'Pending'}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-700">
                Select TellerBud Executive
              </label>

              {rosterLoading && !rosterLoaded ? (
                <div className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-500">
                  Loading active Executives…
                </div>
              ) : rosterError && !rosterLoaded ? (
                <div
                  role="alert"
                  className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 space-y-2"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{rosterError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetryRoster}
                    disabled={rosterLoading}
                    className="px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-rose-800 text-[11px] font-semibold hover:bg-rose-100 transition-colors disabled:opacity-60"
                  >
                    {rosterLoading ? 'Retrying…' : 'Retry roster'}
                  </button>
                </div>
              ) : rosterLoaded &&
                executives.length === 0 &&
                !priorRescheduleExecId ? (
                <div className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-600">
                  No eligible Executives are available to assign right now.
                </div>
              ) : (
                <>
                  <select
                    value={selectedExecId}
                    onChange={(e) => setSelectedExecId(e.target.value)}
                    disabled={busy || rosterLoadingMore}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-[#0D93AA] focus:border-transparent cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <option value="">Select an Executive…</option>
                    {priorRescheduleExecId &&
                      application.executiveAssignment &&
                      !executives.some(
                        (e) => e.executiveId === priorRescheduleExecId
                      ) && (
                        <option value={priorRescheduleExecId}>
                          {application.executiveAssignment.executiveName}{' '}
                          (current)
                        </option>
                      )}
                    {executives.map((exec) => (
                      <option key={exec.executiveId} value={exec.executiveId}>
                        {exec.name}
                      </option>
                    ))}
                  </select>

                  {nextPageToken && (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <p className="text-[11px] text-slate-500">
                        Showing {executives.length} Executive
                        {executives.length === 1 ? '' : 's'}
                      </p>
                      <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={busy || rosterLoadingMore}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-60"
                      >
                        {rosterLoadingMore ? 'Loading more…' : 'Load more'}
                      </button>
                    </div>
                  )}

                  {rosterError && rosterLoaded && (
                    <div
                      role="alert"
                      className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-950 flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle
                          size={14}
                          className="shrink-0 mt-0.5 text-amber-600"
                        />
                        <span className="text-[11px]">{rosterError}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={!nextPageToken || rosterLoadingMore}
                        className="shrink-0 px-2 py-1 rounded-lg border border-amber-300 bg-white text-[11px] font-semibold text-amber-950 hover:bg-amber-100 transition-colors disabled:opacity-60"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-700 flex items-center gap-1.5">
                <Calendar size={13} className="text-slate-400" />
                <span>Scheduled Onboarding Date & Time</span>
              </label>
              <input
                type="datetime-local"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                disabled={busy || !fieldsReady}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-[#0D93AA] focus:border-transparent disabled:opacity-60"
              />
              <p className="text-[11px] text-slate-500">
                Saved as {ONBOARDING_APPOINTMENT_TIME_ZONE} (
                {ONBOARDING_APPOINTMENT_UTC_OFFSET}), independent of this
                browser&apos;s timezone.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-slate-700 flex items-center gap-1.5">
                <FileText size={13} className="text-slate-400" />
                <span>Appointment Instructions & Notes</span>
              </label>
              <textarea
                rows={3}
                value={appointmentNotes}
                onChange={(e) => setAppointmentNotes(e.target.value)}
                disabled={busy || !fieldsReady}
                placeholder="Enter meeting venue, contact instructions, or verification guidance..."
                className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:ring-2 focus:ring-[#0D93AA] focus:border-transparent disabled:opacity-60"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !canSubmitLive}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting
                  ? isReschedule
                    ? 'Rescheduling...'
                    : 'Assigning...'
                  : isReschedule
                    ? 'Save New Appointment'
                    : 'Assign Executive & Schedule'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
