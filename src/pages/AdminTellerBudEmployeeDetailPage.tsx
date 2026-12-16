import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { mapAdminTellerBudEmployeesError } from '../auth/adminTellerBudEmployees';
import { ADMIN_TELLERBUD_EMPLOYEE_ID_PATTERN } from '../types/adminTellerBudEmployees';
import { AdminTellerBudEmployeeDetailPanel } from '../components/agents/AdminTellerBudEmployeeDetailPanel';
import {
  deactivateAdminTellerBudEmployeeWithReconcile,
  getAdminTellerBudEmployee,
  listAdminTellerBudEmployeeHistory,
  reactivateAdminTellerBudEmployeeWithReconcile,
} from '../services/adminTellerBudEmployeesService';
import { formatAdminTellerBudEmployeeStatus } from '../components/agents/AdminTellerBudEmployeesMonitor';
import type {
  AdminTellerBudEmployeeHistoryEvent,
  AdminTellerBudEmployeeView,
} from '../types/adminTellerBudEmployees';
import { DEFAULT_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE } from '../types/adminTellerBudEmployees';

/**
 * Live Super Admin TellerBud Employee detail and paginated history.
 * Does not mount the business-agent detail page.
 */
export const AdminTellerBudEmployeeDetailPage: React.FC = () => {
  const { currentUser } = useAuth();
  const liveSaEmployees =
    currentUser?.role === 'super_admin' &&
    currentUser.authSource === 'firebase';

  useEffect(() => {
    document.title = 'TellerBud Employee | TellerBud';
  }, []);

  if (!liveSaEmployees) {
    return <Navigate to="/super-admin/people/businesses" replace />;
  }

  return (
    <LiveAdminTellerBudEmployeeDetailPage
      sessionKey={`${currentUser?.uid || ''}|sa-employees`}
    />
  );
};

