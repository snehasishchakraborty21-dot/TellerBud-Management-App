import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { AlertCircle, ChevronLeft, ChevronRight, CalendarCheck, FileCheck2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBusinessOwnerDate } from '../context/BusinessOwnerDateContext';
import {
  LIVE_ATTENDANCE_HONESTY_NOTICE,
  mapBusinessOwnerAgentWorkShiftError,
  summarizeLiveAttendanceShifts,
} from '../auth/businessOwnerAgentWorkShift';
import {
  LIVE_BA_ATTENDANCE_HONESTY_NOTICE,
  mapBusinessAdminAgentWorkShiftError,
} from '../auth/businessAdminAgentWorkShift';
import { isLiveFirebaseBusinessAdminSession } from '../auth/liveOwnerSession';
import { adminService } from '../services/mockAdminService';
import {
  listAllBusinessOwnerAgentWorkShifts,
  listBusinessOwnerAgentWorkShiftsPage,
} from '../services/businessOwnerAgentWorkShiftService';
import {
  listAllBusinessAdminAgentWorkShifts,
  listBusinessAdminAgentWorkShiftsPage,
} from '../services/businessAdminAgentWorkShiftService';
import {
  AttendanceRecord,
  AttendanceMetrics,
  AttendanceFilters,
  EndOfDayRecord,
  EndOfDayMetrics,
  EndOfDayFilters,
} from '../types/attendance';
import type {
  AgentWorkShiftStatus,
  BusinessOwnerAgentWorkShiftView,
  LiveAttendanceShiftMetrics,
} from '../types/businessOwnerAgentWorkShift';
import {
  AGENT_PUBLIC_ID_PATTERN,
  DEFAULT_OWNER_WORK_SHIFT_PAGE_SIZE,
} from '../types/businessOwnerAgentWorkShift';
import { TODAY_DATE } from '../data/mockAttendanceData';
import { toDisplayDate } from '../utils/dateUtils';
import { AttendanceMetricCards } from '../components/attendance/AttendanceMetricCards';
import { EndOfDayMetricCards } from '../components/attendance/EndOfDayMetricCards';
import { AttendanceFilterBar } from '../components/attendance/AttendanceFilterBar';
import { EndOfDayFilterBar } from '../components/attendance/EndOfDayFilterBar';
import { AttendanceTable } from '../components/attendance/AttendanceTable';
import { EndOfDayTable } from '../components/attendance/EndOfDayTable';
import {
  LiveAttendanceFilterBar,
  type LiveAttendanceFilters,
} from '../components/attendance/LiveAttendanceFilterBar';
import { LiveAttendanceMetricCards } from '../components/attendance/LiveAttendanceMetricCards';
import { LiveAttendanceTable } from '../components/attendance/LiveAttendanceTable';
import { LiveBusinessAdminEndOfDayPanel } from '../components/attendance/LiveBusinessAdminEndOfDayPanel';
import { LiveBusinessAdminEndOfDayDeclarationPanel } from '../components/attendance/LiveBusinessAdminEndOfDayDeclarationPanel';
import { LiveBusinessOwnerEndOfDayPanel } from '../components/attendance/LiveBusinessOwnerEndOfDayPanel';
import { LiveBusinessOwnerEndOfDayDeclarationPanel } from '../components/attendance/LiveBusinessOwnerEndOfDayDeclarationPanel';
import { exportAttendanceToCsv, exportEndOfDayToCsv } from '../utils/attendanceExport';

const EMPTY_LIVE_METRICS: LiveAttendanceShiftMetrics = {
  totalShifts: 0,
  attendanceOpen: 0,
  attendanceEnded: 0,
};

export const AttendanceEndOfDayPage: React.FC = () => {
  return <AttendanceEndOfDayPageBody />;
};

