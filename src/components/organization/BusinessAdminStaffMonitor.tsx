import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  KeyRound,
  MapPin,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  LIVE_BA_STAFF_READ_ONLY_NOTE,
  LIVE_BA_STAFF_SCOPE_LABEL,
  baStaffDisplayName,
  baStaffRoleLabel,
  businessAdminAgentStatusAction,
  canBusinessAdminAssignAgentBooth,
  canBusinessAdminEditAgentStaff,
  canBusinessAdminProvisionAgentAuth,
  canBusinessAdminResetAgentPasscode,
  formatBaStaffAssignment,
  mapBusinessAdminStaffError,
} from '../../auth/businessAdminStaff';
import { listBusinessAdminStaffPage } from '../../services/businessAdminStaffService';
import type {
  BusinessAdminStaffAccountStatus,
  BusinessAdminStaffRole,
  BusinessAdminStaffView,
} from '../../types/businessAdminStaff';
import {
  BA_AGENT_CREATE_OWNER_PROVISION_NOTE,
  BA_STAFF_ROLE_AGENT,
  BA_STAFF_ROLE_BUSINESS_ADMIN,
  BA_STAFF_STATUS_ACTIVE,
  BA_STAFF_STATUS_INACTIVE,
  BA_STAFF_STATUS_SUSPENDED,
  DEFAULT_BA_STAFF_PAGE_SIZE,
} from '../../types/businessAdminStaff';
import { BusinessAdminAgentStatusModal } from './BusinessAdminAgentStatusModal';
import { BusinessAdminAssignBoothModal } from './BusinessAdminAssignBoothModal';
import { BusinessAdminCreateAgentModal } from './BusinessAdminCreateAgentModal';
import { BusinessAdminEditAgentModal } from './BusinessAdminEditAgentModal';
import { BusinessAdminProvisionAgentModal } from './BusinessAdminProvisionAgentModal';
import { BusinessAdminResetAgentPasscodeModal } from './BusinessAdminResetAgentPasscodeModal';

type RoleFilter = BusinessAdminStaffRole | 'ALL';
type StatusFilter = BusinessAdminStaffAccountStatus | 'ALL';