const LiveAdminTellerBudEmployeeDetailPage: React.FC<{
  sessionKey: string;
}> = ({ sessionKey }) => {
  const { executiveId: executiveIdParam } = useParams<{
    executiveId: string;
  }>();
  const navigate = useNavigate();
  const requestedId = (executiveIdParam || '').trim();

  const [employee, setEmployee] = useState<AdminTellerBudEmployeeView | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [history, setHistory] = useState<AdminTellerBudEmployeeHistoryEvent[]>(
    []
  );
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyPageIndex, setHistoryPageIndex] = useState(0);
  const [historyNextPageToken, setHistoryNextPageToken] = useState<
    string | null
  >(null);
  const [historyTokenStack, setHistoryTokenStack] = useState<
    Array<string | null>
  >([null]);
  const [pendingAction, setPendingAction] = useState<
    'deactivate' | 'reactivate' | null
  >(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const statusFlightRef = useRef(false);

  const detailRequestIdRef = useRef(0);
  const historyRequestIdRef = useRef(0);
  const sessionKeyRef = useRef(sessionKey);
  const requestedIdRef = useRef(requestedId);
  sessionKeyRef.current = sessionKey;
  requestedIdRef.current = requestedId;

  const loadHistory = useCallback(
    async (opts: {
      executiveId: string;
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
    }) => {
      const requestId = ++historyRequestIdRef.current;
      const sessionAtStart = sessionKeyRef.current;
      const idAtStart = opts.executiveId;
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const page = await listAdminTellerBudEmployeeHistory({
          executiveId: opts.executiveId,
          pageSize: DEFAULT_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE,
          pageToken: opts.pageToken,
        });
        if (requestId !== historyRequestIdRef.current) return;
        if (sessionKeyRef.current !== sessionAtStart) return;
        if (requestedIdRef.current !== idAtStart) return;
        setHistory(page.events);
        setHistoryNextPageToken(page.nextPageToken);
        setHistoryPageIndex(opts.pageIndex);
        if (opts.replaceStack) setHistoryTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== historyRequestIdRef.current) return;
        if (sessionKeyRef.current !== sessionAtStart) return;
        if (requestedIdRef.current !== idAtStart) return;
        setHistory([]);
        setHistoryNextPageToken(null);
        setHistoryError(mapAdminTellerBudEmployeesError(err).message);
      } finally {
        if (
          requestId === historyRequestIdRef.current &&
          sessionKeyRef.current === sessionAtStart &&
          requestedIdRef.current === idAtStart
        ) {
          setHistoryLoading(false);
        }
      }
    },
    []
  );

  const loadEmployee = useCallback(async () => {
    const requestId = ++detailRequestIdRef.current;
    const sessionAtStart = sessionKeyRef.current;
    const idAtStart = requestedId;
    setLoading(true);
    setError(null);
    setNotFound(false);
    setEmployee(null);
    setHistory([]);
    setHistoryError(null);
    setHistoryPageIndex(0);
    setHistoryNextPageToken(null);
    setHistoryTokenStack([null]);

    if (!ADMIN_TELLERBUD_EMPLOYEE_ID_PATTERN.test(idAtStart)) {
      if (requestId !== detailRequestIdRef.current) return;
      setNotFound(true);
      setError('executiveId must be a TB-EMP-###### public id.');
      setLoading(false);
      setIsRefreshing(false);
      return;
    }

    try {
      const result = await getAdminTellerBudEmployee(idAtStart);
      if (requestId !== detailRequestIdRef.current) return;
      if (sessionKeyRef.current !== sessionAtStart) return;
      if (requestedIdRef.current !== idAtStart) return;
      if (result.employee.executiveId !== idAtStart) {
        setEmployee(null);
        setNotFound(true);
        setError(
          'TellerBud Employee was not found. A similarly named employee is never substituted.'
        );
        return;
      }
      setEmployee(result.employee);
      void loadHistory({
        executiveId: idAtStart,
        pageToken: null,
        pageIndex: 0,
        replaceStack: true,
      });
    } catch (err) {
      if (requestId !== detailRequestIdRef.current) return;
      if (sessionKeyRef.current !== sessionAtStart) return;
      if (requestedIdRef.current !== idAtStart) return;
      const mapped = mapAdminTellerBudEmployeesError(err);
      setEmployee(null);
      setNotFound(mapped.kind === 'not_found' || mapped.kind === 'invalid_argument');
      setError(mapped.message);
    } finally {
      if (
        requestId === detailRequestIdRef.current &&
        sessionKeyRef.current === sessionAtStart &&
        requestedIdRef.current === idAtStart
      ) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [loadHistory, requestedId]);

  useEffect(() => {
    setPendingAction(null);
    setStatusBusy(false);
    setStatusMessage(null);
    setStatusError(null);
    statusFlightRef.current = false;
    void loadEmployee();
  }, [loadEmployee, sessionKey]);

  const confirmStatusChange = async () => {
    if (!employee || !pendingAction || statusFlightRef.current) return;
    if (
      (pendingAction === 'deactivate' && employee.status !== 'active') ||
      (pendingAction === 'reactivate' && employee.status !== 'inactive')
    ) {
      setPendingAction(null);
      return;
    }
    statusFlightRef.current = true;
    setStatusBusy(true);
    setStatusError(null);
    setStatusMessage(null);
    const sessionAtStart = sessionKeyRef.current;
    const idAtStart = employee.executiveId;
    const action = pendingAction;
    try {
      const outcome =
        action === 'deactivate'
          ? await deactivateAdminTellerBudEmployeeWithReconcile(idAtStart)
          : await reactivateAdminTellerBudEmployeeWithReconcile(idAtStart);
      if (sessionKeyRef.current !== sessionAtStart) return;
      if (requestedIdRef.current !== idAtStart) return;
      setPendingAction(null);
      if (outcome.ok === false) {
        setStatusError(outcome.error.message);
        if (
          outcome.error.kind === 'failed_precondition' ||
          outcome.error.kind === 'already_exists' ||
          outcome.needsRefresh
        ) {
          await loadEmployee();
        }
        return;
      }
      await loadEmployee();
      if (sessionKeyRef.current !== sessionAtStart) return;
      const saved = outcome.result.employee.status;
      const savedLabel = formatAdminTellerBudEmployeeStatus(saved);
      if (outcome.result.changed === false) {
        setStatusMessage(
          outcome.reconciled
            ? `${employee.name} (${idAtStart}) is ${savedLabel}. The status change was confirmed by reread.`
            : `${employee.name} (${idAtStart}) was already ${savedLabel}. Saved status: ${savedLabel}.`
        );
      } else {
        setStatusMessage(
          `${employee.name} (${idAtStart}) is now ${savedLabel}. Saved status: ${savedLabel}.`
        );
      }
    } finally {
      if (sessionKeyRef.current === sessionAtStart) {
        statusFlightRef.current = false;
        setStatusBusy(false);
      }
    }
  };

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <AdminTellerBudEmployeeDetailPanel
        employee={employee}
        loading={loading && !employee}
        error={error}
        notFound={notFound}
        onBack={() => navigate('/super-admin/people/agents')}
        onRefresh={() => {
          setIsRefreshing(true);
          void loadEmployee();
        }}
        isRefreshing={isRefreshing}
        history={history}
        historyLoading={historyLoading}
        historyError={historyError}
        historyPageIndex={historyPageIndex}
        historyNextPageToken={historyNextPageToken}
        onHistoryRetry={() => {
          void loadHistory({
            executiveId: requestedId,
            pageToken: historyTokenStack[historyPageIndex] ?? null,
            pageIndex: historyPageIndex,
          });
        }}
        onHistoryPrevious={() => {
          const prev = historyPageIndex - 1;
          void loadHistory({
            executiveId: requestedId,
            pageToken: historyTokenStack[prev] ?? null,
            pageIndex: prev,
          });
        }}
        onHistoryNext={() => {
          const next = historyPageIndex + 1;
          setHistoryTokenStack((prev) => {
            const stack = prev.slice(0, historyPageIndex + 1);
            stack.push(historyNextPageToken);
            return stack;
          });
          void loadHistory({
            executiveId: requestedId,
            pageToken: historyNextPageToken,
            pageIndex: next,
          });
        }}
        statusMessage={statusMessage}
        statusError={statusError}
        statusBusy={statusBusy}
        onDeactivate={() => {
          setStatusError(null);
          setPendingAction('deactivate');
        }}
        onReactivate={() => {
          setStatusError(null);
          setPendingAction('reactivate');
        }}
      />
      {pendingAction && employee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/80">
              <h3 className="text-sm font-bold text-slate-900">
                {pendingAction === 'deactivate'
                  ? 'Deactivate TellerBud Employee'
                  : 'Reactivate TellerBud Employee'}
              </h3>
            </div>
            <div className="px-6 py-5 space-y-3 text-xs text-slate-700">
              <p>
                Confirm {pendingAction === 'deactivate' ? 'deactivation' : 'reactivation'} of{' '}
                <strong>{employee.name}</strong> ({employee.executiveId}).
              </p>
              {pendingAction === 'deactivate' ? (
                <p>
                  Deactivation removes assignment eligibility and Executive
                  sign-in eligibility. The Auth account is kept and the
                  Executive claim stays in place.
                </p>
              ) : (
                <p>
                  Reactivation restores active status only after Auth and roster
                  checks. Assignment still happens on Business Onboarding.
                </p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  disabled={statusBusy}
                  className="h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void confirmStatusChange()}
                  disabled={statusBusy}
                  className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white cursor-pointer disabled:opacity-60"
                >
                  {statusBusy
                    ? 'Saving…'
                    : pendingAction === 'deactivate'
                      ? 'Confirm Deactivate'
                      : 'Confirm Reactivate'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
