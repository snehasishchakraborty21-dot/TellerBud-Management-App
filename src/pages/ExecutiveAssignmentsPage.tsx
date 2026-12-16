import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Tablet,
} from 'lucide-react';
import { mapBusinessOnboardingExecutiveError } from '../auth/businessOnboardingExecutive';
import { listMyBusinessOnboardingAssignments } from '../services/businessOnboardingExecutiveService';
import { useAuth } from '../context/AuthContext';
import type { MyBusinessOnboardingAssignmentListItem } from '../types/businessOnboardingExecutive';
import { DEFAULT_MY_ASSIGNMENTS_PAGE_SIZE } from '../types/businessOnboardingExecutive';
import { ONBOARDING_APPOINTMENT_TIME_ZONE } from '../types/businessOnboardingAssign';

function formatLusakaAppointment(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso || '—';
  return new Date(ms).toLocaleString('en-GB', {
    timeZone: ONBOARDING_APPOINTMENT_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

function statusTone(status: string): string {
  switch (status) {
    case 'Returned for Correction':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'Submitted for Activation':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'Onboarding in Progress':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}

export const ExecutiveAssignmentsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuth();

  const [assignments, setAssignments] = useState<
    MyBusinessOnboardingAssignmentListItem[]
  >([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (opts: { pageToken?: string | null; append: boolean }) => {
      if (opts.append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
        setError(null);
      }
      try {
        const page = await listMyBusinessOnboardingAssignments({
          pageSize: DEFAULT_MY_ASSIGNMENTS_PAGE_SIZE,
          pageToken: opts.pageToken ?? null,
        });
        setAssignments((prev) =>
          opts.append ? [...prev, ...page.assignments] : page.assignments
        );
        setNextPageToken(page.nextPageToken);
        setError(null);
      } catch (err) {
        const mapped = mapBusinessOnboardingExecutiveError(err);
        if (!opts.append) {
          setAssignments([]);
          setNextPageToken(null);
        }
        setError(mapped.message);
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadPage({ append: false });
  }, [loadPage]);

  const openTablet = (applicationId: string) => {
    navigate(`/executive/assignments/${applicationId}/tablet`);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-xs">
      <header className="bg-slate-900 text-white px-4 sm:px-6 py-3.5 flex items-center justify-between border-b border-slate-800 sticky top-0 z-20 shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-teal-500/20 text-teal-300">
            <Tablet size={18} />
          </div>
          <div>
            <div className="text-xs font-bold tracking-wide">
              TELLERBUD EXECUTIVE TABLET
            </div>
            <p className="text-[11px] text-slate-300">My Assignments</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {currentUser && (
            <span className="hidden sm:inline text-[11px] text-slate-300">
              {currentUser.fullName}
            </span>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto w-full p-4 sm:p-6 space-y-4">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h1 className="text-sm font-bold text-slate-900">My Assignments</h1>
            <p className="text-[11.5px] text-slate-500 mt-0.5">
              Open an assigned onboarding package on the Executive tablet.
            </p>
          </div>

          {isLoading ? (
            <div className="p-8 text-center space-y-2">
              <div className="inline-block animate-spin w-6 h-6 border-2 border-[#0D93AA] border-t-transparent rounded-full" />
              <p className="text-slate-500">Loading assignments…</p>
            </div>
          ) : error && assignments.length === 0 ? (
            <div className="p-5 space-y-3">
              <div
                role="alert"
                className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-start gap-2"
              >
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadPage({ append: false })}
                className="px-3 py-2 rounded-xl border border-rose-300 bg-white text-rose-800 text-xs font-semibold hover:bg-rose-50"
              >
                Retry
              </button>
            </div>
          ) : assignments.length === 0 ? (
            <div className="p-8 text-center text-slate-500 space-y-1">
              <CheckCircle2 size={20} className="mx-auto text-slate-300" />
              <p className="font-semibold text-slate-700">No assignments yet</p>
              <p>
                When Super Admin assigns you an onboarding package, it will
                appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {assignments.map((row) => (
                <li key={row.applicationId}>
                  <button
                    type="button"
                    onClick={() => openTablet(row.applicationId)}
                    className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex items-center gap-3"
                  >
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 truncate">
                          {row.businessName?.trim() || 'Business name pending'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${statusTone(row.status)}`}
                        >
                          {row.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span className="font-mono">
                          {row.businessId?.trim() || 'Business ID pending'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={11} />
                          {formatLusakaAppointment(row.scheduledOnboardingDate)}{' '}
                          (Africa/Lusaka)
                        </span>
                        <span>Appointment: {row.appointmentStatus}</span>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-slate-400 shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {error && assignments.length > 0 && (
            <div className="px-5 py-3 border-t border-slate-100">
              <div
                role="alert"
                className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-950 flex items-start justify-between gap-2"
              >
                <span className="flex items-start gap-2">
                  <AlertCircle size={14} className="shrink-0 mt-0.5" />
                  {error}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void loadPage({
                      pageToken: nextPageToken,
                      append: true,
                    })
                  }
                  disabled={!nextPageToken || isLoadingMore}
                  className="shrink-0 px-2 py-1 rounded-lg border border-amber-300 bg-white text-[11px] font-semibold disabled:opacity-50"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {nextPageToken && !isLoading && (
            <div className="px-5 py-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  void loadPage({ pageToken: nextPageToken, append: true })
                }
                disabled={isLoadingMore}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60"
              >
                {isLoadingMore ? 'Loading more…' : 'Load more'}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