const AttendanceEndOfDayPageBody: React.FC = () => {
  const { currentUser } = useAuth();
  const { selectedDate } = useBusinessOwnerDate();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const liveOwnerAttendance =
    currentUser?.role === 'business_owner' &&
    currentUser.authSource === 'firebase';
  const liveBaAttendance = isLiveFirebaseBusinessAdminSession(currentUser);
  const liveAttendance = liveOwnerAttendance || liveBaAttendance;

  const currentHeaderDate = toDisplayDate(selectedDate) || TODAY_DATE;

  // Demo-only business scope. Live callables never send businessId.
  const businessIdScope = currentUser?.businessId || 'BIZ-LUS-001';

  const tabParam = searchParams.get('tab')?.toLowerCase();
  const initialTab =
    tabParam === 'eod' || tabParam === 'end-of-day' ? 'End-of-Day' : 'Attendance';
  const [activeTab, setActiveTab] = useState<'Attendance' | 'End-of-Day'>(initialTab);

  const attendanceScrollRef = useRef<HTMLDivElement>(null);
  const eodScrollRef = useRef<HTMLDivElement>(null);
  const liveListRequestIdRef = useRef(0);
  const liveMetricsRequestIdRef = useRef(0);

  useEffect(() => {
    if (tabParam === 'eod' || tabParam === 'end-of-day') {
      setActiveTab('End-of-Day');
    } else if (tabParam === 'attendance') {
      setActiveTab('Attendance');
    }
  }, [tabParam]);

  const handleTabSelect = (tab: 'Attendance' | 'End-of-Day') => {
    setActiveTab(tab);
    const newParams = new URLSearchParams(searchParams);
    if (tab === 'End-of-Day') {
      newParams.set('tab', 'eod');
    } else {
      newParams.delete('tab');
    }
    setSearchParams(newParams);
  };

  const [dateRange, setDateRange] = useState<{ dateFrom?: string; dateTo?: string }>({
    dateFrom: currentHeaderDate,
    dateTo: currentHeaderDate,
  });

  const lastHeaderDateRef = useRef<string>(selectedDate);

  // =========================================================================
  // Demo Attendance Tab State
  // =========================================================================
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [attendanceMetrics, setAttendanceMetrics] = useState<AttendanceMetrics>({
    totalAgents: 8,
    checkedIn: 6,
    checkedOut: 0,
    notCheckedIn: 1,
    noAttendanceRecord: 1,
  });
  const [attendanceFilters, setAttendanceFilters] = useState<AttendanceFilters>({
    dateFrom: currentHeaderDate,
    dateTo: currentHeaderDate,
    date: currentHeaderDate,
    status: 'ALL',
    assignment: 'ALL',
  });
  const [isAttendanceLoading, setIsAttendanceLoading] = useState<boolean>(true);
  const [isAttendanceRefreshing, setIsAttendanceRefreshing] = useState<boolean>(false);
  const [attendancePage, setAttendancePage] = useState<number>(1);
  const [attendancePageSize, setAttendancePageSize] = useState<number>(10);

  // =========================================================================
  // Live Attendance State
  // =========================================================================
  const [liveFilters, setLiveFilters] = useState<LiveAttendanceFilters>({
    businessDate: selectedDate,
    agentPublicId: '',
    status: 'ALL',
  });
  const [liveShifts, setLiveShifts] = useState<BusinessOwnerAgentWorkShiftView[]>([]);
  const [liveMetrics, setLiveMetrics] =
    useState<LiveAttendanceShiftMetrics>(EMPTY_LIVE_METRICS);
  const [liveMetricsComplete, setLiveMetricsComplete] = useState(false);
  const [isLiveMetricsLoading, setIsLiveMetricsLoading] = useState(false);
  const [liveLoadError, setLiveLoadError] = useState<string | null>(null);
  const [livePageTokenStack, setLivePageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [liveNextPageToken, setLiveNextPageToken] = useState<string | null>(null);
  const [livePageIndex, setLivePageIndex] = useState(0);
  const [livePageSize, setLivePageSize] = useState(DEFAULT_OWNER_WORK_SHIFT_PAGE_SIZE);

  // =========================================================================
  // Demo End-of-Day Tab State
  // =========================================================================
  const [eodRecords, setEodRecords] = useState<EndOfDayRecord[]>([]);
  const [eodMetrics, setEodMetrics] = useState<EndOfDayMetrics>({
    totalAgents: 8,
    pendingSubmission: 4,
    pendingReview: 2,
    reconciled: 1,
    exceptions: 1,
  });
  const [eodFilters, setEodFilters] = useState<EndOfDayFilters>({
    dateFrom: currentHeaderDate,
    dateTo: currentHeaderDate,
    businessDate: currentHeaderDate,
    status: 'ALL',
    availability: 'ALL',
  });
  const [isEodLoading, setIsEodLoading] = useState<boolean>(true);
  const [isEodRefreshing, setIsEodRefreshing] = useState<boolean>(false);
  const [eodPage, setEodPage] = useState<number>(1);
  const [eodPageSize, setEodPageSize] = useState<number>(10);

  // Clear demo rows/cursors and ignore in-flight list work when live session
  // or BA/Owner boundary changes (no demo flash on local→Firebase BA).
  useEffect(() => {
    liveListRequestIdRef.current += 1;
    liveMetricsRequestIdRef.current += 1;
    setLiveShifts([]);
    setLiveNextPageToken(null);
    setLivePageIndex(0);
    setLivePageTokenStack([null]);
    setLiveLoadError(null);
    setLiveMetrics(EMPTY_LIVE_METRICS);
    setLiveMetricsComplete(false);
    if (liveAttendance) {
      setAttendanceRecords([]);
      setAttendanceMetrics({
        totalAgents: 0,
        checkedIn: 0,
        checkedOut: 0,
        notCheckedIn: 0,
        noAttendanceRecord: 0,
      });
      setEodRecords([]);
      setEodMetrics({
        totalAgents: 0,
        pendingSubmission: 0,
        pendingReview: 0,
        reconciled: 0,
        exceptions: 0,
      });
      setIsAttendanceLoading(true);
    }
  }, [
    liveAttendance,
    liveBaAttendance,
    currentUser?.role,
    currentUser?.authSource,
    currentUser?.businessId,
  ]);

  useEffect(() => {
    if (selectedDate !== lastHeaderDateRef.current) {
      lastHeaderDateRef.current = selectedDate;
      const newDisplayDate = toDisplayDate(selectedDate) || TODAY_DATE;
      setDateRange({ dateFrom: newDisplayDate, dateTo: newDisplayDate });
      setAttendanceFilters((prev) => ({
        ...prev,
        dateFrom: newDisplayDate,
        dateTo: newDisplayDate,
        date: newDisplayDate,
      }));
      setEodFilters((prev) => ({
        ...prev,
        dateFrom: newDisplayDate,
        dateTo: newDisplayDate,
        businessDate: newDisplayDate,
      }));
      setAttendancePage(1);
      setEodPage(1);
      if (liveAttendance) {
        setLiveFilters((prev) => ({
          ...prev,
          businessDate: selectedDate,
        }));
      }
    }
  }, [selectedDate, liveAttendance]);

  const liveListInput = useMemo(() => {
    const agentTrimmed = liveFilters.agentPublicId.trim();
    const agentIdInvalid = Boolean(
      agentTrimmed && !AGENT_PUBLIC_ID_PATTERN.test(agentTrimmed)
    );
    return {
      businessDate: liveFilters.businessDate || null,
      agentPublicId:
        agentTrimmed && AGENT_PUBLIC_ID_PATTERN.test(agentTrimmed)
          ? agentTrimmed
          : null,
      status:
        liveFilters.status === 'ALL'
          ? null
          : (liveFilters.status as AgentWorkShiftStatus),
      pageSize: livePageSize,
      agentIdInvalid,
    };
  }, [liveFilters, livePageSize]);

  const loadLiveAttendancePage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
    }) => {
      if (!liveAttendance) return;
      const requestId = ++liveListRequestIdRef.current;
      setIsAttendanceLoading(true);
      setLiveLoadError(null);

      if (liveListInput.agentIdInvalid) {
        if (requestId !== liveListRequestIdRef.current) return;
        setLiveShifts([]);
        setLiveNextPageToken(null);
        setLivePageIndex(0);
        setLivePageTokenStack([null]);
        setIsAttendanceLoading(false);
        setIsAttendanceRefreshing(false);
        setLiveLoadError('Agent public ID must be TB-AGT-######.');
        return;
      }

      try {
        const listInput = {
          businessDate: liveListInput.businessDate,
          agentPublicId: liveListInput.agentPublicId,
          status: liveListInput.status,
          pageSize: liveListInput.pageSize,
          pageToken: opts.pageToken,
        };
        const page = liveBaAttendance
          ? await listBusinessAdminAgentWorkShiftsPage(listInput)
          : await listBusinessOwnerAgentWorkShiftsPage(listInput);
        if (requestId !== liveListRequestIdRef.current) return;
        setLiveShifts(page.shifts);
        setLiveNextPageToken(page.nextPageToken);
        setLivePageIndex(opts.pageIndex);
        if (opts.replaceStack) {
          setLivePageTokenStack([opts.pageToken]);
        }
      } catch (err) {
        if (requestId !== liveListRequestIdRef.current) return;
        setLiveShifts([]);
        setLiveNextPageToken(null);
        setLiveLoadError(
          liveBaAttendance
            ? mapBusinessAdminAgentWorkShiftError(err).message
            : mapBusinessOwnerAgentWorkShiftError(err).message
        );
      } finally {
        if (requestId === liveListRequestIdRef.current) {
          setIsAttendanceLoading(false);
          setIsAttendanceRefreshing(false);
        }
      }
    },
    [liveAttendance, liveBaAttendance, liveListInput]
  );

  const loadLiveMetrics = useCallback(async () => {
    if (!liveAttendance) return;
    const requestId = ++liveMetricsRequestIdRef.current;
    setIsLiveMetricsLoading(true);
    setLiveMetricsComplete(false);
    if (liveListInput.agentIdInvalid) {
      setLiveMetrics(EMPTY_LIVE_METRICS);
      setLiveMetricsComplete(true);
      setIsLiveMetricsLoading(false);
      return;
    }
    try {
      const filterInput = {
        businessDate: liveListInput.businessDate,
        agentPublicId: liveListInput.agentPublicId,
        status: liveListInput.status,
      };
      const all = liveBaAttendance
        ? await listAllBusinessAdminAgentWorkShifts(filterInput)
        : await listAllBusinessOwnerAgentWorkShifts(filterInput);
      if (requestId !== liveMetricsRequestIdRef.current) return;
      setLiveMetrics(summarizeLiveAttendanceShifts(all));
      setLiveMetricsComplete(true);
    } catch {
      if (requestId !== liveMetricsRequestIdRef.current) return;
      setLiveMetrics(EMPTY_LIVE_METRICS);
      setLiveMetricsComplete(false);
    } finally {
      if (requestId === liveMetricsRequestIdRef.current) {
        setIsLiveMetricsLoading(false);
      }
    }
  }, [liveAttendance, liveBaAttendance, liveListInput]);

  useEffect(() => {
    if (!liveAttendance) return;
    void loadLiveAttendancePage({
      pageToken: null,
      pageIndex: 0,
      replaceStack: true,
    });
    void loadLiveMetrics();
  }, [
    liveAttendance,
    liveBaAttendance,
    liveListInput,
    loadLiveAttendancePage,
    loadLiveMetrics,
    currentUser?.role,
    currentUser?.authSource,
    currentUser?.businessId,
  ]);

  const loadAttendance = async () => {
    if (liveAttendance) return;
    try {
      const res = await adminService.getAttendanceRecords(
        attendanceFilters,
        businessIdScope,
        {
          role: currentUser?.role,
          authSource: currentUser?.authSource,
        }
      );
      setAttendanceRecords(res.items);
      setAttendanceMetrics(res.metrics);
    } catch (err) {
      console.error('Failed to load attendance records:', err);
    } finally {
      setIsAttendanceLoading(false);
      setIsAttendanceRefreshing(false);
    }
  };

  useEffect(() => {
    if (liveAttendance) return;
    loadAttendance();
  }, [businessIdScope, attendanceFilters, liveAttendance]);

  const handleRefreshAttendance = () => {
    setIsAttendanceRefreshing(true);
    if (liveAttendance) {
      void loadLiveAttendancePage({
        pageToken: livePageTokenStack[livePageIndex] ?? null,
        pageIndex: livePageIndex,
      });
      void loadLiveMetrics();
      return;
    }
    loadAttendance();
  };

  const handleLiveFilterChange = (next: LiveAttendanceFilters) => {
    setLiveFilters(next);
    setLivePageIndex(0);
    setLivePageTokenStack([null]);
    setLiveNextPageToken(null);
  };

  const handleAttendanceFilterChange = (newFilters: AttendanceFilters) => {
    setAttendanceFilters(newFilters);
    if (newFilters.dateFrom !== dateRange.dateFrom || newFilters.dateTo !== dateRange.dateTo) {
      setDateRange({ dateFrom: newFilters.dateFrom, dateTo: newFilters.dateTo });
      setEodFilters((prev) => ({
        ...prev,
        dateFrom: newFilters.dateFrom,
        dateTo: newFilters.dateTo,
        businessDate: newFilters.dateFrom,
      }));
    }
    setAttendancePage(1);
  };

  const handleClearAttendanceDateRange = () => {
    setDateRange({ dateFrom: undefined, dateTo: undefined });
    setAttendanceFilters((prev) => ({
      ...prev,
      dateFrom: undefined,
      dateTo: undefined,
      date: undefined,
    }));
    setEodFilters((prev) => ({
      ...prev,
      dateFrom: undefined,
      dateTo: undefined,
      businessDate: undefined,
    }));
    setAttendancePage(1);
  };

  const handleExportAttendance = () => {
    if (liveAttendance || attendanceRecords.length === 0) return;
    exportAttendanceToCsv(
      attendanceRecords,
      attendanceFilters.dateFrom,
      attendanceFilters.dateTo,
      {
        role: currentUser?.role,
        authSource: currentUser?.authSource,
      }
    );
  };

  const loadEndOfDay = async () => {
    if (liveAttendance) {
      setEodRecords([]);
      setEodMetrics({
        totalAgents: 0,
        pendingSubmission: 0,
        pendingReview: 0,
        reconciled: 0,
        exceptions: 0,
      });
      setIsEodLoading(false);
      setIsEodRefreshing(false);
      return;
    }
    try {
      const res = await adminService.getEndOfDayRecords(eodFilters, businessIdScope, {
        role: currentUser?.role,
        authSource: currentUser?.authSource,
      });
      setEodRecords(res.items);
      setEodMetrics(res.metrics);
    } catch (err) {
      console.error('Failed to load End-of-Day records:', err);
    } finally {
      setIsEodLoading(false);
      setIsEodRefreshing(false);
    }
  };

  useEffect(() => {
    loadEndOfDay();
  }, [businessIdScope, eodFilters, liveAttendance]);

  const handleRefreshEndOfDay = () => {
    if (liveAttendance) return;
    setIsEodRefreshing(true);
    loadEndOfDay();
  };

  const handleEodFilterChange = (newFilters: EndOfDayFilters) => {
    if (liveAttendance) return;
    setEodFilters(newFilters);
    if (newFilters.dateFrom !== dateRange.dateFrom || newFilters.dateTo !== dateRange.dateTo) {
      setDateRange({ dateFrom: newFilters.dateFrom, dateTo: newFilters.dateTo });
      setAttendanceFilters((prev) => ({
        ...prev,
        dateFrom: newFilters.dateFrom,
        dateTo: newFilters.dateTo,
        date: newFilters.dateFrom,
      }));
    }
    setEodPage(1);
  };

  const handleClearEodDateRange = () => {
    if (liveAttendance) return;
    setDateRange({ dateFrom: undefined, dateTo: undefined });
    setAttendanceFilters((prev) => ({
      ...prev,
      dateFrom: undefined,
      dateTo: undefined,
      date: undefined,
    }));
    setEodFilters((prev) => ({
      ...prev,
      dateFrom: undefined,
      dateTo: undefined,
      businessDate: undefined,
    }));
    setEodPage(1);
  };

  const handleExportEndOfDay = () => {
    if (liveAttendance || eodRecords.length === 0) return;
    exportEndOfDayToCsv(
      eodRecords,
      eodFilters.dateFrom,
      eodFilters.dateTo,
      {
        role: currentUser?.role,
        authSource: currentUser?.authSource,
      }
    );
  };

  const paginatedAttendance = attendanceRecords.slice(
    (attendancePage - 1) * attendancePageSize,
    attendancePage * attendancePageSize
  );
  const totalAttendancePages = Math.ceil(attendanceRecords.length / attendancePageSize) || 1;

  const paginatedEod = eodRecords.slice(
    (eodPage - 1) * eodPageSize,
    eodPage * eodPageSize
  );
  const totalEodPages = Math.ceil(eodRecords.length / eodPageSize) || 1;

  const liveTabCount = liveMetricsComplete
    ? liveMetrics.totalShifts
    : liveShifts.length;

  const handleLivePrevious = () => {
    if (livePageIndex <= 0) return;
    const prevIndex = livePageIndex - 1;
    const token = livePageTokenStack[prevIndex] ?? null;
    void loadLiveAttendancePage({ pageToken: token, pageIndex: prevIndex });
  };

  const handleLiveNext = () => {
    if (!liveNextPageToken) return;
    const nextIndex = livePageIndex + 1;
    setLivePageTokenStack((prev) => {
      const next = prev.slice(0, livePageIndex + 1);
      next.push(liveNextPageToken);
      return next;
    });
    void loadLiveAttendancePage({
      pageToken: liveNextPageToken,
      pageIndex: nextIndex,
    });
  };

  return (
    <div className="attendance-page h-full flex flex-col min-h-0 p-3 sm:p-4 lg:p-5 gap-3 sm:gap-4 overflow-hidden">
      <div className="attendance-fixed-content shrink-0 bg-[#FAFAFA] z-10 flex flex-col gap-3 sm:gap-4">
        {liveAttendance && !(liveBaAttendance && activeTab === 'End-of-Day') && (
          <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
            <p>
              {liveBaAttendance
                ? LIVE_BA_ATTENDANCE_HONESTY_NOTICE
                : LIVE_ATTENDANCE_HONESTY_NOTICE}
            </p>
          </div>
        )}

        {liveAttendance && liveLoadError && activeTab === 'Attendance' && (
          <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load attendance shifts</p>
              <p className="mt-0.5">{liveLoadError}</p>
            </div>
            <button
              type="button"
              onClick={handleRefreshAttendance}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <div className="flex items-center justify-start">
          <div className="inline-flex items-center p-1 bg-gray-200/70 rounded-xl border border-gray-200 shadow-2xs">
            <button
              type="button"
              onClick={() => handleTabSelect('Attendance')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'Attendance'
                  ? 'bg-white text-[#0D93AA] shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100/60'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Attendance</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'Attendance'
                    ? 'bg-cyan-50 text-[#0D93AA]'
                    : 'bg-gray-300/70 text-gray-700'
                }`}
              >
                {liveAttendance
                  ? `${liveTabCount}${liveMetricsComplete ? '' : liveNextPageToken ? '+' : ''}`
                  : attendanceMetrics.totalAgents}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabSelect('End-of-Day')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'End-of-Day'
                  ? 'bg-white text-[#0D93AA] shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100/60'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
              <span>End-of-Day</span>
              {!liveAttendance && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    activeTab === 'End-of-Day'
                      ? 'bg-cyan-50 text-[#0D93AA]'
                      : 'bg-gray-300/70 text-gray-700'
                  }`}
                >
                  {eodMetrics.pendingReview > 0 ? eodMetrics.pendingReview : eodMetrics.totalAgents}
                </span>
              )}
            </button>
          </div>
        </div>

        {activeTab === 'Attendance' && (
          <>
            {liveAttendance ? (
              <>
                <LiveAttendanceMetricCards
                  metrics={liveMetrics}
                  countsComplete={liveMetricsComplete}
                  isLoading={isLiveMetricsLoading}
                />
                <LiveAttendanceFilterBar
                  filters={liveFilters}
                  onFilterChange={handleLiveFilterChange}
                  onRefresh={handleRefreshAttendance}
                  isRefreshing={isAttendanceRefreshing}
                />
              </>
            ) : (
              <>
                <AttendanceMetricCards metrics={attendanceMetrics} />
                <AttendanceFilterBar
                  filters={attendanceFilters}
                  onFilterChange={handleAttendanceFilterChange}
                  onExport={handleExportAttendance}
                  onClearDateRange={handleClearAttendanceDateRange}
                  onRefresh={handleRefreshAttendance}
                  isRefreshing={isAttendanceRefreshing}
                  isExportDisabled={attendanceRecords.length === 0}
                />
              </>
            )}
          </>
        )}

        {activeTab === 'End-of-Day' && !liveAttendance && (
          <>
            <EndOfDayMetricCards metrics={eodMetrics} />
            <EndOfDayFilterBar
              filters={eodFilters}
              onFilterChange={handleEodFilterChange}
              onExport={handleExportEndOfDay}
              onClearDateRange={handleClearEodDateRange}
              onRefresh={handleRefreshEndOfDay}
              isRefreshing={isEodRefreshing}
              isExportDisabled={eodRecords.length === 0}
            />
          </>
        )}
      </div>

      <div className="attendance-table flex-1 min-h-0 flex flex-col bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        {activeTab === 'Attendance' ? (
          liveAttendance ? (
            <>
              <LiveAttendanceTable
                shifts={liveShifts}
                isLoading={isAttendanceLoading}
                onView={(shift) => {
                  navigate(
                    `/business-owner/attendance-end-of-day/attendance/shift/${encodeURIComponent(shift.shiftId)}`
                  );
                }}
                containerRef={attendanceScrollRef}
              />

              {(liveShifts.length > 0 || liveNextPageToken || livePageIndex > 0) && (
                <div className="shrink-0 border-t border-gray-200 bg-white px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
                  <div className="flex items-center gap-4">
                    <span>
                      Showing{' '}
                      <strong className="text-gray-800">{liveShifts.length}</strong>{' '}
                      on this page
                      {liveNextPageToken ? ' (more available)' : ''}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-gray-400">Rows:</span>
                      <select
                        value={livePageSize}
                        onChange={(e) => {
                          setLivePageSize(Number(e.target.value));
                          setLivePageIndex(0);
                          setLivePageTokenStack([null]);
                          setLiveNextPageToken(null);
                        }}
                        aria-label="Attendance rows per page"
                        className="px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleLivePrevious}
                      disabled={livePageIndex <= 0 || isAttendanceLoading}
                      className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Previous</span>
                    </button>
                    <span className="px-2 font-semibold text-gray-700">
                      Page {livePageIndex + 1}
                    </span>
                    <button
                      type="button"
                      onClick={handleLiveNext}
                      disabled={!liveNextPageToken || isAttendanceLoading}
                      className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <AttendanceTable
                records={paginatedAttendance}
                isLoading={isAttendanceLoading}
                onView={(record) => {
                  navigate(`/business-owner/attendance-end-of-day/attendance/${record.agentId}/${encodeURIComponent(record.date || currentHeaderDate)}`);
                }}
                containerRef={attendanceScrollRef}
              />

              {attendanceRecords.length > 0 && (
                <div className="shrink-0 border-t border-gray-200 bg-white px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
                  <div className="flex items-center gap-4">
                    <span>
                      Showing{' '}
                      <strong className="text-gray-800">
                        {(attendancePage - 1) * attendancePageSize + 1}
                      </strong>{' '}
                      to{' '}
                      <strong className="text-gray-800">
                        {Math.min(attendancePage * attendancePageSize, attendanceRecords.length)}
                      </strong>{' '}
                      of <strong className="text-gray-800">{attendanceRecords.length}</strong> records
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span className="text-gray-400">Rows:</span>
                      <select
                        value={attendancePageSize}
                        onChange={(e) => {
                          setAttendancePageSize(Number(e.target.value));
                          setAttendancePage(1);
                        }}
                        aria-label="Attendance rows per page"
                        className="px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
                      >
                        <option value={8}>8</option>
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAttendancePage((p) => Math.max(1, p - 1))}
                      disabled={attendancePage <= 1}
                      className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Previous</span>
                    </button>

                    <div className="flex items-center gap-1 px-1">
                      {Array.from({ length: totalAttendancePages }, (_, i) => i + 1).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setAttendancePage(p)}
                          className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            attendancePage === p
                              ? 'bg-[#0D93AA] text-white'
                              : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setAttendancePage((p) => Math.min(totalAttendancePages, p + 1))}
                      disabled={attendancePage >= totalAttendancePages}
                      className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )
        ) : liveBaAttendance ? (
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <LiveBusinessAdminEndOfDayPanel
              businessDate={selectedDate}
              onView={(closure) => {
                navigate(
                  `/business-owner/attendance-end-of-day/end-of-day/${encodeURIComponent(closure.closureId)}`
                );
              }}
              onViewDeclaration={(closure) => {
                navigate(
                  `/business-owner/attendance-end-of-day/declarations/${encodeURIComponent(closure.closureId)}`
                );
              }}
            />
            <LiveBusinessAdminEndOfDayDeclarationPanel
              businessDate={selectedDate}
              onView={(declaration) => {
                navigate(
                  `/business-owner/attendance-end-of-day/declarations/${encodeURIComponent(declaration.shiftId)}`
                );
              }}
            />
          </div>
        ) : liveOwnerAttendance ? (
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <LiveBusinessOwnerEndOfDayPanel
              businessDate={selectedDate}
              onView={(shift) => {
                navigate(
                  `/business-owner/attendance-end-of-day/end-of-day/${encodeURIComponent(shift.shiftId)}`
                );
              }}
              onViewDeclaration={(shift) => {
                navigate(
                  `/business-owner/attendance-end-of-day/declarations/${encodeURIComponent(shift.shiftId)}`
                );
              }}
            />
            <LiveBusinessOwnerEndOfDayDeclarationPanel
              businessDate={selectedDate}
              onView={(declaration) => {
                navigate(
                  `/business-owner/attendance-end-of-day/declarations/${encodeURIComponent(declaration.shiftId)}`
                );
              }}
            />
          </div>
        ) : (
          <>
            <EndOfDayTable
              records={paginatedEod}
              isLoading={isEodLoading}
              onView={(record) => {
                navigate(`/business-owner/attendance-end-of-day/end-of-day/${record.reference}`);
              }}
              containerRef={eodScrollRef}
            />

            {eodRecords.length > 0 && (
              <div className="shrink-0 border-t border-gray-200 bg-white px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
                <div className="flex items-center gap-4">
                  <span>
                    Showing{' '}
                    <strong className="text-gray-800">
                      {(eodPage - 1) * eodPageSize + 1}
                    </strong>{' '}
                    to{' '}
                    <strong className="text-gray-800">
                      {Math.min(eodPage * eodPageSize, eodRecords.length)}
                    </strong>{' '}
                    of <strong className="text-gray-800">{eodRecords.length}</strong> records
                  </span>

                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-400">Rows:</span>
                    <select
                      value={eodPageSize}
                      onChange={(e) => {
                        setEodPageSize(Number(e.target.value));
                        setEodPage(1);
                      }}
                      aria-label="End-of-day rows per page"
                      className="px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
                    >
                      <option value={8}>8</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEodPage((p) => Math.max(1, p - 1))}
                    disabled={eodPage <= 1}
                    className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>

                  <div className="flex items-center gap-1 px-1">
                    {Array.from({ length: totalEodPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setEodPage(p)}
                        className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          eodPage === p
                            ? 'bg-[#0D93AA] text-white'
                            : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setEodPage((p) => Math.min(totalEodPages, p + 1))}
                    disabled={eodPage >= totalEodPages}
                    className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
