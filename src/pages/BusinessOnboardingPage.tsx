import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  BusinessOnboardingApplication,
  BusinessOnboardingFilters,
  BusinessOnboardingSummary,
  OnboardingApplicationStatus,
} from '../types/businessOnboarding';
import { DEFAULT_ONBOARDING_APPLICATIONS_PAGE_SIZE } from '../types/businessOnboardingAdminRead';
import { activateBusinessOnboardingApplication } from '../services/businessOnboardingActivationService';
import { approveBusinessOnboardingApplication } from '../services/businessOnboardingApproveService';
import { assignBusinessOnboardingExecutive } from '../services/businessOnboardingAssignService';
import {
  fetchOnboardingApplicationDetail,
  fetchOnboardingApplicationsPage,
} from '../services/businessOnboardingAdminReadService';
import {
  mapBusinessOnboardingActivationError,
  passcodeSetupDeliveryOutcomeMessage,
} from '../auth/businessOnboardingActivation';
import { mapBusinessOnboardingApproveError } from '../auth/businessOnboardingApprove';
import { mapBusinessOnboardingAssignError } from '../auth/businessOnboardingAssign';
import { mapBusinessOnboardingAdminReadError } from '../auth/businessOnboardingAdminRead';
import { isLiveFirebaseSuperAdminSession } from '../auth/liveSuperAdminSession';
import { useAuth } from '../context/AuthContext';
import type { ActivatePasscodeSetupDeliverySummary } from '../types/businessOnboardingActivation';
import type { ApproveBusinessOnboardingApplicationResponse } from '../types/businessOnboardingApprove';
import type { AssignBusinessOnboardingExecutiveResponse } from '../types/businessOnboardingAssign';
import { BusinessOnboardingKPICards } from '../components/business-onboarding/BusinessOnboardingKPICards';
import { BusinessOnboardingFilterBar } from '../components/business-onboarding/BusinessOnboardingFilterBar';
import { BusinessOnboardingTable } from '../components/business-onboarding/BusinessOnboardingTable';
import { ApproveApplicationModal } from '../components/business-onboarding/ApproveApplicationModal';
import { AssignExecutiveModal } from '../components/business-onboarding/AssignExecutiveModal';
import { ActivateBusinessModal } from '../components/business-onboarding/ActivateBusinessModal';
import { ActivationEmailPreviewModal } from '../components/business-onboarding/ActivationEmailPreviewModal';
import { WebsiteBusinessOwnerSignUpModal } from '../components/website/WebsiteBusinessOwnerSignUpModal';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

const DEFAULT_FILTERS: BusinessOnboardingFilters = {
  status: 'ALL',
  submittedFrom: '',
  submittedTo: '',
  search: '',
};

function emptySummary(): BusinessOnboardingSummary {
  return {
    totalApplications: 0,
    pendingReview: 0,
    approvedOnboardingPending: 0,
    onboardingInProgress: 0,
    readyForActivation: 0,
    activated: 0,
    moreInfoRequired: 0,
    rejected: 0,
    returnedForCorrection: 0,
    withdrawn: 0,
    attentionCount: 0,
  };
}

function summaryFromPage(
  apps: BusinessOnboardingApplication[]
): BusinessOnboardingSummary {
  const summary = emptySummary();
  summary.totalApplications = apps.length;
  for (const app of apps) {
    switch (app.status) {
      case 'Pending Review':
        summary.pendingReview += 1;
        break;
      case 'Approved – Onboarding Pending':
        summary.approvedOnboardingPending += 1;
        break;
      case 'Onboarding in Progress':
        summary.onboardingInProgress += 1;
        break;
      case 'Submitted for Activation':
        summary.readyForActivation += 1;
        break;
      case 'Active':
        summary.activated += 1;
        break;
      case 'More Information Required':
        summary.moreInfoRequired += 1;
        break;
      case 'Rejected':
        summary.rejected += 1;
        break;
      case 'Returned for Correction':
        summary.returnedForCorrection += 1;
        break;
      case 'Withdrawn':
        summary.withdrawn += 1;
        break;
      default:
        break;
    }
  }
  summary.attentionCount =
    summary.pendingReview +
    summary.readyForActivation +
    summary.returnedForCorrection;
  return summary;
}