export const BusinessAdminStaffMonitor: React.FC = () => {
  const navigate = useNavigate();
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [staff, setStaff] = useState<BusinessAdminStaffView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_BA_STAFF_PAGE_SIZE);
  const [assignTarget, setAssignTarget] =
    useState<BusinessAdminStaffView | null>(null);
  const [editTarget, setEditTarget] =
    useState<BusinessAdminStaffView | null>(null);
  const [statusTarget, setStatusTarget] =
    useState<BusinessAdminStaffView | null>(null);
  const [passcodeTarget, setPasscodeTarget] =
    useState<BusinessAdminStaffView | null>(null);
  const [provisionTarget, setProvisionTarget] =
    useState<BusinessAdminStaffView | null>(null);
  const [showCreateAgent, setShowCreateAgent] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const listRequestIdRef = useRef(0);

  const resetCursors = () => {
    setPageIndex(0);
    setPageTokenStack([null]);
    setNextPageToken(null);
  };

  const loadPage = useCallback(
    async (opts: {
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
    }) => {
      const requestId = ++listRequestIdRef.current;
      setIsLoading(true);
      setLoadError(null);
      try {
        const page = await listBusinessAdminStaffPage({
          role: roleFilter === 'ALL' ? null : roleFilter,
          status: statusFilter === 'ALL' ? null : statusFilter,
          pageSize,
          pageToken: opts.pageToken,
        });
        if (requestId !== listRequestIdRef.current) return;
        setStaff(page.staff);
        setNextPageToken(page.nextPageToken);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) setPageTokenStack([opts.pageToken]);
      } catch (err) {
        if (requestId !== listRequestIdRef.current) return;
        setStaff([]);
        setNextPageToken(null);
        setLoadError(mapBusinessAdminStaffError(err).message);
      } finally {
        if (requestId === listRequestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [roleFilter, statusFilter, pageSize]
  );

  useEffect(() => {
    void loadPage({ pageToken: null, pageIndex: 0, replaceStack: true });
  }, [loadPage]);

  return (
    <div className="h-full flex flex-col min-h-0 gap-4">
      {assignTarget && (
        <BusinessAdminAssignBoothModal
          staff={assignTarget}
          onClose={() => setAssignTarget(null)}
          onAssigned={(updated) => {
            setStaff((prev) =>
              prev.map((row) =>
                row.staffId === updated.staffId ? updated : row
              )
            );
            setAssignTarget(null);
            setFeedback(
              `${baStaffDisplayName(updated)} (${updated.staffId}) saved at ${formatBaStaffAssignment(updated)}.`
            );
            void loadPage({
              pageToken: pageTokenStack[pageIndex] ?? null,
              pageIndex,
            });
          }}
        />
      )}

      {editTarget && (
        <BusinessAdminEditAgentModal
          staff={editTarget}
          onClose={() => setEditTarget(null)}
          onUpdated={(updated, created) => {
            setStaff((prev) =>
              prev.map((row) =>
                row.staffId === updated.staffId ? updated : row
              )
            );
            setEditTarget(null);
            setFeedback(
              created
                ? `Agent profile updated for ${baStaffDisplayName(updated)} (${updated.staffId}).`
                : `Agent profile already matched for ${baStaffDisplayName(updated)} (${updated.staffId}).`
            );
            void loadPage({
              pageToken: pageTokenStack[pageIndex] ?? null,
              pageIndex,
            });
          }}
        />
      )}

      {statusTarget && (
        <BusinessAdminAgentStatusModal
          staff={statusTarget}
          onClose={() => setStatusTarget(null)}
          onUpdated={(updated, created) => {
            setStaff((prev) =>
              prev.map((row) =>
                row.staffId === updated.staffId ? updated : row
              )
            );
            setStatusTarget(null);
            setFeedback(
              created
                ? `Agent status set to ${updated.status} for ${baStaffDisplayName(updated)} (${updated.staffId}).`
                : `Agent status already ${updated.status} for ${baStaffDisplayName(updated)} (${updated.staffId}).`
            );
            void loadPage({
              pageToken: pageTokenStack[pageIndex] ?? null,
              pageIndex,
            });
          }}
        />
      )}

      {passcodeTarget && (
        <BusinessAdminResetAgentPasscodeModal
          staff={passcodeTarget}
          onClose={() => setPasscodeTarget(null)}
          onReset={(id) => {
            setPasscodeTarget(null);
            setFeedback(
              `Passcode reset confirmed for ${id}. The Agent must sign in again. The new passcode is not shown here.`
            );
            void loadPage({
              pageToken: pageTokenStack[pageIndex] ?? null,
              pageIndex,
            });
          }}
          onUnconfirmed={(message) => {
            setPasscodeTarget(null);
            setFeedback(message);
            void loadPage({
              pageToken: pageTokenStack[pageIndex] ?? null,
              pageIndex,
            });
          }}
        />
      )}

      {provisionTarget && (
        <BusinessAdminProvisionAgentModal
          staff={provisionTarget}
          onClose={() => setProvisionTarget(null)}
          onProvisioned={(updated, created) => {
            setStaff((prev) =>
              prev.map((row) =>
                row.staffId === updated.staffId ? updated : row
              )
            );
            setProvisionTarget(null);
            const retryNote = created
              ? ''
              : ' Account was already provisioned.';
            setFeedback(
              `Agent account provisioned. Agent ID ${updated.staffId}.${retryNote}`
            );
            void loadPage({
              pageToken: pageTokenStack[pageIndex] ?? null,
              pageIndex,
            });
          }}
        />
      )}

      {showCreateAgent && (
        <BusinessAdminCreateAgentModal
          onClose={() => setShowCreateAgent(false)}
          onCreated={(createdStaff, created) => {
            setShowCreateAgent(false);
            const replayNote = created
              ? ''
              : ' (identical create already saved — not a second Agent).';
            setFeedback(
              `Agent ${baStaffDisplayName(createdStaff)} created as ${createdStaff.staffId}.${replayNote} ${BA_AGENT_CREATE_OWNER_PROVISION_NOTE}`
            );
            void loadPage({
              pageToken: null,
              pageIndex: 0,
              replaceStack: true,
            }).then(() => {
              navigate(
                `/business-owner/organization/users/${createdStaff.staffId}`
              );
            });
          }}
        />
      )}

      <div className="shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-[#102025]">
              Staff Directory
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {LIVE_BA_STAFF_SCOPE_LABEL}. {LIVE_BA_STAFF_READ_ONLY_NOTE}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setShowCreateAgent(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7F93] rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Agent
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRefreshing(true);
                void loadPage({
                  pageToken: pageTokenStack[pageIndex] ?? null,
                  pageIndex,
                });
              }}
              disabled={isRefreshing || isLoading}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}`}
              />
              Refresh
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="ba-staff-role"
            >
              Role
            </label>
            <select
              id="ba-staff-role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as RoleFilter);
                resetCursors();
              }}
              aria-label="Staff role filter"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            >
              <option value="ALL">All roles</option>
              <option value={BA_STAFF_ROLE_BUSINESS_ADMIN}>Business Admin</option>
              <option value={BA_STAFF_ROLE_AGENT}>Agent</option>
            </select>
          </div>
          <div>
            <label
              className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              htmlFor="ba-staff-status"
            >
              Status
            </label>
            <select
              id="ba-staff-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StatusFilter);
                resetCursors();
              }}
              aria-label="Staff status filter"
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            >
              <option value="ALL">All statuses</option>
              <option value={BA_STAFF_STATUS_ACTIVE}>Active</option>
              <option value={BA_STAFF_STATUS_INACTIVE}>Inactive</option>
              <option value={BA_STAFF_STATUS_SUSPENDED}>Suspended</option>
            </select>
          </div>
        </div>

        {feedback && (
          <div className="flex items-start gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <p className="font-medium flex-1">{feedback}</p>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-emerald-700 font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {loadError && (
          <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Could not load Staff Directory</p>
              <p className="mt-0.5">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsRefreshing(true);
                void loadPage({
                  pageToken: pageTokenStack[pageIndex] ?? null,
                  pageIndex,
                });
              }}
              className="underline font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#F9FAFB] shadow-[0_1px_0_0_#E5E7EB]">
              <tr className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-2.5 px-3.5">Staff ID</th>
                <th className="py-2.5 px-3.5">Name</th>
                <th className="py-2.5 px-3.5">Role</th>
                <th className="py-2.5 px-3.5">Status</th>
                <th className="py-2.5 px-3.5">Assignment</th>
                <th className="py-2.5 px-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-gray-500">
                    Loading Staff Directory…
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <h4 className="text-sm font-semibold text-gray-800">
                      No staff found
                    </h4>
                    <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                      {LIVE_BA_STAFF_SCOPE_LABEL}. Try another role or status
                      filter, or refresh.
                    </p>
                  </td>
                </tr>
              ) : (
                staff.map((row) => (
                  <tr
                    key={row.staffId}
                    className="hover:bg-cyan-50/20 cursor-pointer"
                    onClick={() =>
                      navigate(
                        `/business-owner/organization/users/${row.staffId}`
                      )
                    }
                  >
                    <td className="py-3 px-3.5 font-mono text-[11px] text-[#0D93AA]">
                      {row.staffId}
                    </td>
                    <td className="py-3 px-3.5 font-semibold text-gray-900">
                      {baStaffDisplayName(row)}
                    </td>
                    <td className="py-3 px-3.5">{baStaffRoleLabel(row.role)}</td>
                    <td className="py-3 px-3.5">{row.status}</td>
                    <td className="py-3 px-3.5 truncate max-w-[200px]">
                      {formatBaStaffAssignment(row)}
                    </td>
                    <td
                      className="py-3 px-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2 whitespace-nowrap flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/business-owner/organization/users/${row.staffId}`
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] cursor-pointer"
                          aria-label={`View ${row.staffId}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                        {canBusinessAdminEditAgentStaff(row) && (
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback(null);
                              setEditTarget(row);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] cursor-pointer"
                            aria-label={`Edit ${row.staffId}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                        )}
                        {businessAdminAgentStatusAction(row) && (
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback(null);
                              setStatusTarget(row);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] cursor-pointer"
                            aria-label={
                              businessAdminAgentStatusAction(row) === 'activate'
                                ? `Activate ${row.staffId}`
                                : `Deactivate ${row.staffId}`
                            }
                          >
                            <Power className="w-3.5 h-3.5" />
                            {businessAdminAgentStatusAction(row) === 'activate'
                              ? 'Activate'
                              : 'Deactivate'}
                          </button>
                        )}
                        {canBusinessAdminResetAgentPasscode(row) && (
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback(null);
                              setPasscodeTarget(row);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] cursor-pointer"
                            aria-label={`Reset Passcode for ${row.staffId}`}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset Passcode
                          </button>
                        )}
                        {canBusinessAdminAssignAgentBooth(row) && (
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback(null);
                              setAssignTarget(row);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] cursor-pointer"
                            aria-label={
                              row.storeId && row.boothId
                                ? `Change Booth for ${row.staffId}`
                                : `Assign Booth for ${row.staffId}`
                            }
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            {row.storeId && row.boothId
                              ? 'Change Booth'
                              : 'Assign Booth'}
                          </button>
                        )}
                        {canBusinessAdminProvisionAgentAuth(row) && (
                          <button
                            type="button"
                            onClick={() => {
                              setFeedback(null);
                              setProvisionTarget(row);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] cursor-pointer"
                            aria-label={`Provision Agent Account for ${row.staffId}`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Provision Agent Account
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {(staff.length > 0 || nextPageToken || pageIndex > 0) && (
          <div className="shrink-0 border-t border-gray-200 px-3 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
            <div className="flex items-center gap-3">
              <span>
                Showing{' '}
                <strong className="text-gray-800">{staff.length}</strong> on this
                page
                {nextPageToken ? ' (more available)' : ''}
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  resetCursors();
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
    </div>
  );
};
