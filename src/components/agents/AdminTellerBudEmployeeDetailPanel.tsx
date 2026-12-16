import React from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { formatAdminNullableText } from '../../auth/adminNullableDisplay';
import type {
  AdminTellerBudEmployeeHistoryEvent,
  AdminTellerBudEmployeeView,
} from '../../types/adminTellerBudEmployees';
import {
  formatAdminTellerBudEmployeeAssignmentReadiness,
  formatAdminTellerBudEmployeeAuthLink,
  formatAdminTellerBudEmployeePhone,
  formatAdminTellerBudEmployeeStatus,
} from './AdminTellerBudEmployeesMonitor';

interface AdminTellerBudEmployeeDetailPanelProps {
  employee: AdminTellerBudEmployeeView | null;
  loading?: boolean;
  error?: string | null;
  notFound?: boolean;
  onBack: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  history: AdminTellerBudEmployeeHistoryEvent[];
  historyLoading?: boolean;
  historyError?: string | null;
  historyPageIndex: number;
  historyNextPageToken: string | null;
  onHistoryRetry?: () => void;
  onHistoryPrevious?: () => void;
  onHistoryNext?: () => void;
  statusMessage?: string | null;
  statusError?: string | null;
  statusBusy?: boolean;
  onDeactivate?: () => void;
  onReactivate?: () => void;
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
      <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
        {label}
      </span>
      <div className="text-xs font-semibold text-gray-900">{children}</div>
    </div>
  );
}

function historyActionLabel(action: string): string {
  if (action === 'employee_created') return 'Created';
  if (action === 'employee_deactivated') return 'Deactivated';
  if (action === 'employee_reactivated') return 'Reactivated';
  return action;
}

export const AdminTellerBudEmployeeDetailPanel: React.FC<
  AdminTellerBudEmployeeDetailPanelProps
