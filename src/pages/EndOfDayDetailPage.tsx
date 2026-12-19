import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, Calendar, Phone, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  LIVE_OWNER_EOD_CASH_UNAVAILABLE_NOTICE,
  formatOwnerWorkShiftAttendanceTime,
  formatOwnerWorkShiftClockTime,
  formatOwnerWorkShiftStoreBoothSnapshot,
  mapBusinessOwnerAgentWorkShiftError,
} from '../auth/businessOwnerAgentWorkShift';
import { declarationPresenceHasDocument } from '../auth/endOfDayDeclaration';
import {
  LIVE_BA_EOD_CASH_UNAVAILABLE_NOTICE,
  mapBusinessAdminEndOfDayError,
} from '../auth/businessAdminEndOfDay';
import {
  isLiveFirebaseBusinessAdminSession,
  isLiveFirebaseBusinessOwnerSession,
} from '../auth/liveOwnerSession';
import { getBusinessAdminEndOfDayClosure } from '../services/businessAdminEndOfDayService';
import { getBusinessOwnerAgentWorkShift } from '../services/businessOwnerAgentWorkShiftService';
import type { BusinessAdminEndOfDayClosureView } from '../types/businessAdminEndOfDay';
import { AGENT_WORK_SHIFT_ID_PATTERN } from '../types/businessAdminEndOfDay';
import type { BusinessOwnerAgentWorkShiftView } from '../types/businessOwnerAgentWorkShift';
import { adminService } from '../services/mockAdminService';
import { EndOfDayRecord } from '../types/attendance';
import { EndOfDayBadge, formatZMW, formatVariance } from '../components/attendance/EndOfDayTable';
import { LifecycleTimeline } from '../components/attendance/LifecycleTimeline';

export const EndOfDayDetailPage: React.FC = () => {
  const { currentUser } = useAuth();

  if (isLiveFirebaseBusinessAdminSession(currentUser)) {
    return <LiveBaEndOfDayDetailPage />;
  }
  if (isLiveFirebaseBusinessOwnerSession(currentUser)) {
    return <LiveOwnerEndOfDayDetailPage />;
  }

  return <EndOfDayDetailPageBody />;
};

