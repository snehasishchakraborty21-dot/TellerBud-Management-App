import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { formatAdminNullableText } from '../../auth/adminNullableDisplay';
import { mapAdminTellerBudEmployeesError } from '../../auth/adminTellerBudEmployees';
import { maskZambianPhoneNumber } from '../../data/mockBusinessData';
import { listAdminTellerBudEmployees } from '../../services/adminTellerBudEmployeesService';
import { CreateTellerBudEmployeeModal } from './CreateTellerBudEmployeeModal';
import type {
  AdminTellerBudEmployeeStatus,
  AdminTellerBudEmployeeView,
} from '../../types/adminTellerBudEmployees';
import { DEFAULT_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE } from '../../types/adminTellerBudEmployees';

type StatusFilter = AdminTellerBudEmployeeStatus | 'ALL';

export function formatAdminTellerBudEmployeeStatus(
  status: AdminTellerBudEmployeeStatus
): string {
  if (status === 'active') return 'Active';
  if (status === 'inactive') return 'Inactive';
  return 'Provisioning';
}

export function formatAdminTellerBudEmployeePhone(
  phoneE164: string | null
): string {
  if (!phoneE164) return formatAdminNullableText(phoneE164);
  return maskZambianPhoneNumber(phoneE164);
}

export function formatAdminTellerBudEmployeeAuthLink(
  authLinked: boolean
): string {
  return authLinked ? 'Auth linked' : 'Auth not linked';
}

export function formatAdminTellerBudEmployeeAssignmentReadiness(
  employee: Pick<AdminTellerBudEmployeeView, 'status' | 'authLinked'>
): string {
  if (employee.status === 'provisioning') {
    return 'Not assignable while provisioning';
  }
  if (employee.status === 'inactive') {
    return 'Not assignable while inactive';
  }
  if (employee.status === 'active' && employee.authLinked) {
    return 'Ready for assignment';
  }
  if (employee.status === 'active') {
    return 'Active, Auth not linked';
  }
  return formatAdminNullableText(null);
}

interface AdminTellerBudEmployeesMonitorProps {
  sessionKey: string;
}

function employeeDetailPath(executiveId: string): string {
  return `/super-admin/people/agents/${encodeURIComponent(executiveId)}`;
}

/**
 * Super Admin TellerBud Employees list.
 * Uses listAdminTellerBudEmployees only. Does not load business agents.
 */
export const AdminTellerBudEmployeesMonitor: React.FC<
  AdminTellerBudEmployeesMonitorProps