> = ({
  employee,
  loading = false,
  error = null,
  notFound = false,
  onBack,
  onRefresh,
  isRefreshing = false,
  history,
  historyLoading = false,
  historyError = null,
  historyPageIndex,
  historyNextPageToken,
  onHistoryRetry,
  onHistoryPrevious,
  onHistoryNext,
  statusMessage = null,
  statusError = null,
  statusBusy = false,
  onDeactivate,
  onReactivate,
}) => {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading TellerBud Employee details…
        </p>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to TellerBud Employees
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">
            {notFound
              ? 'TellerBud Employee not found'
              : 'TellerBud Employee unavailable'}
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This TellerBud Employee was not found. A similarly named employee is never substituted.'}
          </p>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  const readiness = formatAdminTellerBudEmployeeAssignmentReadiness(employee);
  const assignable =
    employee.status === 'active' && employee.authLinked === true;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to TellerBud Employees
        </button>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        )}
      </div>

      <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
        <p>
          Read-only TellerBud Employee profile. Assignment stays on Business
          Onboarding. Phone numbers are masked.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Latest refresh failed ({error}). Showing the last loaded employee
            may be stale.
          </p>
        </div>
      )}

      {(employee.status === 'inactive' ||
        employee.status === 'provisioning') && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            {employee.status === 'inactive'
              ? 'This employee is inactive and is not assignable.'
              : 'This employee is still provisioning and is not assignable.'}
          </p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div>
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              TellerBud Employee
            </div>
            <div className="text-sm font-bold text-gray-900">{employee.name}</div>
            <div className="font-mono text-xs text-[#0D93AA]">
              {employee.executiveId}
            </div>
          </div>
          <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-cyan-50 text-[#0D93AA] border-cyan-200">
            {formatAdminTellerBudEmployeeStatus(employee.status)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="TB-EMP ID">{employee.executiveId}</Fact>
          <Fact label="Name">{employee.name}</Fact>
          <Fact label="Job title">
            {formatAdminNullableText(employee.jobTitle)}
          </Fact>
          <Fact label="Status">
            {formatAdminTellerBudEmployeeStatus(employee.status)}
          </Fact>
          <Fact label="Phone">
            {formatAdminTellerBudEmployeePhone(employee.phoneE164)}
          </Fact>
          <Fact label="Auth link">
            {formatAdminTellerBudEmployeeAuthLink(employee.authLinked)}
          </Fact>
          <Fact label="Created">
            {formatAdminNullableText(employee.createdAt)}
          </Fact>
          <Fact label="Updated">
            {formatAdminNullableText(employee.updatedAt)}
          </Fact>
        </div>
      </div>

      {(employee.status === 'active' || employee.status === 'inactive') && (
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-bold text-gray-900">Employee status</h3>
          {statusMessage && (
            <p className="text-xs text-cyan-900 bg-cyan-50 border border-cyan-200 rounded-xl p-3">
              {statusMessage}
            </p>
          )}
          {statusError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
              {statusError}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {employee.status === 'active' && onDeactivate && (
              <button
                type="button"
                onClick={onDeactivate}
                disabled={statusBusy}
                className="h-9 px-3 text-xs font-semibold rounded-lg border border-amber-300 bg-amber-50 text-amber-900 cursor-pointer disabled:opacity-60"
              >
                Deactivate
              </button>
            )}
            {employee.status === 'inactive' && onReactivate && (
              <button
                type="button"
                onClick={onReactivate}
                disabled={statusBusy}
                className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white cursor-pointer disabled:opacity-60"
              >
                Reactivate
              </button>
            )}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">
          Assignment readiness
        </h3>
        <p className="text-xs text-gray-600 leading-relaxed">
          Readiness is derived from the employee status and Auth-link fields.
          Current assignment records are not returned by this API.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Status">
            {formatAdminTellerBudEmployeeStatus(employee.status)}
          </Fact>
          <Fact label="Auth link">
            {formatAdminTellerBudEmployeeAuthLink(employee.authLinked)}
          </Fact>
          <Fact label="Assignable">{assignable ? 'Yes' : 'No'}</Fact>
          <Fact label="Readiness">{readiness}</Fact>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900">History</h3>
        {historyError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load employee history</p>
              <p className="mt-0.5">{historyError}</p>
            </div>
            {onHistoryRetry && (
              <button
                type="button"
                onClick={onHistoryRetry}
                className="underline font-semibold cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        )}
        {historyLoading ? (
          <p className="text-xs text-gray-500">Loading history…</p>
        ) : historyError ? null : history.length === 0 ? (
          <p className="text-xs text-gray-500">No history events on this page.</p>
        ) : (
          <div className="overflow-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Occurred</th>
                  <th className="py-2 pr-3">Previous status</th>
                  <th className="py-2 pr-3">New status</th>
                  <th className="py-2 pr-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {history.map((event) => (
                  <tr key={event.eventId}>
                    <td className="py-2 pr-3">
                      {historyActionLabel(event.action)}
                    </td>
                    <td className="py-2 pr-3 font-mono">{event.occurredAt}</td>
                    <td className="py-2 pr-3">
                      {formatAdminNullableText(event.previousStatus)}
                    </td>
                    <td className="py-2 pr-3">
                      {formatAdminNullableText(event.newStatus)}
                    </td>
                    <td className="py-2 pr-3 font-mono">{event.actorUid}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(history.length > 0 ||
          Boolean(historyNextPageToken) ||
          historyPageIndex > 0) && (
          <div className="flex items-center justify-end gap-1.5 text-xs text-gray-500">
            <button
              type="button"
              disabled={historyPageIndex <= 0 || historyLoading}
              onClick={onHistoryPrevious}
              className="px-2.5 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <span className="px-2 font-semibold text-gray-700">
              Page {historyPageIndex + 1}
            </span>
            <button
              type="button"
              disabled={!historyNextPageToken || historyLoading}
              onClick={onHistoryNext}
              className="px-2.5 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