const LiveOwnerEndOfDayDetailPage: React.FC = () => {
  const { reference } = useParams<{ reference: string }>();
  const navigate = useNavigate();
  const shiftId = reference?.trim() || '';
  const [shift, setShift] = useState<BusinessOwnerAgentWorkShiftView | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [retrySeq, setRetrySeq] = useState(0);

  useEffect(() => {
    let active = true;
    setShift(null);
    setError('');
    setNotFound(false);
    setLoading(true);
    if (!AGENT_WORK_SHIFT_ID_PATTERN.test(shiftId)) {
      setNotFound(true);
      setLoading(false);
      return () => {
        active = false;
      };
    }
    void getBusinessOwnerAgentWorkShift(shiftId)
      .then((response) => {
        if (!active) return;
        if (response.shift.shiftId !== shiftId) {
          setShift(null);
          setNotFound(true);
          return;
        }
        setShift(response.shift);
      })
      .catch((cause) => {
        if (!active) return;
        setShift(null);
        const mapped = mapBusinessOwnerAgentWorkShiftError(cause);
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
  }, [shiftId, retrySeq]);

  return (
    <div
      id="end-of-day-detail-page"
      className="p-4 sm:p-6 lg:p-8 space-y-4 w-full"
    >
      <button
        type="button"
        onClick={() => navigate('/business-owner/attendance-end-of-day?tab=eod')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to End-of-Day
      </button>
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4 w-full">
        <div>
          <h1 className="text-base font-bold text-[#102025]">Agent attendance shift</h1>
          <p className="text-xs text-gray-600 mt-1">
            {LIVE_OWNER_EOD_CASH_UNAVAILABLE_NOTICE}
          </p>
        </div>
        {loading && (
          <p role="status" className="text-xs text-gray-500">
            Loading agent attendance shift...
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
          <h2 className="text-sm font-bold text-gray-900">Work shift was not found.</h2>
        )}
        {shift && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Agent</dt>
              <dd className="font-semibold text-gray-900">
                {shift.agentDisplayName?.trim() || shift.publicAgentId}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Agent ID</dt>
              <dd className="font-mono text-gray-700">{shift.publicAgentId}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Shift</dt>
              <dd className="font-mono text-gray-700">{shift.shiftId}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Status</dt>
              <dd>{shift.statusLabel}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Declaration</dt>
              <dd>
                {shift.declarationPresence?.declarationStateLabel || '—'}
                {declarationPresenceHasDocument(shift.declarationPresence) && (
                  <button
                    type="button"
                    className="ml-2 text-xs font-semibold text-[#0D93AA] underline"
                    onClick={() =>
                      navigate(
                        `/business-owner/attendance-end-of-day/declarations/${encodeURIComponent(shift.shiftId)}`
                      )
                    }
                  >
                    View declaration
                  </button>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Business date</dt>
              <dd className="font-mono">
                {shift.businessDate} · {shift.timeZone}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Location</dt>
              <dd>{formatOwnerWorkShiftStoreBoothSnapshot(shift)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Start</dt>
              <dd className="font-mono">{formatOwnerWorkShiftClockTime(shift.startedAt)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">End</dt>
              <dd className="font-mono">
                {shift.endedAt ? formatOwnerWorkShiftClockTime(shift.endedAt) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Duration</dt>
              <dd>{formatOwnerWorkShiftAttendanceTime(shift.durationMs, shift.status)}</dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
};

const LiveBaEndOfDayDetailPage: React.FC = () => {
  const { reference } = useParams<{ reference: string }>();
  const navigate = useNavigate();
  const closureId = reference?.trim() || '';
  const [closure, setClosure] = useState<BusinessAdminEndOfDayClosureView | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [retrySeq, setRetrySeq] = useState(0);

  useEffect(() => {
    let active = true;
    setClosure(null);
    setError('');
    setNotFound(false);
    setLoading(true);
    if (!AGENT_WORK_SHIFT_ID_PATTERN.test(closureId)) {
      setNotFound(true);
      setLoading(false);
      return () => {
        active = false;
      };
    }
    void getBusinessAdminEndOfDayClosure(closureId)
      .then((response) => {
        if (!active) return;
        if (response.closure.closureId !== closureId) {
          setClosure(null);
          setNotFound(true);
          return;
        }
        setClosure(response.closure);
      })
      .catch((cause) => {
        if (!active) return;
        setClosure(null);
        const mapped = mapBusinessAdminEndOfDayError(cause);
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
  }, [closureId, retrySeq]);

  return (
    <div
      id="end-of-day-detail-page"
      className="p-4 sm:p-6 lg:p-8 space-y-4 w-full"
    >
      <button
        type="button"
        onClick={() => navigate('/business-owner/attendance-end-of-day?tab=eod')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to End-of-Day
      </button>
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4 w-full">
        <div>
          <h1 className="text-base font-bold text-[#102025]">Agent attendance shift</h1>
          <p className="text-xs text-gray-600 mt-1">{LIVE_BA_EOD_CASH_UNAVAILABLE_NOTICE}</p>
        </div>
        {loading && (
          <p role="status" className="text-xs text-gray-500">
            Loading agent attendance shift...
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
          <div>
            <h2 className="text-sm font-bold text-gray-900">End-of-Day record was not found.</h2>
            <p className="text-xs text-gray-500 mt-1">
              This closure is not in the signed-in Business Admin session.
            </p>
          </div>
        )}
        {closure && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Agent</dt>
              <dd className="font-semibold text-gray-900">
                {closure.agentDisplayName?.trim() || closure.publicAgentId}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Agent ID</dt>
              <dd className="font-mono text-gray-700">{closure.publicAgentId}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Shift</dt>
              <dd className="font-mono text-gray-700">{closure.closureId}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Status</dt>
              <dd>{closure.statusLabel}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Declaration</dt>
              <dd>
                {closure.declarationPresence?.declarationStateLabel || '—'}
                {declarationPresenceHasDocument(closure.declarationPresence) && (
                  <button
                    type="button"
                    className="ml-2 text-xs font-semibold text-[#0D93AA] underline"
                    onClick={() =>
                      navigate(
                        `/business-owner/attendance-end-of-day/declarations/${encodeURIComponent(closure.closureId)}`
                      )
                    }
                  >
                    View declaration
                  </button>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Business date</dt>
              <dd className="font-mono">
                {closure.businessDate} · {closure.timeZone}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Location</dt>
              <dd>{formatOwnerWorkShiftStoreBoothSnapshot(closure)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Start</dt>
              <dd className="font-mono">{formatOwnerWorkShiftClockTime(closure.startedAt)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">End</dt>
              <dd className="font-mono">
                {closure.endedAt ? formatOwnerWorkShiftClockTime(closure.endedAt) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase text-gray-400">Duration</dt>
              <dd>
                {formatOwnerWorkShiftAttendanceTime(
                  closure.durationMs,
                  closure.attendanceStatus
                )}
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
};

const EndOfDayDetailPageBody: React.FC = () => {
  const { reference } = useParams<{ reference: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const businessIdScope = currentUser?.businessId || 'BIZ-LUS-001';

  const [record, setRecord] = useState<EndOfDayRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const goBack = () => {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate('/business-owner/attendance-end-of-day?tab=eod');
    }
  };

  useEffect(() => {
    const fetchRecord = async () => {
      if (!reference) return;
      try {
        const found = await adminService.getEndOfDayRecordByReference(
          reference,
          businessIdScope,
          {
            role: currentUser?.role,
            authSource: currentUser?.authSource,
          }
        );
        setRecord(found);
      } catch (err) {
        console.error('Error fetching End-of-Day record:', err);
      } finally {
        setLoading(false);
      }
    };
    void fetchRecord();
  }, [
    reference,
    businessIdScope,
    currentUser?.authSource,
    currentUser?.role,
  ]);

  if (loading) {
    return (
      <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-16 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">Loading End-of-Day details...</p>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 space-y-4 py-4">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] hover:text-[#0b8296] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to End-of-Day</span>
        </button>
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center">
          <h3 className="text-sm font-bold text-gray-900">End-of-Day Record Not Found</h3>
          <p className="text-xs text-gray-500 mt-1">
            The requested End-of-Day record could not be found or does not belong to your business centre.
          </p>
        </div>
      </div>
    );
  }

  const hasDeclaredCash = record.declaredCash !== undefined;

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to End-of-Day</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-cyan-100 text-[#0D93AA] font-bold text-lg flex items-center justify-center shrink-0 border border-cyan-200">
              {record.avatarInitials}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-bold text-gray-900">{record.agentName}</h1>
                <span className="font-mono text-xs font-bold text-[#0D93AA] bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
                  {record.reference}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-gray-500 font-mono">
                <span>{record.agentId}</span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-gray-400" />
                  {record.agentPhone}
                </span>
                <span>•</span>
                <span>{record.businessCentre}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <EndOfDayBadge status={record.status} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
              Session Overview
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Business Centre
                </span>
                <div className="flex items-center gap-1.5 font-semibold text-gray-800 text-xs">
                  <Building2 className="w-3.5 h-3.5 text-[#0D93AA]" />
                  <span>{record.businessCentre}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Business Date
                </span>
                <div className="flex items-center gap-1.5 font-semibold text-gray-800 font-mono text-xs">
                  <Calendar className="w-3.5 h-3.5 text-[#0D93AA]" />
                  <span>{record.businessDate}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Submission Timestamp
                </span>
                <div className="flex items-center gap-1.5 font-semibold text-gray-800 font-mono text-xs">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span>{record.submittedTimestamp || 'Pending'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
              Cash Position
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono">
              <div className="p-4 rounded-xl border border-cyan-100 bg-cyan-50/30">
                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Expected Cash
                </span>
                <div className="text-sm font-bold text-gray-900">
                  {formatZMW(record.expectedCash)}
                </div>
              </div>

              <div className="p-4 rounded-xl border border-cyan-100 bg-cyan-50/30">
                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Declared Cash
                </span>
                <div className="text-sm font-bold text-gray-900">
                  {hasDeclaredCash ? formatZMW(record.declaredCash!) : '—'}
                </div>
              </div>

              <div
                className={`p-4 rounded-xl border ${
                  record.cashVariance !== 0 && hasDeclaredCash
                    ? 'border-rose-200 bg-rose-50/30 text-rose-700'
                    : 'border-cyan-100 bg-cyan-50/30 text-gray-800'
                }`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider block mb-1 opacity-70">
                  Cash Variance
                </span>
                <div className="text-sm font-bold">
                  {formatVariance(record.cashVariance, hasDeclaredCash)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
              Lifecycle Timeline
            </h2>
            <LifecycleTimeline events={record.timeline} title="Reconciliation Events" />
          </div>
        </div>
      </div>
    </div>
  );
};
