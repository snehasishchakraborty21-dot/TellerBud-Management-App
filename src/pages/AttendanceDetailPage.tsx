import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Phone,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  LIVE_ATTENDANCE_HONESTY_NOTICE,
  agentDisplayInitials,
  formatOwnerWorkShiftAttendanceTime,
  formatOwnerWorkShiftClockTime,
  formatOwnerWorkShiftStoreBoothSnapshot,
  mapBusinessOwnerAgentWorkShiftError,
} from '../auth/businessOwnerAgentWorkShift';
import {
  LIVE_BA_ATTENDANCE_HONESTY_NOTICE,
  mapBusinessAdminAgentWorkShiftError,
} from '../auth/businessAdminAgentWorkShift';
import { isLiveFirebaseBusinessAdminSession } from '../auth/liveOwnerSession';
import { adminService } from '../services/mockAdminService';
import { getBusinessOwnerAgentWorkShift } from '../services/businessOwnerAgentWorkShiftService';
import { getBusinessAdminAgentWorkShift } from '../services/businessAdminAgentWorkShiftService';
import { AttendanceRecord } from '../types/attendance';
import type { BusinessOwnerAgentWorkShiftView } from '../types/businessOwnerAgentWorkShift';
import { AttendanceBadge, AssignmentBadge } from '../components/attendance/AttendanceTable';
import { LiveAttendanceStatusBadge } from '../components/attendance/LiveAttendanceTable';
import { LifecycleTimeline } from '../components/attendance/LifecycleTimeline';
import { formatWithdrawalDate } from '../utils/formatters';

export const AttendanceDetailPage: React.FC = () => {
  return <AttendanceDetailPageBody />;
};