> = ({ sessionKey }) => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [employees, setEmployees] = useState<AdminTellerBudEmployeeView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(
    DEFAULT_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE
  );
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    setCreateOpen(false);
  }, [sessionKey]);

  const listRequestIdRef = useRef(0);
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const loadPage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
      keepRows?: boolean;
    }) => {
      const requestId = ++listRequestIdRef.current;
      const sessionAtStart = sessionKeyRef.current;
      setIsLoading(true);
      setLoadError(null);
      if (!opts.keepRows) setEmployees([]);
      try {
        const page = await listAdminTellerBudEmployees({
          pageSize,
          pageToken: opts.pageToken,
          status: statusFilter === 'ALL' ? undefined : statusFilter,
        });
        if (requestId !== listRequestIdRef.current) return;
        if (sessionKeyRef.current !== sessionAtStart) return;
        setEmployees(page.employees);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) setPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return;
        if (sessionKeyRef.current !== sessionAtStart) return;
        setEmployees([]);
        setNextPageToken(null);
        setLoadError(mapAdminTellerBudEmployeesError(err).message);
      } finally {
        if (
          requestId === listRequestIdRef.current &&
          sessionKeyRef.current === sessionAtStart
        ) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [pageSize, statusFilter]
  );

  useEffect(() => {
    listRequestIdRef.current += 1;
    setEmployees([]);
    setNextPageToken(null);
    setPageIndex(0);
    setPageTokenStack([null]);
    setLoadError(null);
    void loadPage({
      pageToken: null,
      pageIndex: 0,
      replaceStack: true,
    });
  }, [loadPage, sessionKey]);

  const handleStatusChange = (next: StatusFilter) => {
    listRequestIdRef.current += 1;
    setStatusFilter(next);
    setEmployees([]);
    setPageIndex(0);
    setPageTokenStack([null]);
    setNextPageToken(null);
    setLoadError(null);
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    void loadPage({
      pageToken: pageTokenStack[pageIndex] ?? null,
      pageIndex,
      keepRows: true,
    });
  };

  const showPagination =
    employees.length > 0 || Boolean(nextPageToken) || pageIndex > 0;

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              TellerBud Employees
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Onboarding employees for Business Owner setup. Active, inactive,
              and provisioning rows are included.
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              Assignment stays on Business Onboarding. Phone numbers are masked.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing || isLoading}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white cursor-pointer"
            >
              Create Employee
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="admin-tellerbud-employees-status"
            >
              Status
            </label>
            <select
              id="admin-tellerbud-employees-status"
              value={statusFilter}
              onChange={(e) =>
                handleStatusChange(e.target.value as StatusFilter)
              }
              aria-label="TellerBud employee status filter"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            >
              <option value="ALL">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="provisioning">Provisioning</option>
            </select>
          </div>
        </div>

        {loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load TellerBud Employees</p>
              <p className="mt-0.5">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="underline font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden flex flex-col">
        <div className="hidden md:block flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead className="sticky top-0 z-10 bg-[#F9FAFB] shadow-[0_1px_0_0_#E5E7EB]">
              <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-2.5 px-3.5">Employee</th>
                <th className="py-2.5 px-3.5">Job title</th>
                <th className="py-2.5 px-3.5">Status</th>
                <th className="py-2.5 px-3.5">Phone</th>
                <th className="py-2.5 px-3.5">Auth link / readiness</th>
                <th className="py-2.5 px-3.5">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading && employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-gray-500">
                    Loading TellerBud Employees…
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-gray-500">
                    TellerBud Employees could not be loaded.
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <h4 className="text-sm font-semibold text-gray-800">
                      No TellerBud Employees
                    </h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                      No employee rows for this filter. Try another status or
                      refresh.
                    </p>
                  </td>
                </tr>
              ) : (
                employees.map((row) => (
                  <tr
                    key={row.executiveId}
                    className="hover:bg-cyan-50/20 cursor-pointer"
                    onClick={() => navigate(employeeDetailPath(row.executiveId))}
                  >
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-gray-900">
                        {row.name}
                      </div>
                      <div className="font-mono text-[11px] text-[#0D93AA]">
                        {row.executiveId}
                      </div>
                    </td>
                    <td className="py-3 px-3.5">
                      {formatAdminNullableText(row.jobTitle)}
                    </td>
                    <td className="py-3 px-3.5">
                      {formatAdminTellerBudEmployeeStatus(row.status)}
                    </td>
                    <td className="py-3 px-3.5 font-mono">
                      {formatAdminTellerBudEmployeePhone(row.phoneE164)}
                    </td>
                    <td className="py-3 px-3.5">
                      <div>{formatAdminTellerBudEmployeeAuthLink(row.authLinked)}</div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        {formatAdminTellerBudEmployeeAssignmentReadiness(row)}
                      </div>
                    </td>
                    <td
                      className="py-3 px-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          navigate(employeeDetailPath(row.executiveId))
                        }
                        className="text-xs font-semibold text-[#0D93AA] cursor-pointer"
                        aria-label={`View ${row.executiveId}`}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="md:hidden flex-1 min-h-0 overflow-auto p-3 space-y-2">
          {isLoading && employees.length === 0 ? (
            <p className="py-12 text-center text-xs text-gray-500">
              Loading TellerBud Employees…
            </p>
          ) : loadError ? (
            <p className="py-12 text-center text-xs text-gray-500">
              TellerBud Employees could not be loaded.
            </p>
          ) : employees.length === 0 ? (
            <div className="py-12 text-center">
              <h4 className="text-sm font-semibold text-gray-800">
                No TellerBud Employees
              </h4>
              <p className="text-xs text-gray-400 mt-1">
                No employee rows for this filter. Try another status or refresh.
              </p>
            </div>
          ) : (
            employees.map((row) => (
              <article
                key={row.executiveId}
                className="border border-gray-200 rounded-lg p-3 text-xs cursor-pointer"
                onClick={() => navigate(employeeDetailPath(row.executiveId))}
              >
                <div className="font-semibold text-gray-900">{row.name}</div>
                <div className="font-mono text-[11px] text-[#0D93AA]">
                  {row.executiveId}
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                  <dt className="text-gray-400">Job title</dt>
                  <dd>{formatAdminNullableText(row.jobTitle)}</dd>
                  <dt className="text-gray-400">Status</dt>
                  <dd>{formatAdminTellerBudEmployeeStatus(row.status)}</dd>
                  <dt className="text-gray-400">Phone</dt>
                  <dd className="font-mono">
                    {formatAdminTellerBudEmployeePhone(row.phoneE164)}
                  </dd>
                  <dt className="text-gray-400">Auth link</dt>
                  <dd>{formatAdminTellerBudEmployeeAuthLink(row.authLinked)}</dd>
                  <dt className="text-gray-400">Readiness</dt>
                  <dd>
                    {formatAdminTellerBudEmployeeAssignmentReadiness(row)}
                  </dd>
                </dl>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(employeeDetailPath(row.executiveId));
                  }}
                  className="mt-2 text-xs font-semibold text-[#0D93AA] cursor-pointer"
                  aria-label={`View ${row.executiveId}`}
                >
                  View
                </button>
              </article>
            ))
          )}
        </div>

        {showPagination && (
          <div className="shrink-0 border-t border-gray-200 px-3 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
            <div className="flex items-center gap-3">
              <span>
                Showing{' '}
                <strong className="text-gray-800">{employees.length}</strong> on
                this page
                {nextPageToken ? ' (more available)' : ''}
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  listRequestIdRef.current += 1;
                  setPageSize(Number(e.target.value));
                  setEmployees([]);
                  setPageIndex(0);
                  setPageTokenStack([null]);
                  setNextPageToken(null);
                }}
                aria-label="Rows per page"
                className="px-2 py-1 border border-gray-200 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pageIndex <= 0 || isLoading}
                onClick={() => {
                  const prev = pageIndex - 1;
                  void loadPage({
                    pageToken: pageTokenStack[prev] ?? null,
                    pageIndex: prev,
                  });
                }}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <span className="px-2 font-semibold text-gray-700">
                Page {pageIndex + 1}
              </span>
              <button
                type="button"
                disabled={!nextPageToken || isLoading}
                onClick={() => {
                  const next = pageIndex + 1;
                  setPageTokenStack((prev) => {
                    const stack = prev.slice(0, pageIndex + 1);
                    stack.push(nextPageToken);
                    return stack;
                  });
                  void loadPage({
                    pageToken: nextPageToken,
                    pageIndex: next,
                  });
                }}
                className="px-2.5 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
      <CreateTellerBudEmployeeModal
        isOpen={createOpen}
        sessionKey={sessionKey}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          void loadPage({
            pageToken: null,
            pageIndex: 0,
            replaceStack: true,
            keepRows: true,
          });
        }}
      />
    </div>
  );
};