export const BusinessOnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const liveSuperAdmin = isLiveFirebaseSuperAdminSession(currentUser);

  const [applications, setApplications] = useState<BusinessOnboardingApplication[]>([]);
  const [filters, setFilters] = useState<BusinessOnboardingFilters>(DEFAULT_FILTERS);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'info';
  } | null>(null);

  const [pageSize] = useState(DEFAULT_ONBOARDING_APPLICATIONS_PAGE_SIZE);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageTokenStack, setPageTokenStack] = useState<Array<string | null>>([
    null,
  ]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const [selectedApp, setSelectedApp] =
    useState<BusinessOnboardingApplication | null>(null);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showActivateModal, setShowActivateModal] = useState(false);
  const [showEmailPreviewModal, setShowEmailPreviewModal] = useState(false);
  const [showWebsiteSignUpModal, setShowWebsiteSignUpModal] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);
  const [approvalSucceeded, setApprovalSucceeded] = useState(false);
  const [approvalReceipt, setApprovalReceipt] =
    useState<ApproveBusinessOnboardingApplicationResponse | null>(null);
  const [approveRefreshFailed, setApproveRefreshFailed] = useState(false);
  const [approveRefreshError, setApproveRefreshError] = useState<string | null>(
    null
  );
  const [isApproveRefreshing, setIsApproveRefreshing] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignmentSucceeded, setAssignmentSucceeded] = useState(false);
  const [assignmentReceipt, setAssignmentReceipt] =
    useState<AssignBusinessOnboardingExecutiveResponse | null>(null);
  const [assignRefreshFailed, setAssignRefreshFailed] = useState(false);
  const [assignRefreshError, setAssignRefreshError] = useState<string | null>(
    null
  );
  const [isAssignRefreshing, setIsAssignRefreshing] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [activateError, setActivateError] = useState<string | null>(null);
  const [activationSucceeded, setActivationSucceeded] = useState(false);
  const [deliverySummary, setDeliverySummary] =
    useState<ActivatePasscodeSetupDeliverySummary | null>(null);

  const showToast = (text: string, type: 'success' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadPage = useCallback(
    async (opts: {
      status: 'ALL' | OnboardingApplicationStatus;
      pageToken: string | null;
      pageIndex: number;
      replaceStack?: boolean;
      quiet?: boolean;
    }) => {
      const seq = ++requestSeqRef.current;
      if (!opts.quiet) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setListError(null);
      try {
        const result = await fetchOnboardingApplicationsPage({
          pageSize,
          pageToken: opts.pageToken,
          status: opts.status,
        });
        if (seq !== requestSeqRef.current) return;
        setApplications(result.applications);
        setNextPageToken(result.nextPageToken);
        setPageIndex(opts.pageIndex);
        if (opts.replaceStack) {
          setPageTokenStack([opts.pageToken]);
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setApplications([]);
        setNextPageToken(null);
        setListError(mapBusinessOnboardingAdminReadError(err).message);
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [pageSize]
  );

  // Initial + status-driven load. Reset pagination when status filter changes.
  useEffect(() => {
    void loadPage({
      status: filters.status,
      pageToken: null,
      pageIndex: 0,
      replaceStack: true,
    });
  }, [filters.status, loadPage]);

  const summary = useMemo(
    () => summaryFromPage(applications),
    [applications]
  );

  // Client-only narrowing for date/search on the current live page (API has no those fields).
  const displayedApplications = useMemo(() => {
    return applications.filter((app) => {
      if (filters.submittedFrom) {
        const submitted = app.websiteData.submittedAt.slice(0, 10);
        if (submitted && submitted < filters.submittedFrom) return false;
      }
      if (filters.submittedTo) {
        const submitted = app.websiteData.submittedAt.slice(0, 10);
        if (submitted && submitted > filters.submittedTo) return false;
      }
      if (filters.search?.trim()) {
        const q = filters.search.trim().toLowerCase();
        const haystack = [
          app.websiteData.businessName,
          app.websiteData.ownerFullName,
          app.websiteData.email,
          app.websiteData.phone,
          app.businessId || '',
          app.businessOwnerId || '',
          app.id,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [applications, filters.submittedFrom, filters.submittedTo, filters.search]);

  const hasActiveFilters = useMemo(() => {
    return (
      filters.status !== 'ALL' ||
      Boolean(filters.submittedFrom) ||
      Boolean(filters.submittedTo) ||
      Boolean(filters.search)
    );
  }, [filters]);

  const handleFilterChange = useCallback(
    <K extends keyof BusinessOnboardingFilters>(
      key: K,
      value: BusinessOnboardingFilters[K]
    ) => {
      setFilters((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleClearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const handleRefresh = useCallback(() => {
    const token = pageTokenStack[pageIndex] ?? null;
    void loadPage({
      status: filters.status,
      pageToken: token,
      pageIndex,
      quiet: true,
    }).then(() => {
      showToast('Onboarding applications refreshed.', 'info');
    });
  }, [filters.status, loadPage, pageIndex, pageTokenStack]);

  const handleSelectStatus = (status: 'ALL' | OnboardingApplicationStatus) => {
    setFilters((prev) => ({
      ...prev,
      status: prev.status === status ? 'ALL' : status,
    }));
  };

  const handleViewDetails = (app: BusinessOnboardingApplication) => {
    navigate(`/super-admin/people/business-onboarding/${app.id}`, {
      state: { from: location.pathname, statusFilter: filters.status },
    });
  };

  const handleReviewApplication = (app: BusinessOnboardingApplication) => {
    setSelectedApp(app);
    setApproveError(null);
    setApprovalSucceeded(false);
    setApprovalReceipt(null);
    setApproveRefreshFailed(false);
    setApproveRefreshError(null);
    setShowApproveModal(true);
  };

  const closeApproveModal = () => {
    if (isApproving || isApproveRefreshing) return;
    setShowApproveModal(false);
    setApproveError(null);
    setApprovalSucceeded(false);
    setApprovalReceipt(null);
    setApproveRefreshFailed(false);
    setApproveRefreshError(null);
  };

  const openAssignModal = (app: BusinessOnboardingApplication) => {
    setSelectedApp(app);
    setAssignError(null);
    setAssignmentSucceeded(false);
    setAssignmentReceipt(null);
    setAssignRefreshFailed(false);
    setAssignRefreshError(null);
    setShowAssignModal(true);
  };

  const closeAssignModal = () => {
    if (isAssigning || isAssignRefreshing) return;
    setShowAssignModal(false);
    setAssignError(null);
    setAssignmentSucceeded(false);
    setAssignmentReceipt(null);
    setAssignRefreshFailed(false);
    setAssignRefreshError(null);
  };

  const handleStartTabletOnboarding = (app: BusinessOnboardingApplication) => {
    if (
      !app.executiveAssignment &&
      app.status === 'Approved – Onboarding Pending'
    ) {
      openAssignModal(app);
    } else {
      navigate(
        `/super-admin/people/business-onboarding/${app.id}/tablet-onboarding`
      );
    }
  };

  const handleActivateApplication = (app: BusinessOnboardingApplication) => {
    setSelectedApp(app);
    setActivateError(null);
    setActivationSucceeded(false);
    setDeliverySummary(null);
    setShowActivateModal(true);
  };

  const closeActivateModal = () => {
    if (isActivating) return;
    setShowActivateModal(false);
    setActivateError(null);
    setActivationSucceeded(false);
    setDeliverySummary(null);
  };

  const refreshAfterActivation = async (
    applicationId: string
  ): Promise<BusinessOnboardingApplication | null> => {
    const detailed = await fetchOnboardingApplicationDetail(applicationId);
    setSelectedApp(detailed);
    // Refresh current list page with the active filter; app may leave filtered results.
    const token = pageTokenStack[pageIndex] ?? null;
    await loadPage({
      status: filters.status,
      pageToken: token,
      pageIndex,
      quiet: true,
    });
    return detailed;
  };

  const refreshAfterApproval = async (applicationId: string) => {
    const detailed = await fetchOnboardingApplicationDetail(applicationId);
    setSelectedApp(detailed);
    const token = pageTokenStack[pageIndex] ?? null;
    await loadPage({
      status: filters.status,
      pageToken: token,
      pageIndex,
      quiet: true,
    });
    return detailed;
  };

  const handleRetryApproveRefresh = async () => {
    if (!selectedApp || !approvalSucceeded || isApproveRefreshing) return;
    setIsApproveRefreshing(true);
    setApproveRefreshError(null);
    try {
      await refreshAfterApproval(selectedApp.id);
      setApproveRefreshFailed(false);
      showToast('Approved application refreshed.', 'info');
    } catch (err) {
      setApproveRefreshFailed(true);
      setApproveRefreshError(mapBusinessOnboardingAdminReadError(err).message);
    } finally {
      setIsApproveRefreshing(false);
    }
  };

  const handleConfirmApprove = async () => {
    if (!selectedApp || isApproving || approvalSucceeded) return;
    setApproveError(null);
    setIsApproving(true);
    try {
      const receipt = await approveBusinessOnboardingApplication(selectedApp.id);
      setApprovalReceipt(receipt);
      setApprovalSucceeded(true);
      showToast(
        `Application approved. Business ID ${receipt.businessId} & Owner ID ${receipt.businessOwnerId}.`
      );

      try {
        await refreshAfterApproval(selectedApp.id);
        setApproveRefreshFailed(false);
        setApproveRefreshError(null);
      } catch (refreshErr) {
        setApproveRefreshFailed(true);
        setApproveRefreshError(
          mapBusinessOnboardingAdminReadError(refreshErr).message
        );
      }
    } catch (err) {
      // Keep prior status; show actionable error in the existing dialog.
      setApproveError(mapBusinessOnboardingApproveError(err).message);
    } finally {
      setIsApproving(false);
    }
  };

  const refreshAfterAssign = async (applicationId: string) => {
    const detailed = await fetchOnboardingApplicationDetail(applicationId);
    setSelectedApp(detailed);
    // Keep active status filter; application may leave the filtered page list.
    const token = pageTokenStack[pageIndex] ?? null;
    await loadPage({
      status: filters.status,
      pageToken: token,
      pageIndex,
      quiet: true,
    });
    return detailed;
  };

  const handleRetryAssignRefresh = async () => {
    if (!selectedApp || !assignmentSucceeded || isAssignRefreshing) return;
    setIsAssignRefreshing(true);
    setAssignRefreshError(null);
    try {
      await refreshAfterAssign(selectedApp.id);
      setAssignRefreshFailed(false);
      showToast('Assigned application refreshed.', 'info');
    } catch (err) {
      setAssignRefreshFailed(true);
      setAssignRefreshError(mapBusinessOnboardingAdminReadError(err).message);
    } finally {
      setIsAssignRefreshing(false);
    }
  };

  const handleConfirmAssign = async (data: {
    executiveId: string;
    scheduledOnboardingLocal: string;
    appointmentNotes?: string;
  }) => {
    if (!selectedApp || isAssigning || assignmentSucceeded) return;
    setAssignError(null);
    setIsAssigning(true);
    try {
      const receipt = await assignBusinessOnboardingExecutive({
        applicationId: selectedApp.id,
        executiveId: data.executiveId,
        scheduledOnboardingLocal: data.scheduledOnboardingLocal,
        appointmentNotes: data.appointmentNotes,
      });
      setAssignmentReceipt(receipt);
      setAssignmentSucceeded(true);
      showToast(
        `Assigned to ${receipt.executiveAssignment.executiveName}. Status is now Onboarding in Progress.`
      );

      try {
        await refreshAfterAssign(selectedApp.id);
        setAssignRefreshFailed(false);
        setAssignRefreshError(null);
      } catch (refreshErr) {
        setAssignRefreshFailed(true);
        setAssignRefreshError(
          mapBusinessOnboardingAdminReadError(refreshErr).message
        );
      }
    } catch (err) {
      setAssignError(mapBusinessOnboardingAssignError(err).message);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleConfirmActivate = async () => {
    if (!selectedApp || isActivating || activationSucceeded) return;
    setActivateError(null);
    setIsActivating(true);
    try {
      const receipt = await activateBusinessOnboardingApplication(selectedApp.id);
      setDeliverySummary(receipt.passcodeSetupDelivery);
      setActivationSucceeded(true);
      showToast(
        `Business ${selectedApp.websiteData.businessName} is now Active.`
      );
      window.setTimeout(() => {
        showToast(
          passcodeSetupDeliveryOutcomeMessage(receipt.passcodeSetupDelivery),
          receipt.passcodeSetupDelivery.outcome === 'sent' ||
            receipt.passcodeSetupDelivery.outcome === 'already_sent'
            ? 'success'
            : 'info'
        );
      }, 4500);

      try {
        await refreshAfterActivation(selectedApp.id);
      } catch (refreshErr) {
        showToast(
          mapBusinessOnboardingAdminReadError(refreshErr).message,
          'info'
        );
      }
    } catch (err) {
      setActivateError(mapBusinessOnboardingActivationError(err).message);
    } finally {
      setIsActivating(false);
    }
  };

  const canGoPrevious = pageIndex > 0;
  const canGoNext = Boolean(nextPageToken);

  const handlePreviousPage = () => {
    if (!canGoPrevious || isLoading) return;
    const prevIndex = pageIndex - 1;
    const prevToken = pageTokenStack[prevIndex] ?? null;
    void loadPage({
      status: filters.status,
      pageToken: prevToken,
      pageIndex: prevIndex,
    });
  };

  const handleNextPage = () => {
    if (!canGoNext || !nextPageToken || isLoading) return;
    const tokenToUse = nextPageToken;
    const newIndex = pageIndex + 1;
    setPageTokenStack((prev) => {
      const next = prev.slice(0, pageIndex + 1);
      next[newIndex] = tokenToUse;
      return next;
    });
    void loadPage({
      status: filters.status,
      pageToken: tokenToUse,
      pageIndex: newIndex,
    });
  };

  return (
    <div
      id="business-onboarding-page-container"
      className="w-full flex-1 flex flex-col min-h-0 h-full gap-2.5 sm:gap-3 px-3 sm:px-6 pt-1.5 pb-3 sm:pb-4 overflow-hidden"
    >
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-xl border border-slate-700 animate-in slide-in-from-bottom-2 duration-150">
          <CheckCircle2 size={15} className="text-teal-400" />
          <span>{toastMessage.text}</span>
        </div>
      )}

      <div
        id="frozen-business-onboarding-kpi-filter-section"
        className="shrink-0 bg-[#FAFAFA] space-y-2 sm:space-y-2.5 transition-all z-20"
      >
        <section aria-label="Business Onboarding Metrics Summary">
          <BusinessOnboardingKPICards
            summary={summary}
            selectedStatus={filters.status}
            onSelectStatus={handleSelectStatus}
          />
        </section>

        <section aria-label="Business Onboarding Filters">
          <BusinessOnboardingFilterBar
            filters={filters}
            onFilterChange={handleFilterChange}
            onClearFilters={handleClearFilters}
            onRefresh={handleRefresh}
            isFiltered={hasActiveFilters}
            isRefreshing={isRefreshing}
            applicationsToExport={displayedApplications}
            localSignUpBlocked={liveSuperAdmin}
            onOpenWebsiteSignUp={() => {
              if (isLiveFirebaseSuperAdminSession(currentUser)) return;
              setShowWebsiteSignUpModal(true);
            }}
          />
        </section>
      </div>

      {listError && (
        <div
          role="alert"
          className="shrink-0 px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-medium flex items-start gap-2"
        >
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span>{listError}</span>
        </div>
      )}

      <section
        aria-label="Business Onboarding Table"
        className="flex-1 min-h-0 flex flex-col gap-2"
      >
        <BusinessOnboardingTable
          applications={displayedApplications}
          loading={isLoading}
          onViewDetails={handleViewDetails}
          onReviewApplication={handleReviewApplication}
          onStartTabletOnboarding={handleStartTabletOnboarding}
          onActivateApplication={handleActivateApplication}
          onResetFilters={handleClearFilters}
          hasActiveFilters={hasActiveFilters}
        />

        {!isLoading && !listError && (
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-[11px] text-slate-500">
              Showing {displayedApplications.length} application
              {displayedApplications.length === 1 ? '' : 's'}
              {filters.status !== 'ALL' ? ` · Status: ${filters.status}` : ''}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePreviousPage}
                disabled={!canGoPrevious || isLoading || isRefreshing}
                className="px-2.5 py-1 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              <span className="text-xs font-semibold text-gray-700 px-2">
                Page {pageIndex + 1}
              </span>
              <button
                type="button"
                onClick={handleNextPage}
                disabled={!canGoNext || isLoading || isRefreshing}
                className="px-2.5 py-1 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {selectedApp && (
        <>
          <ApproveApplicationModal
            application={selectedApp}
            isOpen={showApproveModal}
            onClose={closeApproveModal}
            onConfirm={() => void handleConfirmApprove()}
            isSubmitting={isApproving}
            errorMessage={approveError}
            approvalSucceeded={approvalSucceeded}
            approvalReceipt={approvalReceipt}
            refreshFailed={approveRefreshFailed}
            refreshErrorMessage={approveRefreshError}
            isRefreshing={isApproveRefreshing}
            onRetryRefresh={() => void handleRetryApproveRefresh()}
          />
          <AssignExecutiveModal
            application={selectedApp}
            isOpen={showAssignModal}
            onClose={closeAssignModal}
            onAssign={(data) => void handleConfirmAssign(data)}
            isSubmitting={isAssigning}
            errorMessage={assignError}
            assignmentSucceeded={assignmentSucceeded}
            assignmentReceipt={assignmentReceipt}
            refreshFailed={assignRefreshFailed}
            refreshErrorMessage={assignRefreshError}
            isRefreshing={isAssignRefreshing}
            onRetryRefresh={() => void handleRetryAssignRefresh()}
          />
          <ActivateBusinessModal
            application={selectedApp}
            isOpen={showActivateModal}
            onClose={closeActivateModal}
            onConfirm={() => void handleConfirmActivate()}
            isSubmitting={isActivating}
            errorMessage={activateError}
            activationSucceeded={activationSucceeded}
            deliverySummary={deliverySummary}
          />
          <ActivationEmailPreviewModal
            application={selectedApp}
            isOpen={showEmailPreviewModal}
            onClose={() => setShowEmailPreviewModal(false)}
          />
        </>
      )}

      <WebsiteBusinessOwnerSignUpModal
        isOpen={showWebsiteSignUpModal}
        onClose={() => setShowWebsiteSignUpModal(false)}
        onSuccess={() => {
          showToast(
            'New application submitted from Website. Refresh the live list to see server records.',
            'info'
          );
        }}
      />
    </div>
  );
};

export default BusinessOnboardingPage;