const AttendanceDetailPageBody: React.FC = () => {
  const { agentId, date, shiftId } = useParams<{
    agentId?: string;
    date?: string;
    shiftId?: string;
  }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const businessIdScope = currentUser?.businessId || 'BIZ-LUS-001';

  const liveOwnerAttendance =
    currentUser?.role === 'business_owner' &&
    currentUser.authSource === 'firebase';
  const liveBaAttendance = isLiveFirebaseBusinessAdminSession(currentUser);
  const liveAttendance = liveOwnerAttendance || liveBaAttendance;
  const detailRequestIdRef = useRef(0);

  const [record, setRecord] = useState<AttendanceRecord | null>(null);
  const [liveShift, setLiveShift] =
    useState<BusinessOwnerAgentWorkShiftView | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Drop prior detail when session / role boundary changes — never keep a
  // foreign or demo row while a live BA/Owner get is in flight.
  useEffect(() => {
    detailRequestIdRef.current += 1;
    setLiveShift(null);
    setRecord(null);
    setLoadError(null);
    if (liveAttendance) {
      setLoading(true);
    }
  }, [
    liveAttendance,
    liveBaAttendance,
    currentUser?.role,
    currentUser?.authSource,
    currentUser?.businessId,
  ]);

  const goBack = () => {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate('/business-owner/attendance-end-of-day?tab=attendance');
    }
  };

  const loadLiveShift = useCallback(async () => {
    if (!liveAttendance || !shiftId) return;
    const requestId = ++detailRequestIdRef.current;
    setLoadError(null);
    try {
      const res = liveBaAttendance
        ? await getBusinessAdminAgentWorkShift(shiftId)
        : await getBusinessOwnerAgentWorkShift(shiftId);
      if (requestId !== detailRequestIdRef.current) return;
      setLiveShift(res.shift);
    } catch (err) {
      if (requestId !== detailRequestIdRef.current) return;
      const mapped = liveBaAttendance
        ? mapBusinessAdminAgentWorkShiftError(err)
        : mapBusinessOwnerAgentWorkShiftError(err);
      setLoadError(mapped.message);
      // Keep previously loaded detail on refresh failure; first load stays null
      // (never substitute a demo / foreign Agent row).
      setLiveShift((prev) => (prev ? prev : null));
    } finally {
      if (requestId === detailRequestIdRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [liveAttendance, liveBaAttendance, shiftId]);

  useEffect(() => {
    if (liveAttendance) {
      if (!shiftId) {
        setLoading(false);
        setLiveShift(null);
        setLoadError(
          liveBaAttendance
            ? 'Attendance shift was not found for this Business Admin.'
            : 'Attendance shift was not found for this Business Owner.'
        );
        return;
      }
      setLoading(true);
      void loadLiveShift();
      return;
    }

    const fetchRecord = async () => {
      if (!agentId) {
        setLoading(false);
        return;
      }
      try {
        const found = await adminService.getAttendanceRecordById(
          agentId,
          businessIdScope,
          {
            role: currentUser?.role,
            authSource: currentUser?.authSource,
          }
        );
        setRecord(found);
      } catch (err) {
        console.error('Error fetching attendance record:', err);
      } finally {
        setLoading(false);
      }
    };
    void fetchRecord();
  }, [
    agentId,
    businessIdScope,
    currentUser?.authSource,
    currentUser?.role,
    liveAttendance,
    liveBaAttendance,
    shiftId,
    loadLiveShift,
  ]);

  if (loading) {
    return (
      <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-16 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading attendance details...
        </p>
      </div>
    );
  }

  if (liveAttendance) {
    if (!liveShift) {
      return (
        <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 space-y-4 py-4">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] hover:text-[#0b8296] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Attendance</span>
          </button>
          <div className="bg-white rounded-xl border border-gray-100 p-8 text-center space-y-3">
            <h3 className="text-sm font-bold text-gray-900">
              Attendance Shift Not Found
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              {loadError ||
                'The requested attendance shift could not be found or does not belong to your business.'}
            </p>
            {shiftId && (
              <button
                type="button"
                onClick={() => {
                  setIsRefreshing(true);
                  setLoading(true);
                  void loadLiveShift();
                }}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                />
                Refresh
              </button>
            )}
          </div>
        </div>
      );
    }

    const name =
      liveShift.agentDisplayName?.trim() || liveShift.publicAgentId;

    return (
      <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 space-y-6 pb-12">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Attendance</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRefreshing(true);
              void loadLiveShift();
            }}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>

        <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
          <p>
            {liveBaAttendance
              ? LIVE_BA_ATTENDANCE_HONESTY_NOTICE
              : LIVE_ATTENDANCE_HONESTY_NOTICE}
          </p>
        </div>

        {loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Latest refresh failed ({loadError}). Showing the last loaded shift
              may be stale.
            </p>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-cyan-100 text-[#0D93AA] font-bold text-lg flex items-center justify-center shrink-0 border border-cyan-200">
                {agentDisplayInitials(
                  liveShift.agentDisplayName,
                  liveShift.publicAgentId
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg font-bold text-gray-900">{name}</h1>
                  <LiveAttendanceStatusBadge status={liveShift.status} />
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-gray-500 font-mono">
                  <span>{liveShift.publicAgentId}</span>
                  <span>•</span>
                  <span>{liveShift.shiftId}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs space-y-5">
              <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
                Attendance Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                    Business date
                  </span>
                  <div className="flex items-center gap-1.5 font-semibold text-gray-800 font-mono text-xs">
                    <Calendar className="w-3.5 h-3.5 text-[#0D93AA]" />
                    <span>{liveShift.businessDate}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                    Store / booth
                  </span>
                  <div className="flex items-center gap-1.5 font-semibold text-gray-800 text-xs">
                    <Building2 className="w-3.5 h-3.5 text-[#0D93AA]" />
                    <span>
                      {formatOwnerWorkShiftStoreBoothSnapshot(liveShift)}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                    Start
                  </span>
                  <div className="font-semibold text-gray-900 font-mono text-xs">
                    {formatOwnerWorkShiftClockTime(liveShift.startedAt)}
                  </div>
                  <div className="text-[11px] text-gray-400 mt-1">
                    {formatWithdrawalDate(liveShift.startedAt)}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                    End
                  </span>
                  <div className="font-semibold text-gray-900 font-mono text-xs">
                    {liveShift.endedAt
                      ? formatOwnerWorkShiftClockTime(liveShift.endedAt)
                      : '—'}
                  </div>
                  {liveShift.endedAt && (
                    <div className="text-[11px] text-gray-400 mt-1">
                      {formatWithdrawalDate(liveShift.endedAt)}
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50 sm:col-span-2">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                    Attendance time
                  </span>
                  <div className="font-semibold text-gray-900 text-xs">
                    {formatOwnerWorkShiftAttendanceTime(
                      liveShift.durationMs,
                      liveShift.status
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs space-y-3">
              <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
                About this record
              </h2>
              <p className="text-xs text-gray-600 leading-relaxed">
                {liveShift.statusDescription}
              </p>
            </div>
          </div>
        </div>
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
          <span>Back to Attendance</span>
        </button>
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center">
          <h3 className="text-sm font-bold text-gray-900">
            Attendance Record Not Found
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            The requested attendance record could not be found or does not belong
            to your business centre.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Attendance</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-cyan-100 text-[#0D93AA] font-bold text-lg flex items-center justify-center shrink-0 border border-cyan-200">
              {record.avatarInitials}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-gray-900">
                  {record.agentName}
                </h1>
                <AttendanceBadge status={record.status} />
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
            <AssignmentBadge assignment={record.assignment} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs space-y-5">
            <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
              Attendance Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  Attendance Date
                </span>
                <div className="flex items-center gap-1.5 font-semibold text-gray-800 font-mono text-xs">
                  <Calendar className="w-3.5 h-3.5 text-[#0D93AA]" />
                  <span>{record.date}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Check In Time
                </span>
                <div className="font-semibold text-gray-900 font-mono text-xs">
                  {record.checkInTime || '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Check Out Time
                </span>
                <div className="font-semibold text-gray-900 font-mono text-xs">
                  {record.checkOutTime || '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Checked-In Duration
                </span>
                <div className="font-semibold text-gray-900 text-xs">
                  {record.checkedInDuration ||
                    record.totalHours ||
                    (record.status === 'Checked In' ? 'In Progress' : '—')}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Current Activity
                </span>
                <div className="font-semibold text-gray-900 text-xs">
                  {record.assignment === 'Pickup' ? 'Pickup' : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
              Attendance Events
            </h2>
            <LifecycleTimeline
              events={record.timeline}
              title="Attendance Events"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
