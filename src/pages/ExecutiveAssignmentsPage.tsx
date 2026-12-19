import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  ChevronRight,
  Loader2,
  RefreshCw,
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
    document.title = 'My Assignments | TellerBud';
    void loadPage({ append: false });
  }, [loadPage]);

  const openTablet = (applicationId: string) => {
    navigate(`/executive/assignments/${applicationId}/tablet`);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-xs">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between sticky top-0 z-20">
        <p className="text-sm font-bold text-[#102025] tracking-tight">
          TellerBud Executive
        </p>
        <div className="flex items-center gap-2">
          {currentUser && (
            <span className="hidden sm:inline text-[11px] text-slate-500">
              {currentUser.fullName}
            </span>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Sign out
          </button>
        </div>
      </header>

      <main
        id="executive-assignments-page"
        className="p-4 sm:p-6 lg:p-8 space-y-4 w-full"
      >
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <h1 className="text-base font-bold text-[#102025]">My Assignments</h1>
          <button
            type="button"
            onClick={() => void loadPage({ append: false })}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>

        {error && assignments.length === 0 && !isLoading ? (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800"
          >
            <div className="flex items-start gap-2 flex-1">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadPage({ append: false })}
              className="text-xs font-bold text-[#0D93AA] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : null}

        <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden w-full">
          {isLoading ? (
            <div className="p-8 flex items-center justify-center gap-2 text-xs text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading assignments…
            </div>
          ) : error && assignments.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500">
              Assignments could not be loaded.
            </div>
          ) : assignments.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500">
              No assignments yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {assignments.map((row) => (
                <li key={row.applicationId}>
                  <button
                    type="button"
                    onClick={() => openTablet(row.applicationId)}
                    className="w-full text-left px-4 py-3.5 hover:bg-slate-50/80 transition-colors flex items-center gap-3"
                  >
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#102025] truncate">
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
            <div className="px-4 py-3 border-t border-slate-100">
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
            <div className="px-4 py-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  void loadPage({ pageToken: nextPageToken, append: true })
                }
                disabled={isLoadingMore}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60"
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
