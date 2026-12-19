import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  User,
  Phone,
  Mail,
  MapPin,
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Tablet,
  FileCheck,
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  Calendar,
  CreditCard,
  FileText,
  Eye,
  ExternalLink,
  Lock,
  PenTool,
  Ban,
} from 'lucide-react';
import {
  BusinessOnboardingApplication,
  OnboardingApplicationStatus,
} from '../types/businessOnboarding';
import { activateBusinessOnboardingApplication } from '../services/businessOnboardingActivationService';
import { approveBusinessOnboardingApplication } from '../services/businessOnboardingApproveService';
import { assignBusinessOnboardingExecutive } from '../services/businessOnboardingAssignService';
import { requestBusinessOnboardingMoreInfo } from '../services/businessOnboardingMoreInfoService';
import { rejectBusinessOnboardingApplication } from '../services/businessOnboardingRejectService';
import { withdrawBusinessOnboardingApplication } from '../services/businessOnboardingWithdrawService';
import { returnBusinessOnboardingForCorrection } from '../services/businessOnboardingReturnCorrectionService';
import { fetchOnboardingApplicationDetail } from '../services/businessOnboardingAdminReadService';
import {
  getBusinessOnboardingAdminEvidence,
  getBusinessOnboardingAdminEvidenceImage,
} from '../services/businessOnboardingAdminEvidenceService';
import { getBusinessOnboardingAdminCapturedDetails } from '../services/businessOnboardingAdminCapturedDetailsService';
import { retryBusinessOwnerPasscodeSetupEmail } from '../services/businessOnboardingPasscodeSetupEmailRetryService';
import {
  mapBusinessOnboardingActivationError,
  passcodeSetupDeliveryOutcomeMessage,
} from '../auth/businessOnboardingActivation';
import { mapBusinessOnboardingPasscodeSetupEmailRetryError } from '../auth/businessOnboardingPasscodeSetupEmailRetry';
import { isLiveFirebaseSuperAdminSession } from '../auth/liveSuperAdminSession';
import { mapBusinessOnboardingApproveError } from '../auth/businessOnboardingApprove';
import { mapBusinessOnboardingAssignError } from '../auth/businessOnboardingAssign';
import { mapBusinessOnboardingMoreInfoError } from '../auth/businessOnboardingMoreInfo';
import { mapBusinessOnboardingRejectError } from '../auth/businessOnboardingReject';
import { mapBusinessOnboardingWithdrawError } from '../auth/businessOnboardingWithdraw';
import { mapBusinessOnboardingReturnCorrectionError } from '../auth/businessOnboardingReturnCorrection';
import {
  mapBusinessOnboardingAdminReadError,
  savedPasscodeSetupDeliveryMessage,
} from '../auth/businessOnboardingAdminRead';
import { mapBusinessOnboardingEvidenceError } from '../auth/businessOnboardingAdminEvidence';
import { mapBusinessOnboardingAdminCapturedDetailsError } from '../auth/businessOnboardingAdminCapturedDetails';
import { receiptForEvidenceType } from '../auth/businessOnboardingEvidence';
import type { ActivatePasscodeSetupDeliverySummary } from '../types/businessOnboardingActivation';
import type {
  BusinessOnboardingPasscodeSetupEmailRetryErrorKind,
  RetryBusinessOwnerPasscodeSetupEmailResponse,
} from '../types/businessOnboardingPasscodeSetupEmailRetry';
import { isPasscodeSetupEmailRetryOfferStatus } from '../types/businessOnboardingPasscodeSetupEmailRetry';
import type { ApproveBusinessOnboardingApplicationResponse } from '../types/businessOnboardingApprove';
import type { AssignBusinessOnboardingExecutiveResponse } from '../types/businessOnboardingAssign';
import type { RequestBusinessOnboardingMoreInfoResponse } from '../types/businessOnboardingMoreInfo';
import type {
  BusinessOnboardingRejectErrorKind,
  RejectBusinessOnboardingApplicationResponse,
} from '../types/businessOnboardingReject';
import type {
  BusinessOnboardingWithdrawErrorKind,
  WithdrawBusinessOnboardingApplicationResponse,
} from '../types/businessOnboardingWithdraw';
import { isWithdrawableOnboardingStatus } from '../types/businessOnboardingWithdraw';
import type {
  BusinessOnboardingReturnCorrectionErrorKind,
  ReturnBusinessOnboardingForCorrectionResponse,
} from '../types/businessOnboardingReturnCorrection';
import type {
  BusinessOnboardingEvidenceImageType,
  EvidenceImagePreview,
} from '../types/businessOnboardingEvidence';
import type { GetBusinessOnboardingAdminEvidenceResponse } from '../types/businessOnboardingAdminEvidence';
import { isAdminEvidenceReviewableStatus } from '../types/businessOnboardingAdminEvidence';
import type { GetBusinessOnboardingAdminCapturedDetailsResponse } from '../types/businessOnboardingAdminCapturedDetails';
import { ApproveApplicationModal } from '../components/business-onboarding/ApproveApplicationModal';
import { AssignExecutiveModal } from '../components/business-onboarding/AssignExecutiveModal';
import { RequestMoreInfoModal } from '../components/business-onboarding/RequestMoreInfoModal';
import { RejectApplicationModal } from '../components/business-onboarding/RejectApplicationModal';
import { WithdrawApplicationModal } from '../components/business-onboarding/WithdrawApplicationModal';
import { ActivateBusinessModal } from '../components/business-onboarding/ActivateBusinessModal';
import { ReturnForCorrectionModal } from '../components/business-onboarding/ReturnForCorrectionModal';
import { ActivationEmailPreviewModal } from '../components/business-onboarding/ActivationEmailPreviewModal';
import { IssueOwnerInitialPasscodePanel } from '../components/business-onboarding/IssueOwnerInitialPasscodePanel';
import { CashPickupProviderApprovalsPanel } from '../components/business-onboarding/CashPickupProviderApprovalsPanel';
import { formatLusakaDateTime } from '../data/termsAndConditionsData';
import { useAuth } from '../context/AuthContext';
import { BUSINESS_ID_PATTERN } from '../types/businessCashPickupProviderApprovals';

function displayCapturedText(value: string | null | undefined): string {
  return value == null || value === '' ? 'Not provided' : value;
}

/** Preserves valid zero counts; null/undefined → Not provided. */
function displayCapturedCount(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Not provided';
  return String(value);
}

export const BusinessOnboardingDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const liveSuperAdmin = isLiveFirebaseSuperAdminSession(currentUser);
  const sessionKey = `${currentUser?.uid || ''}|${liveSuperAdmin ? 'sa' : 'local'}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [application, setApplication] = useState<BusinessOnboardingApplication | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [adminEvidence, setAdminEvidence] =
    useState<GetBusinessOnboardingAdminEvidenceResponse | null>(null);
  const [evidenceLoadError, setEvidenceLoadError] = useState<string | null>(
    null
  );
  const [isLoadingEvidence, setIsLoadingEvidence] = useState(false);
  const [evidencePreviews, setEvidencePreviews] = useState<
    Partial<Record<BusinessOnboardingEvidenceImageType, EvidenceImagePreview>>
  >({});
  const [evidencePreviewErrors, setEvidencePreviewErrors] = useState<
    Partial<Record<BusinessOnboardingEvidenceImageType, string>>
  >({});
  const [evidencePreviewLoading, setEvidencePreviewLoading] = useState<
    Partial<Record<BusinessOnboardingEvidenceImageType, boolean>>
  >({});
  const evidenceRequestGenRef = useRef(0);
  const adminEvidenceRef =
    useRef<GetBusinessOnboardingAdminEvidenceResponse | null>(null);
  /** Only one Admin evidence image request at a time. */
  const previewRequestGenRef = useRef(0);

  const [adminCapturedDetails, setAdminCapturedDetails] =
    useState<GetBusinessOnboardingAdminCapturedDetailsResponse | null>(null);
  const [capturedDetailsLoadError, setCapturedDetailsLoadError] = useState<
    string | null
  >(null);
  const [isLoadingCapturedDetails, setIsLoadingCapturedDetails] =
    useState(false);
  const capturedDetailsRequestGenRef = useRef(0);

  // Modals state
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showRequestInfoModal, setShowRequestInfoModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [showActivateModal, setShowActivateModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [showEmailPreviewModal, setShowEmailPreviewModal] = useState(false);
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
  const [isRequestingMoreInfo, setIsRequestingMoreInfo] = useState(false);
  const [moreInfoError, setMoreInfoError] = useState<string | null>(null);
  const [moreInfoSucceeded, setMoreInfoSucceeded] = useState(false);
  const [moreInfoReceipt, setMoreInfoReceipt] =
    useState<RequestBusinessOnboardingMoreInfoResponse | null>(null);
  const [moreInfoRefreshFailed, setMoreInfoRefreshFailed] = useState(false);
  const [moreInfoRefreshError, setMoreInfoRefreshError] = useState<
    string | null
  >(null);
  const [isMoreInfoRefreshing, setIsMoreInfoRefreshing] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejectErrorKind, setRejectErrorKind] =
    useState<BusinessOnboardingRejectErrorKind | null>(null);
  const [rejectionSucceeded, setRejectionSucceeded] = useState(false);
  const [rejectionReceipt, setRejectionReceipt] =
    useState<RejectBusinessOnboardingApplicationResponse | null>(null);
  const [rejectRefreshFailed, setRejectRefreshFailed] = useState(false);
  const [rejectRefreshError, setRejectRefreshError] = useState<string | null>(
    null
  );
  const [isRejectRefreshing, setIsRejectRefreshing] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawErrorKind, setWithdrawErrorKind] =
    useState<BusinessOnboardingWithdrawErrorKind | null>(null);
  const [withdrawalSucceeded, setWithdrawalSucceeded] = useState(false);
  const [withdrawalReceipt, setWithdrawalReceipt] =
    useState<WithdrawBusinessOnboardingApplicationResponse | null>(null);
  const [withdrawRefreshFailed, setWithdrawRefreshFailed] = useState(false);
  const [withdrawRefreshError, setWithdrawRefreshError] = useState<
    string | null
  >(null);
  const [isWithdrawRefreshing, setIsWithdrawRefreshing] = useState(false);
  const [isReturning, setIsReturning] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);
  const [returnErrorKind, setReturnErrorKind] =
    useState<BusinessOnboardingReturnCorrectionErrorKind | null>(null);
  const [returnSucceeded, setReturnSucceeded] = useState(false);
  const [returnReceipt, setReturnReceipt] =
    useState<ReturnBusinessOnboardingForCorrectionResponse | null>(null);
  const [returnRefreshFailed, setReturnRefreshFailed] = useState(false);
  const [returnRefreshError, setReturnRefreshError] = useState<string | null>(
    null
  );
  const [isReturnRefreshing, setIsReturnRefreshing] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [activateError, setActivateError] = useState<string | null>(null);
  const [activationSucceeded, setActivationSucceeded] = useState(false);
  const [deliverySummary, setDeliverySummary] =
    useState<ActivatePasscodeSetupDeliverySummary | null>(null);

  const [isRetryingSetupEmail, setIsRetryingSetupEmail] = useState(false);
  const [retrySetupEmailError, setRetrySetupEmailError] = useState<
    string | null
  >(null);
  const [retrySetupEmailErrorKind, setRetrySetupEmailErrorKind] =
    useState<BusinessOnboardingPasscodeSetupEmailRetryErrorKind | null>(null);
  const [retrySetupEmailSucceeded, setRetrySetupEmailSucceeded] =
    useState(false);
  const [retrySetupEmailReceipt, setRetrySetupEmailReceipt] =
    useState<RetryBusinessOwnerPasscodeSetupEmailResponse | null>(null);
  const [retrySetupEmailRefreshFailed, setRetrySetupEmailRefreshFailed] =
    useState(false);
  const [retrySetupEmailRefreshError, setRetrySetupEmailRefreshError] =
    useState<string | null>(null);
  const [isRetrySetupEmailRefreshing, setIsRetrySetupEmailRefreshing] =
    useState(false);

  // Active subtab in detail page
  const [activeTab, setActiveTab] = useState<'overview' | 'documents' | 'tablet_draft' | 'audit_trail'>('overview');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const clearEvidencePreviews = useCallback(() => {
    previewRequestGenRef.current += 1;
    setEvidencePreviews({});
    setEvidencePreviewErrors({});
    setEvidencePreviewLoading({});
  }, []);

  const clearAdminEvidenceState = useCallback(() => {
    evidenceRequestGenRef.current += 1;
    previewRequestGenRef.current += 1;
    adminEvidenceRef.current = null;
    setAdminEvidence(null);
    setEvidenceLoadError(null);
    setIsLoadingEvidence(false);
    clearEvidencePreviews();
  }, [clearEvidencePreviews]);

  const clearAdminCapturedDetailsState = useCallback(() => {
    capturedDetailsRequestGenRef.current += 1;
    setAdminCapturedDetails(null);
    setCapturedDetailsLoadError(null);
    setIsLoadingCapturedDetails(false);
  }, []);

  const clearRetrySetupEmailUi = useCallback(() => {
    setIsRetryingSetupEmail(false);
    setRetrySetupEmailError(null);
    setRetrySetupEmailErrorKind(null);
    setRetrySetupEmailSucceeded(false);
    setRetrySetupEmailReceipt(null);
    setRetrySetupEmailRefreshFailed(false);
    setRetrySetupEmailRefreshError(null);
    setIsRetrySetupEmailRefreshing(false);
  }, []);

  const clearWithdrawUi = useCallback(() => {
    setShowWithdrawModal(false);
    setIsWithdrawing(false);
    setWithdrawError(null);
    setWithdrawErrorKind(null);
    setWithdrawalSucceeded(false);
    setWithdrawalReceipt(null);
    setWithdrawRefreshFailed(false);
    setWithdrawRefreshError(null);
    setIsWithdrawRefreshing(false);
    setToastMessage(null);
  }, []);

  const clearAdminReviewState = useCallback(() => {
    clearAdminEvidenceState();
    clearAdminCapturedDetailsState();
  }, [clearAdminEvidenceState, clearAdminCapturedDetailsState]);

  const loadAdminCapturedDetails = useCallback(
    async (applicationId: string, status: string) => {
      if (!isAdminEvidenceReviewableStatus(status)) {
        clearAdminCapturedDetailsState();
        return null;
      }
      const gen = ++capturedDetailsRequestGenRef.current;
      setIsLoadingCapturedDetails(true);
      setCapturedDetailsLoadError(null);
      try {
        const next =
          await getBusinessOnboardingAdminCapturedDetails(applicationId);
        if (gen !== capturedDetailsRequestGenRef.current) return null;
        setAdminCapturedDetails(next);
        return next;
      } catch (err) {
        if (gen !== capturedDetailsRequestGenRef.current) return null;
        setAdminCapturedDetails(null);
        setCapturedDetailsLoadError(
          mapBusinessOnboardingAdminCapturedDetailsError(err).message
        );
        return null;
      } finally {
        if (gen === capturedDetailsRequestGenRef.current) {
          setIsLoadingCapturedDetails(false);
        }
      }
    },
    [clearAdminCapturedDetailsState]
  );

  const loadAdminEvidence = useCallback(
    async (applicationId: string, status: string) => {
      if (!isAdminEvidenceReviewableStatus(status)) {
        clearAdminEvidenceState();
        return null;
      }
      const gen = ++evidenceRequestGenRef.current;
      setIsLoadingEvidence(true);
      setEvidenceLoadError(null);
      try {
        const next = await getBusinessOnboardingAdminEvidence(applicationId);
        if (gen !== evidenceRequestGenRef.current) return null;
        adminEvidenceRef.current = next;
        setAdminEvidence(next);
        setEvidencePreviews((prev) => {
          const kept: typeof prev = {};
          (
            Object.keys(prev) as BusinessOnboardingEvidenceImageType[]
          ).forEach((key) => {
            const preview = prev[key];
            const receipt = receiptForEvidenceType(next, key);
            if (
              preview &&
              receipt &&
              preview.sourceContentSha256 === receipt.contentSha256
            ) {
              kept[key] = preview;
            }
          });
          return kept;
        });
        return next;
      } catch (err) {
        if (gen !== evidenceRequestGenRef.current) return null;
        adminEvidenceRef.current = null;
        setAdminEvidence(null);
        setEvidenceLoadError(mapBusinessOnboardingEvidenceError(err).message);
        clearEvidencePreviews();
        return null;
      } finally {
        if (gen === evidenceRequestGenRef.current) {
          setIsLoadingEvidence(false);
        }
      }
    },
    [clearAdminEvidenceState, clearEvidencePreviews]
  );

  const openAdminEvidencePreview = async (
    evidenceType: BusinessOnboardingEvidenceImageType
  ) => {
    const evidence = adminEvidenceRef.current;
    if (!evidence) return;
    const receipt = receiptForEvidenceType(evidence, evidenceType);
    if (!receipt) return;

    const existing = evidencePreviews[evidenceType];
    if (
      existing &&
      existing.sourceContentSha256 === receipt.contentSha256
    ) {
      return;
    }

    const requestGen = ++previewRequestGenRef.current;
    const applicationId = evidence.applicationId;
    const expectedSha = receipt.contentSha256;
    setEvidencePreviewLoading({ [evidenceType]: true });
    setEvidencePreviewErrors((prev) => {
      const next = { ...prev };
      delete next[evidenceType];
      return next;
    });

    try {
      const image = await getBusinessOnboardingAdminEvidenceImage({
        applicationId,
        evidenceType,
      });
      if (requestGen !== previewRequestGenRef.current) return;
      const currentReceipt = receiptForEvidenceType(
        adminEvidenceRef.current,
        evidenceType
      );
      if (
        !currentReceipt ||
        image.sourceContentSha256 !== currentReceipt.contentSha256 ||
        image.sourceContentSha256 !== expectedSha
      ) {
        return;
      }
      setEvidencePreviews({
        [evidenceType]: {
          evidenceType,
          sourceContentSha256: image.sourceContentSha256,
          dataUrl: `data:image/jpeg;base64,${image.imageBase64}`,
        },
      });
    } catch (err) {
      if (requestGen !== previewRequestGenRef.current) return;
      setEvidencePreviewErrors((prev) => ({
        ...prev,
        [evidenceType]: mapBusinessOnboardingEvidenceError(err).message,
      }));
    } finally {
      if (requestGen === previewRequestGenRef.current) {
        setEvidencePreviewLoading({});
      }
    }
  };

  const loadDetail = async (applicationId: string, quiet = false) => {
    if (!quiet) {
      setIsLoading(true);
      setLoadError(null);
    }
    try {
      const app = await fetchOnboardingApplicationDetail(applicationId);
      setApplication(app);
      setLoadError(null);
      if (!quiet) setIsLoading(false);
      // Evidence / captured details are secondary — do not block the detail shell.
      void Promise.all([
        loadAdminEvidence(app.id, app.status),
        loadAdminCapturedDetails(app.id, app.status),
      ]);
      return app;
    } catch (err) {
      const mapped = mapBusinessOnboardingAdminReadError(err);
      if (!quiet) {
        setApplication(null);
        setLoadError(mapped.message);
        clearAdminReviewState();
      } else {
        showToast(mapped.message);
      }
      return null;
    } finally {
      if (!quiet) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!id) {
      setApplication(null);
      setIsLoading(false);
      setLoadError('Onboarding application not found.');
      clearAdminReviewState();
      clearRetrySetupEmailUi();
      clearWithdrawUi();
      return;
    }
    clearAdminReviewState();
    clearRetrySetupEmailUi();
    clearWithdrawUi();
    void loadDetail(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when route id changes
  }, [id]);

  // Clear Admin review payloads when the Admin signs out or leaves Super Admin.
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'super_admin') {
      clearAdminReviewState();
    }
  }, [currentUser, clearAdminReviewState]);

  // Discard in-flight withdraw UI when the Auth session key changes.
  useEffect(() => {
    clearWithdrawUi();
  }, [sessionKey, clearWithdrawUi]);

  useEffect(() => {
    return () => {
      clearAdminReviewState();
    };
  }, [clearAdminReviewState]);

  if (isLoading) {
    return (
      <div
        className={
          liveSuperAdmin
            ? 'p-4 sm:p-6 lg:p-8 w-full text-center space-y-3'
            : 'p-8 max-w-5xl mx-auto text-center space-y-3'
        }
      >
        <div className="inline-block animate-spin w-6 h-6 border-2 border-[#0D93AA] border-t-transparent rounded-full" />
        <p className="text-xs text-slate-500">Loading onboarding application…</p>
      </div>
    );
  }

  if (!application) {
    return (
      <div
        className={
          liveSuperAdmin
            ? 'p-4 sm:p-6 lg:p-8 w-full'
            : 'p-8 max-w-5xl mx-auto text-center space-y-4'
        }
      >
        <div
          className={
            liveSuperAdmin
              ? 'bg-white border border-gray-100 rounded-2xl p-6 space-y-3 shadow-sm'
              : 'space-y-4'
          }
        >
          <h2 className="text-base font-bold text-slate-900">Application Not Found</h2>
          <p className="text-xs text-slate-500">
            {loadError || 'The requested onboarding record could not be found.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/super-admin/people/business-onboarding')}
            className="px-4 py-2 bg-[#0D93AA] text-white rounded-xl text-xs font-semibold"
          >
            Back to Onboarding Directory
          </button>
        </div>
      </div>
    );
  }

  const openApproveModal = () => {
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

  const handleRetryApproveRefresh = async () => {
    if (!approvalSucceeded || isApproveRefreshing) return;
    setIsApproveRefreshing(true);
    setApproveRefreshError(null);
    const refreshed = await loadDetail(application.id, true);
    if (refreshed) {
      setApproveRefreshFailed(false);
      showToast('Approved application refreshed.');
    } else {
      setApproveRefreshFailed(true);
      setApproveRefreshError(
        'Could not refresh the approved application. Retry without approving again.'
      );
    }
    setIsApproveRefreshing(false);
  };

  const handleApprove = async () => {
    if (isApproving || approvalSucceeded) return;
    setApproveError(null);
    setIsApproving(true);
    try {
      const receipt = await approveBusinessOnboardingApplication(application.id);
      setApprovalReceipt(receipt);
      setApprovalSucceeded(true);
      showToast(
        `Approved! Business ID ${receipt.businessId} & Owner ID ${receipt.businessOwnerId}.`
      );

      const refreshed = await loadDetail(application.id, true);
      if (refreshed) {
        setApproveRefreshFailed(false);
        setApproveRefreshError(null);
      } else {
        setApproveRefreshFailed(true);
        setApproveRefreshError(
          'Approval succeeded, but refreshing detail failed. Retry refresh without approving again.'
        );
      }
    } catch (err) {
      setApproveError(mapBusinessOnboardingApproveError(err).message);
    } finally {
      setIsApproving(false);
    }
  };

  const openAssignModal = () => {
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

  const handleRetryAssignRefresh = async () => {
    if (!assignmentSucceeded || isAssignRefreshing) return;
    setIsAssignRefreshing(true);
    setAssignRefreshError(null);
    const refreshed = await loadDetail(application.id, true);
    if (refreshed) {
      setAssignRefreshFailed(false);
      showToast('Assigned application refreshed.');
    } else {
      setAssignRefreshFailed(true);
      setAssignRefreshError(
        'Could not refresh the assigned application. Retry without assigning again.'
      );
    }
    setIsAssignRefreshing(false);
  };

  const handleAssign = async (data: {
    executiveId: string;
    scheduledOnboardingLocal: string;
    appointmentNotes?: string;
  }) => {
    if (isAssigning || assignmentSucceeded) return;
    setAssignError(null);
    setIsAssigning(true);
    try {
      const receipt = await assignBusinessOnboardingExecutive({
        applicationId: application.id,
        executiveId: data.executiveId,
        scheduledOnboardingLocal: data.scheduledOnboardingLocal,
        appointmentNotes: data.appointmentNotes,
      });
      setAssignmentReceipt(receipt);
      setAssignmentSucceeded(true);
      showToast(
        application.status === 'Returned for Correction'
          ? `Rescheduled with ${receipt.executiveAssignment.executiveName}. Onboarding in progress.`
          : `Assigned to ${receipt.executiveAssignment.executiveName}. Onboarding in progress.`
      );

      // Refresh in background so a slow evidence preload cannot stick the modal.
      void (async () => {
        const refreshed = await loadDetail(application.id, true);
        if (refreshed) {
          setAssignRefreshFailed(false);
          setAssignRefreshError(null);
        } else {
          setAssignRefreshFailed(true);
          setAssignRefreshError(
            'Assignment succeeded, but refreshing detail failed. Retry refresh without assigning again.'
          );
        }
      })();
    } catch (err) {
      setAssignError(mapBusinessOnboardingAssignError(err).message);
    } finally {
      setIsAssigning(false);
    }
  };

  const openRequestInfoModal = () => {
    setMoreInfoError(null);
    setMoreInfoSucceeded(false);
    setMoreInfoReceipt(null);
    setMoreInfoRefreshFailed(false);
    setMoreInfoRefreshError(null);
    setShowRequestInfoModal(true);
  };

  const closeRequestInfoModal = () => {
    if (isRequestingMoreInfo || isMoreInfoRefreshing) return;
    setShowRequestInfoModal(false);
    setMoreInfoError(null);
    setMoreInfoSucceeded(false);
    setMoreInfoReceipt(null);
    setMoreInfoRefreshFailed(false);
    setMoreInfoRefreshError(null);
  };

  const handleRetryMoreInfoRefresh = async () => {
    if (!moreInfoSucceeded || isMoreInfoRefreshing) return;
    setIsMoreInfoRefreshing(true);
    setMoreInfoRefreshError(null);
    const refreshed = await loadDetail(application.id, true);
    if (refreshed) {
      setMoreInfoRefreshFailed(false);
      showToast('Application refreshed.');
    } else {
      setMoreInfoRefreshFailed(true);
      setMoreInfoRefreshError(
        'Could not refresh the application. Retry without sending the request again.'
      );
    }
    setIsMoreInfoRefreshing(false);
  };

  const handleRequestInfo = async (reason: string) => {
    if (isRequestingMoreInfo || moreInfoSucceeded) return;
    setMoreInfoError(null);
    setIsRequestingMoreInfo(true);
    try {
      const receipt = await requestBusinessOnboardingMoreInfo({
        applicationId: application.id,
        reason,
      });
      setMoreInfoReceipt(receipt);
      setMoreInfoSucceeded(true);
      showToast(
        receipt.created
          ? 'Information request recorded. Status is More Information Required.'
          : 'Information request already recorded with the same reason.'
      );

      const refreshed = await loadDetail(application.id, true);
      if (refreshed) {
        setMoreInfoRefreshFailed(false);
        setMoreInfoRefreshError(null);
      } else {
        setMoreInfoRefreshFailed(true);
        setMoreInfoRefreshError(
          'Request succeeded, but refreshing detail failed. Retry refresh without sending again.'
        );
      }
    } catch (err) {
      // Keep entered reason in the dialog; show actionable error.
      setMoreInfoError(mapBusinessOnboardingMoreInfoError(err).message);
    } finally {
      setIsRequestingMoreInfo(false);
    }
  };

  const openRejectModal = () => {
    setRejectError(null);
    setRejectErrorKind(null);
    setRejectionSucceeded(false);
    setRejectionReceipt(null);
    setRejectRefreshFailed(false);
    setRejectRefreshError(null);
    setShowRejectModal(true);
  };

  const closeRejectModal = () => {
    if (isRejecting || isRejectRefreshing) return;
    setShowRejectModal(false);
    setRejectError(null);
    setRejectErrorKind(null);
    setRejectionSucceeded(false);
    setRejectionReceipt(null);
    setRejectRefreshFailed(false);
    setRejectRefreshError(null);
  };

  const handleRetryRejectRefresh = async () => {
    if (!rejectionSucceeded || isRejectRefreshing) return;
    setIsRejectRefreshing(true);
    setRejectRefreshError(null);
    const refreshed = await loadDetail(application.id, true);
    if (refreshed) {
      setRejectRefreshFailed(false);
      showToast('Rejected application refreshed.');
    } else {
      setRejectRefreshFailed(true);
      setRejectRefreshError(
        'Could not refresh the rejected application. Retry without rejecting again.'
      );
    }
    setIsRejectRefreshing(false);
  };

  const handleRefreshApplicationBeforeRejectRetry = async () => {
    if (isRejecting || isRejectRefreshing || rejectionSucceeded) return;
    setIsRejectRefreshing(true);
    const refreshed = await loadDetail(application.id, true);
    if (refreshed) {
      setRejectError(null);
      setRejectErrorKind(null);
      showToast('Application refreshed. Review status before rejecting again.');
    } else {
      setRejectError(
        'Could not refresh the application. Try again before rejecting.'
      );
    }
    setIsRejectRefreshing(false);
  };

  const handleReject = async (reason: string) => {
    if (isRejecting || rejectionSucceeded) return;
    setRejectError(null);
    setRejectErrorKind(null);
    setIsRejecting(true);
    try {
      const receipt = await rejectBusinessOnboardingApplication({
        applicationId: application.id,
        reason,
      });
      setRejectionReceipt(receipt);
      setRejectionSucceeded(true);
      showToast(
        receipt.created
          ? 'Application rejected.'
          : 'Rejection already recorded with the same reason.'
      );

      const refreshed = await loadDetail(application.id, true);
      if (refreshed) {
        setRejectRefreshFailed(false);
        setRejectRefreshError(null);
      } else {
        setRejectRefreshFailed(true);
        setRejectRefreshError(
          'Rejection succeeded, but refreshing detail failed. Retry refresh without rejecting again.'
        );
      }
    } catch (err) {
      const mapped = mapBusinessOnboardingRejectError(err);
      setRejectError(mapped.message);
      setRejectErrorKind(mapped.kind);
    } finally {
      setIsRejecting(false);
    }
  };

  const openWithdrawModal = () => {
    if (!liveSuperAdmin || !application) return;
    if (!isWithdrawableOnboardingStatus(application.status)) return;
    setWithdrawError(null);
    setWithdrawErrorKind(null);
    setWithdrawalSucceeded(false);
    setWithdrawalReceipt(null);
    setWithdrawRefreshFailed(false);
    setWithdrawRefreshError(null);
    setShowWithdrawModal(true);
  };

  const closeWithdrawModal = () => {
    if (isWithdrawing || isWithdrawRefreshing) return;
    setShowWithdrawModal(false);
    setWithdrawError(null);
    setWithdrawErrorKind(null);
    setWithdrawalSucceeded(false);
    setWithdrawalReceipt(null);
    setWithdrawRefreshFailed(false);
    setWithdrawRefreshError(null);
  };

  const handleRetryWithdrawRefresh = async () => {
    if (!withdrawalSucceeded || isWithdrawRefreshing || !application) return;
    const keyAtStart = sessionKeyRef.current;
    setIsWithdrawRefreshing(true);
    setWithdrawRefreshError(null);
    const refreshed = await loadDetail(application.id, true);
    if (keyAtStart !== sessionKeyRef.current) {
      setIsWithdrawRefreshing(false);
      return;
    }
    if (refreshed) {
      setWithdrawRefreshFailed(false);
      showToast('Withdrawn application refreshed.');
    } else {
      setWithdrawRefreshFailed(true);
      setWithdrawRefreshError(
        'Could not refresh the withdrawn application. Retry without withdrawing again.'
      );
    }
    setIsWithdrawRefreshing(false);
  };

  const handleRefreshApplicationBeforeWithdrawRetry = async () => {
    if (
      isWithdrawing ||
      isWithdrawRefreshing ||
      withdrawalSucceeded ||
      !application
    ) {
      return;
    }
    const keyAtStart = sessionKeyRef.current;
    setIsWithdrawRefreshing(true);
    const refreshed = await loadDetail(application.id, true);
    if (keyAtStart !== sessionKeyRef.current) {
      setIsWithdrawRefreshing(false);
      return;
    }
    if (refreshed) {
      setWithdrawError(null);
      setWithdrawErrorKind(null);
      showToast(
        'Application refreshed. Review status before withdrawing again.'
      );
    } else {
      setWithdrawError(
        'Could not refresh the application. Try again before withdrawing.'
      );
    }
    setIsWithdrawRefreshing(false);
  };

  const handleWithdraw = async (reason: string) => {
    if (isWithdrawing || withdrawalSucceeded || !application) return;
    if (!liveSuperAdmin) return;
    const keyAtStart = sessionKeyRef.current;
    setWithdrawError(null);
    setWithdrawErrorKind(null);
    setIsWithdrawing(true);
    try {
      const receipt = await withdrawBusinessOnboardingApplication({
        applicationId: application.id,
        reason,
      });
      if (keyAtStart !== sessionKeyRef.current) return;

      setWithdrawalReceipt(receipt);
      setWithdrawalSucceeded(true);
      showToast(
        receipt.created
          ? 'Application withdrawn.'
          : 'Withdrawal already recorded with the same reason.'
      );

      const refreshed = await loadDetail(application.id, true);
      if (keyAtStart !== sessionKeyRef.current) return;
      if (refreshed) {
        setWithdrawRefreshFailed(false);
        setWithdrawRefreshError(null);
      } else {
        setWithdrawRefreshFailed(true);
        setWithdrawRefreshError(
          'Withdrawal succeeded, but refreshing detail failed. Retry refresh without withdrawing again.'
        );
      }
    } catch (err) {
      if (keyAtStart !== sessionKeyRef.current) return;
      const mapped = mapBusinessOnboardingWithdrawError(err);
      setWithdrawError(mapped.message);
      setWithdrawErrorKind(mapped.kind);
    } finally {
      if (keyAtStart === sessionKeyRef.current) {
        setIsWithdrawing(false);
      }
    }
  };

  const openActivateModal = () => {
    setActivateError(null);
    setActivationSucceeded(false);
    setDeliverySummary(null);
    const applicationEmail = (application?.websiteData.email || '').trim();
    if (liveSuperAdmin && !applicationEmail) {
      setActivateError(
        'Application email is missing. Activation requires the website application email — do not invent an address.'
      );
      setShowActivateModal(true);
      return;
    }
    setShowActivateModal(true);
  };

  const closeActivateModal = () => {
    if (isActivating) return;
    setShowActivateModal(false);
    setActivateError(null);
    setActivationSucceeded(false);
    setDeliverySummary(null);
  };

  const handleActivate = async () => {
    if (isActivating || activationSucceeded) return;
    setActivateError(null);
    const applicationEmail = (application.websiteData.email || '').trim();
    if (liveSuperAdmin && !applicationEmail) {
      setActivateError(
        'Application email is missing. Activation requires the website application email — do not invent an address.'
      );
      return;
    }
    setIsActivating(true);
    try {
      const receipt = await activateBusinessOnboardingApplication(application.id);
      setDeliverySummary(receipt.passcodeSetupDelivery);
      setActivationSucceeded(true);
      showToast(
        `Business ${application.websiteData.businessName} is now Active.`
      );
      window.setTimeout(() => {
        showToast(
          passcodeSetupDeliveryOutcomeMessage(receipt.passcodeSetupDelivery)
        );
      }, 4500);

      // Refresh saved detail (incl. null-safe delivery record) while keeping this application open.
      await loadDetail(application.id, true);
    } catch (err) {
      setActivateError(mapBusinessOnboardingActivationError(err).message);
    } finally {
      setIsActivating(false);
    }
  };

  const handleRetrySetupEmailRefresh = async () => {
    if (isRetrySetupEmailRefreshing || isRetryingSetupEmail) return;
    if (!retrySetupEmailSucceeded && !retrySetupEmailRefreshFailed) return;
    setIsRetrySetupEmailRefreshing(true);
    setRetrySetupEmailRefreshError(null);
    const refreshed = await loadDetail(application.id, true);
    if (refreshed) {
      setRetrySetupEmailRefreshFailed(false);
      if (retrySetupEmailErrorKind === 'failed_precondition') {
        setRetrySetupEmailError(null);
        setRetrySetupEmailErrorKind(null);
      }
      showToast('Passcode setup delivery state refreshed.');
    } else {
      setRetrySetupEmailRefreshFailed(true);
      setRetrySetupEmailRefreshError(
        'Could not refresh saved delivery state. Retry refresh without sending email again.'
      );
    }
    setIsRetrySetupEmailRefreshing(false);
  };

  const handleRetrySetupEmail = async () => {
    if (isRetryingSetupEmail || isRetrySetupEmailRefreshing) return;
    setRetrySetupEmailError(null);
    setRetrySetupEmailErrorKind(null);
    setRetrySetupEmailRefreshFailed(false);
    setRetrySetupEmailRefreshError(null);
    setIsRetryingSetupEmail(true);
    try {
      const receipt = await retryBusinessOwnerPasscodeSetupEmail(
        application.id
      );
      setRetrySetupEmailReceipt(receipt);
      setRetrySetupEmailSucceeded(true);
      showToast(
        passcodeSetupDeliveryOutcomeMessage(receipt.passcodeSetupDelivery)
      );

      const refreshed = await loadDetail(application.id, true);
      if (refreshed) {
        setRetrySetupEmailRefreshFailed(false);
        setRetrySetupEmailRefreshError(null);
      } else {
        // Keep the returned outcome visible; refresh only — do not call email again.
        setRetrySetupEmailRefreshFailed(true);
        setRetrySetupEmailRefreshError(
          'Retry succeeded, but refreshing delivery state failed. Retry refresh without sending email again.'
        );
      }
    } catch (err) {
      const mapped = mapBusinessOnboardingPasscodeSetupEmailRetryError(err);
      setRetrySetupEmailError(mapped.message);
      setRetrySetupEmailErrorKind(mapped.kind);
      if (mapped.kind === 'failed_precondition') {
        // Refresh saved delivery before offering another action.
        const refreshed = await loadDetail(application.id, true);
        if (refreshed) {
          setRetrySetupEmailRefreshFailed(false);
          setRetrySetupEmailRefreshError(null);
        } else {
          setRetrySetupEmailRefreshFailed(true);
          setRetrySetupEmailRefreshError(
            'Could not refresh delivery state after an ineligible retry. Retry refresh without sending email again.'
          );
        }
      }
    } finally {
      setIsRetryingSetupEmail(false);
    }
  };

  const openReturnModal = () => {
    setReturnError(null);
    setReturnErrorKind(null);
    setReturnSucceeded(false);
    setReturnReceipt(null);
    setReturnRefreshFailed(false);
    setReturnRefreshError(null);
    setShowReturnModal(true);
  };

  const closeReturnModal = () => {
    if (isReturning || isReturnRefreshing) return;
    setShowReturnModal(false);
    setReturnError(null);
    setReturnErrorKind(null);
    setReturnSucceeded(false);
    setReturnReceipt(null);
    setReturnRefreshFailed(false);
    setReturnRefreshError(null);
  };

  const handleRetryReturnRefresh = async () => {
    if (!returnSucceeded || isReturnRefreshing) return;
    setIsReturnRefreshing(true);
    setReturnRefreshError(null);
    const refreshed = await loadDetail(application.id, true);
    if (refreshed) {
      setReturnRefreshFailed(false);
      showToast('Returned application refreshed.');
    } else {
      setReturnRefreshFailed(true);
      setReturnRefreshError(
        'Could not refresh the returned application. Retry without returning again.'
      );
    }
    setIsReturnRefreshing(false);
  };

  const handleRefreshApplicationBeforeReturnRetry = async () => {
    if (isReturning || isReturnRefreshing || returnSucceeded) return;
    setIsReturnRefreshing(true);
    const refreshed = await loadDetail(application.id, true);
    if (refreshed) {
      setReturnError(null);
      setReturnErrorKind(null);
      showToast(
        'Application refreshed. Review status before returning again.'
      );
    } else {
      setReturnError(
        'Could not refresh the application. Try again before returning.'
      );
    }
    setIsReturnRefreshing(false);
  };

  const handleReturn = async (reason: string) => {
    if (isReturning || returnSucceeded) return;
    setReturnError(null);
    setReturnErrorKind(null);
    setIsReturning(true);
    try {
      const receipt = await returnBusinessOnboardingForCorrection({
        applicationId: application.id,
        reason,
      });
      setReturnReceipt(receipt);
      setReturnSucceeded(true);
      showToast(
        receipt.created
          ? 'Returned for Executive correction.'
          : 'Correction notes already recorded.'
      );

      const refreshed = await loadDetail(application.id, true);
      if (refreshed) {
        setReturnRefreshFailed(false);
        setReturnRefreshError(null);
      } else {
        setReturnRefreshFailed(true);
        setReturnRefreshError(
          'Return succeeded, but refreshing detail failed. Retry refresh without returning again.'
        );
      }
    } catch (err) {
      const mapped = mapBusinessOnboardingReturnCorrectionError(err);
      setReturnError(mapped.message);
      setReturnErrorKind(mapped.kind);
    } finally {
      setIsReturning(false);
    }
  };

  const submittedMs = Date.parse(application.websiteData.submittedAt);
  const submittedDate = Number.isFinite(submittedMs)
    ? new Date(submittedMs).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : application.websiteData.submittedAt || '—';

  return (
    <div
      className={
        liveSuperAdmin
          ? 'space-y-5 w-full px-4 sm:px-6 py-6 pb-16 text-xs'
          : 'p-4 sm:p-6 lg:p-8 space-y-4 max-w-7xl mx-auto pb-20 w-full text-xs'
      }
    >
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-xl border border-slate-700 animate-in slide-in-from-bottom-2 duration-150">
          <CheckCircle2 size={15} className="text-teal-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div
        className={
          liveSuperAdmin
            ? 'flex flex-wrap items-start justify-between gap-3'
            : 'flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs'
        }
      >
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/super-admin/people/business-onboarding')}
            className={
              liveSuperAdmin
                ? 'mt-1 p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer'
                : 'p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer'
            }
            title="Back to Business Onboarding directory"
            aria-label="Back to Business Onboarding directory"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="min-w-0">
            {liveSuperAdmin ? (
              <p className="text-[11px] font-mono text-slate-400">
                Submitted {submittedDate}
              </p>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                  Business Onboarding Application
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-[11px] font-mono text-slate-500">
                  Submitted {submittedDate}
                </span>
              </div>
            )}
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <h1 className="text-base font-bold text-[#102025]">{application.websiteData.businessName}</h1>
              {application.businessId ? (
                <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 font-mono font-bold text-xs">
                  {application.businessId}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] italic">
                  Pending ID assignment
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Top Action Buttons (State-based) — hidden for Withdrawn */}
        {application.status !== 'Withdrawn' && (
          <div className="flex flex-wrap items-center gap-2">
            {/* If Pending / Under Review / More Info */}
            {(application.status === 'Pending Review' ||
              application.status === 'Under Review' ||
              application.status === 'More Information Required') && (
              <>
                <button
                  type="button"
                  onClick={openRequestInfoModal}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Request More Info
                </button>
                <button
                  type="button"
                  onClick={openRejectModal}
                  className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 transition-colors cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={openApproveModal}
                  className="px-4 py-2 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 size={14} />
                  <span>Approve Application</span>
                </button>
              </>
            )}

            {/* If Approved – Onboarding Pending */}
            {application.status === 'Approved – Onboarding Pending' && (
              <button
                type="button"
                onClick={openAssignModal}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <User size={14} />
                <span>Assign TellerBud Executive</span>
              </button>
            )}

            {/* Returned + Pending Reschedule — same assign callable, new appointment */}
            {application.status === 'Returned for Correction' &&
              application.executiveAssignment?.status ===
                'Pending Reschedule' && (
                <button
                  type="button"
                  onClick={openAssignModal}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Calendar size={14} />
                  <span>Reschedule Appointment</span>
                </button>
              )}

            {/* If Onboarding in Progress or Returned (after schedule is set) */}
            {(application.status === 'Onboarding in Progress' ||
              (application.status === 'Returned for Correction' &&
                application.executiveAssignment?.status !==
                  'Pending Reschedule')) && (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/super-admin/people/business-onboarding/${application.id}/tablet-onboarding`
                  )
                }
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Tablet size={14} />
                <span>Launch Tablet Onboarding Form</span>
              </button>
            )}

            {/* If Submitted for Activation — workflow gates Activate / Return; reviewReady informs evidence review only */}
            {application.status === 'Submitted for Activation' && (
              <>
                {adminEvidence && (
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${
                      adminEvidence.reviewReady
                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {adminEvidence.reviewReady
                      ? 'Evidence review ready'
                      : 'Evidence not review-ready'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={openReturnModal}
                  className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 transition-colors cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw size={13} />
                  <span>Return for Correction</span>
                </button>
                <button
                  type="button"
                  onClick={openActivateModal}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5 animate-pulse"
                >
                  <ShieldCheck size={14} />
                  <span>Activate Business Account</span>
                </button>
              </>
            )}

            {/* Live SA: withdraw pre-activation applications (backend allowlist). */}
            {liveSuperAdmin &&
              isWithdrawableOnboardingStatus(application.status) && (
                <button
                  type="button"
                  onClick={openWithdrawModal}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-slate-800 font-semibold hover:bg-slate-100 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Ban size={13} />
                  <span>Withdraw Application</span>
                </button>
              )}

            {/* Demo/local only — live SA uses Admin-issued initial passcode (no SMTP preview). */}
            {!liveSuperAdmin &&
              application.status === 'Active' &&
              application.securePasscodeSetupLink && (
                <button
                  type="button"
                  onClick={() => setShowEmailPreviewModal(true)}
                  className="px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 font-semibold hover:bg-teal-100 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Mail size={13} />
                  <span>View Activation Email</span>
                </button>
              )}
          </div>
        )}
      </div>

      {liveSuperAdmin && application.status === 'Active' && (
        <IssueOwnerInitialPasscodePanel
          application={application}
          onReloadStatus={async () => loadDetail(application.id, true)}
          onToast={showToast}
        />
      )}

      {/* Demo/local SMTP setup-email delivery — hidden for live Firebase Super Admin */}
      {!liveSuperAdmin && (() => {
        const savedDelivery = application.passcodeSetupDelivery;
        const offerRetrySetupEmail =
          application.status === 'Active' &&
          savedDelivery != null &&
          isPasscodeSetupEmailRetryOfferStatus(savedDelivery.deliveryStatus);
        const latestRetryOutcome =
          retrySetupEmailReceipt?.passcodeSetupDelivery ?? null;
        const uncertainSaved =
          savedDelivery?.deliveryStatus === 'uncertain';

        return (
          <div className="space-y-2">
            <div
              role="status"
              className="flex items-start gap-2.5 px-4 py-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 shadow-xs"
            >
              <Mail size={14} className="shrink-0 mt-0.5 text-[#0D93AA]" />
              <div className="flex-1 space-y-2 min-w-0">
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900">
                    Passcode setup email
                    {savedDelivery?.deliveryStatus
                      ? `: ${savedDelivery.deliveryStatus}`
                      : ''}
                  </p>
                  <p className="text-slate-600">
                    {savedPasscodeSetupDeliveryMessage(savedDelivery)}
                  </p>
                  {savedDelivery?.recipientEmail && (
                    <p className="text-slate-500">
                      Recipient:{' '}
                      <strong className="font-mono text-slate-800">
                        {savedDelivery.recipientEmail}
                      </strong>
                    </p>
                  )}
                  <p className="text-[10.5px] text-slate-400">
                    Business status: {application.status} (delivery is tracked
                    separately)
                  </p>
                </div>

                {uncertainSaved && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    Prior delivery is uncertain. Retry is not offered — refresh
                    the record or resolve delivery outside automatic resend.
                  </p>
                )}

                {offerRetrySetupEmail && (
                    <button
                      type="button"
                      onClick={() => void handleRetrySetupEmail()}
                      disabled={
                        isRetryingSetupEmail || isRetrySetupEmailRefreshing
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D93AA] hover:bg-[#0b8296] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RotateCcw
                        size={12}
                        className={
                          isRetryingSetupEmail ? 'animate-spin' : undefined
                        }
                      />
                      {isRetryingSetupEmail
                        ? 'Retrying setup email…'
                        : 'Retry Setup Email'}
                    </button>
                  )}

                {retrySetupEmailError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 space-y-1.5">
                    <p className="text-[11px] text-rose-800 font-semibold">
                      {retrySetupEmailErrorKind === 'failed_precondition'
                        ? 'Retry not eligible'
                        : 'Setup email retry failed'}
                    </p>
                    <p className="text-[11px] text-rose-700">
                      {retrySetupEmailError}
                    </p>
                    {retrySetupEmailErrorKind === 'failed_precondition' && (
                      <p className="text-[10.5px] text-rose-600">
                        Saved delivery state was refreshed. Review the status
                        above before another action.
                      </p>
                    )}
                  </div>
                )}

                {latestRetryOutcome && (
                  <div
                    className={`rounded-lg border px-2.5 py-2 space-y-1 ${
                      latestRetryOutcome.outcome === 'uncertain' ||
                      latestRetryOutcome.outcome === 'failed' ||
                      latestRetryOutcome.outcome === 'pending_unconfigured'
                        ? 'border-amber-200 bg-amber-50 text-amber-950'
                        : 'border-teal-200 bg-teal-50 text-teal-950'
                    }`}
                  >
                    <p className="font-bold text-[11px]">
                      Latest retry outcome: {latestRetryOutcome.outcome}
                    </p>
                    <p className="text-[11px]">
                      {passcodeSetupDeliveryOutcomeMessage(latestRetryOutcome)}
                    </p>
                    {'recipientEmail' in latestRetryOutcome &&
                      latestRetryOutcome.recipientEmail && (
                        <p className="text-[10.5px]">
                          Recipient:{' '}
                          <strong className="font-mono">
                            {latestRetryOutcome.recipientEmail}
                          </strong>
                        </p>
                      )}
                  </div>
                )}

                {(retrySetupEmailRefreshFailed ||
                  retrySetupEmailRefreshError) && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 space-y-1.5">
                    <p className="text-[11px] text-amber-900">
                      {retrySetupEmailRefreshError ||
                        'Could not refresh saved delivery state.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleRetrySetupEmailRefresh()}
                      disabled={isRetrySetupEmailRefreshing}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 underline cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw size={11} />
                      {isRetrySetupEmailRefreshing
                        ? 'Refreshing…'
                        : 'Retry refresh'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs transition-all cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-[#0D93AA] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Application Overview
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('documents')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs transition-all cursor-pointer ${
            activeTab === 'documents'
              ? 'bg-[#0D93AA] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          NRC & Captured Documents
          {adminEvidence &&
          (adminEvidence.nrcFront ||
            adminEvidence.nrcBack ||
            adminEvidence.pacraCertificate ||
            adminEvidence.ownerLivePhoto ||
            adminEvidence.signature ||
            adminEvidence.termsAcceptance)
            ? ' (Available)'
            : ''}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tablet_draft')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs transition-all cursor-pointer ${
            activeTab === 'tablet_draft'
              ? 'bg-[#0D93AA] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Executive Physical Onboarding Data
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit_trail')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs transition-all cursor-pointer ${
            activeTab === 'audit_trail'
              ? 'bg-[#0D93AA] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Audit History ({application.auditLogs.length})
        </button>
      </div>

      {/* TAB 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Main 2 Cols: Details */}
          <div className="lg:col-span-2 space-y-4">
            {/* Website Submission Information */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Building2 size={16} className="text-[#0D93AA]" />
                  <span>Website Application Submission</span>
                </h3>
                <span className="text-[11px] text-slate-400 font-mono">
                  Recorded: {submittedDate}
                </span>
              </div>

              <div
                className={
                  liveSuperAdmin
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-4'
                }
              >
                <div>
                  <span className="text-slate-500 font-medium text-[11px]">Business Name:</span>
                  <div className="text-slate-900 font-semibold text-sm mt-0.5">
                    {application.websiteData.businessName}
                  </div>
                </div>

                <div>
                  <span className="text-slate-500 font-medium text-[11px]">Business Owner Full Name:</span>
                  <div className="text-slate-900 font-semibold text-sm mt-0.5">
                    {application.websiteData.ownerFullName}
                  </div>
                </div>

                <div>
                  <span className="text-slate-500 font-medium text-[11px]">Contact Phone Number:</span>
                  <div className="text-slate-900 font-mono font-medium text-xs mt-0.5">
                    {application.websiteData.phone}
                  </div>
                </div>

                <div>
                  <span className="text-slate-500 font-medium text-[11px]">Contact Email Address:</span>
                  <div className="text-slate-900 font-medium text-xs mt-0.5">
                    {application.websiteData.email || <span className="text-slate-400 italic">Not Provided on website</span>}
                  </div>
                </div>

                <div>
                  <span className="text-slate-500 font-medium text-[11px]">Proposed Number of Agents:</span>
                  <div className="text-slate-900 font-bold text-xs mt-0.5">
                    {application.websiteData.numberOfAgents} Agents
                  </div>
                </div>

                <div>
                  <span className="text-slate-500 font-medium text-[11px]">Operating Cities:</span>
                  <div className="text-slate-900 font-semibold text-xs mt-0.5">
                    {application.websiteData.operatingCities.join(', ')}
                  </div>
                </div>
              </div>

              {/* City Locations */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <span className="text-slate-500 font-medium text-[11px] block">
                  Operating Locations per City:
                </span>
                <div
                  className={
                    liveSuperAdmin
                      ? 'grid grid-cols-1 sm:grid-cols-2 gap-2'
                      : 'grid grid-cols-1 gap-2'
                  }
                >
                  {Object.entries(application.websiteData.cityLocations || {}).map(([city, addr]) => (
                    <div key={city} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2">
                      <MapPin size={13} className="text-[#0D93AA] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-slate-800">{city}:</span>{' '}
                        <span className="text-slate-600">{addr}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Selected Providers */}
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <span className="text-slate-500 font-medium text-[11px] block">
                  Selected Service Providers:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {application.websiteData.selectedProviders.map((p) => (
                    <span
                      key={p}
                      className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 font-semibold text-[11.5px]"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>

              {/* Additional Information */}
              {application.websiteData.additionalInformation && (
                <div className="pt-2 border-t border-slate-100 space-y-1">
                  <span className="text-slate-500 font-medium text-[11px] block">
                    Applicant Message / Additional Notes:
                  </span>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 italic">
                    “{application.websiteData.additionalInformation}”
                  </div>
                </div>
              )}
            </div>

            {/* If Reason Notes Exist */}
            {application.moreInfoRequestReason && (
              <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 space-y-1">
                <div className="font-bold text-orange-900 text-xs flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-orange-600" />
                  <span>Information Request Details</span>
                </div>
                <p className="text-orange-800 leading-relaxed text-[11.5px]">
                  {application.moreInfoRequestReason}
                </p>
              </div>
            )}

            {application.correctionNotes && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1">
                <div className="font-bold text-rose-900 text-xs flex items-center gap-1.5">
                  <RotateCcw size={14} className="text-rose-600" />
                  <span>Correction Instructions from Admin</span>
                </div>
                <p className="text-rose-800 leading-relaxed text-[11.5px]">
                  {application.correctionNotes}
                </p>
              </div>
            )}

            {application.rejectionReason && (
              <div className="bg-slate-100 border border-slate-300 rounded-2xl p-4 space-y-1">
                <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                  <ShieldAlert size={14} className="text-slate-600" />
                  <span>Rejection Reason</span>
                </div>
                <p className="text-slate-700 leading-relaxed text-[11.5px]">
                  {application.rejectionReason}
                </p>
              </div>
            )}

            {(application.status === 'Withdrawn' ||
              application.withdrawalReason) && (
              <div
                data-testid="withdrawn-detail-banner"
                className="bg-slate-100 border border-slate-400 rounded-2xl p-4 space-y-2"
              >
                <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <Ban size={14} className="text-slate-700" />
                  <span>Withdrawn</span>
                </div>
                <div>
                  <p className="text-slate-500 text-[11px] mb-0.5">
                    Withdrawal reason
                  </p>
                  <p className="text-slate-700 leading-relaxed text-[11.5px] whitespace-pre-wrap">
                    {application.withdrawalReason?.trim() ||
                      'Reason not recorded on this application.'}
                  </p>
                </div>
                <div className="text-[11px] text-slate-600 space-y-0.5 pt-1 border-t border-slate-300/80">
                  <p>
                    <span className="text-slate-500">Actor: </span>
                    <span className="font-mono">
                      {application.withdrawnByAdminId?.trim() ||
                        'Not recorded'}
                    </span>
                  </p>
                  <p>
                    <span className="text-slate-500">Time: </span>
                    <span>
                      {application.withdrawnAt
                        ? formatLusakaDateTime(application.withdrawnAt)
                        : 'Not recorded'}
                    </span>
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right 1 Col: Status, Executive Assignment, Account Meta */}
          <div className="space-y-4">
            {/* Status Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-400">
                Application Status
              </h4>
              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold inline-block bg-slate-100 text-slate-800 border border-slate-200">
                  {application.status}
                </span>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100 text-[11.5px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Business ID:</span>
                  <span className="font-mono font-bold text-slate-800">
                    {application.businessId || 'Pending Approval'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Owner ID:</span>
                  <span className="font-mono font-bold text-slate-800">
                    {application.businessOwnerId || 'Pending Approval'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Account Access:</span>
                  <span className="font-semibold text-slate-700">
                    {application.status === 'Active' ? 'Active / Enabled' : 'Inactive'}
                  </span>
                </div>
              </div>
            </div>

            {/* Executive Assignment Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-400">
                  Assigned Executive
                </h4>
                {application.executiveAssignment && (
                  <div className="flex items-center gap-1.5">
                    {application.status === 'Withdrawn' && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold border border-slate-300">
                        Historical
                      </span>
                    )}
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                        application.status === 'Withdrawn'
                          ? 'bg-slate-50 text-slate-600 border-slate-200'
                          : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      }`}
                      title={
                        application.status === 'Withdrawn'
                          ? 'Stored appointment status at withdrawal — not pending work'
                          : undefined
                      }
                    >
                      {application.status === 'Withdrawn'
                        ? `Was ${application.executiveAssignment.status}`
                        : application.executiveAssignment.status}
                    </span>
                  </div>
                )}
              </div>

              {application.executiveAssignment ? (
                <div className="space-y-2 text-[11.5px]">
                  <div>
                    <span className="text-slate-500">Executive Name:</span>
                    <div className="font-bold text-slate-900">
                      {application.executiveAssignment.executiveName}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">Employee ID:</span>
                    <div className="font-mono font-bold text-indigo-700">
                      {application.executiveAssignment.executiveId}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {application.status === 'Withdrawn'
                        ? 'Appointment date (historical):'
                        : 'Scheduled Date:'}
                    </span>
                    <div className="font-semibold text-slate-800">
                      {new Date(application.executiveAssignment.scheduledOnboardingDate).toLocaleString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  {application.status === 'Withdrawn' && (
                    <p className="text-[10.5px] text-slate-500 leading-relaxed">
                      Retained for audit. Stored status does not imply pending
                      onboarding work.
                    </p>
                  )}
                  {application.executiveAssignment.appointmentNotes && (
                    <div className="pt-2 border-t border-slate-100">
                      <span className="text-slate-500 text-[11px]">Appointment Notes:</span>
                      <p className="text-slate-700 italic text-[11px] mt-0.5">
                        {application.executiveAssignment.appointmentNotes}
                      </p>
                    </div>
                  )}
                  {application.status === 'Returned for Correction' &&
                    application.executiveAssignment.status ===
                      'Pending Reschedule' && (
                      <button
                        type="button"
                        onClick={openAssignModal}
                        className="mt-2 w-full py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 font-bold text-[11px] hover:bg-indigo-100 transition-colors cursor-pointer"
                      >
                        Reschedule Appointment
                      </button>
                    )}
                </div>
              ) : (
                <div className="text-slate-500 italic py-2">
                  No TellerBud Executive assigned yet.{' '}
                  {application.status === 'Approved – Onboarding Pending' && (
                    <button
                      type="button"
                      onClick={openAssignModal}
                      className="text-[#0D93AA] font-bold underline ml-1 cursor-pointer"
                    >
                      Assign Executive now
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Quick Tablet Launch Card — hidden when Withdrawn (sealed) */}
            {application.status !== 'Withdrawn' && (
              <div className="bg-gradient-to-br from-slate-900 to-[#0D93AA] rounded-2xl p-5 text-white space-y-2.5 shadow-sm">
                <div className="flex items-center gap-2">
                  <Tablet size={18} className="text-teal-300" />
                  <h4 className="font-bold text-sm">Tablet Onboarding Mode</h4>
                </div>
                <p className="text-white/80 text-[11.5px] leading-relaxed">
                  Open the dedicated touch-screen digital physical onboarding form designed for TellerBud Executives.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/super-admin/people/business-onboarding/${application.id}/tablet-onboarding`)
                  }
                  className="w-full py-2.5 rounded-xl bg-white text-slate-900 font-bold text-xs hover:bg-slate-100 transition-colors cursor-pointer shadow-xs"
                >
                  Open Tablet Onboarding
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Active Business: Cash Pickup provider approvals (canonical TB-BIZ) */}
        {application.status === 'Active' &&
          application.businessId &&
          BUSINESS_ID_PATTERN.test(application.businessId) && (
            <CashPickupProviderApprovalsPanel
              businessId={application.businessId}
            />
          )}
        </div>
      )}

      {/* TAB 2: Super Admin evidence (getBusinessOnboardingAdminEvidence) */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-3 flex-wrap">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Compliance & Identity Documents
                </h3>
                <p className="text-slate-500 text-xs">
                  Live Super Admin evidence receipts from Field Executive captures
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <Lock size={12} className="text-slate-400" />
                <span>Restricted Access & Audit Logged</span>
              </div>
            </div>

            {!isAdminEvidenceReviewableStatus(application.status) ? (
              <div className="py-10 text-center text-slate-500 space-y-2">
                <FileText size={32} className="mx-auto text-slate-300" />
                <div className="font-semibold text-slate-700">
                  Evidence review not available for this status
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Admin evidence loads for Onboarding in Progress, Returned for
                  Correction, Submitted for Activation, and Active.
                </p>
              </div>
            ) : isLoadingEvidence && !adminEvidence ? (
              <div className="py-10 text-center text-slate-500 text-sm">
                Loading evidence receipts…
              </div>
            ) : evidenceLoadError ? (
              <div className="py-8 px-4 rounded-xl border border-rose-200 bg-rose-50 space-y-3 text-center">
                <p className="text-sm text-rose-800 font-semibold">
                  Could not load evidence receipts
                </p>
                <p className="text-xs text-rose-700">{evidenceLoadError}</p>
                <button
                  type="button"
                  onClick={() =>
                    void loadAdminEvidence(application.id, application.status)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 cursor-pointer"
                >
                  <RotateCcw size={13} />
                  Retry
                </button>
              </div>
            ) : adminEvidence ? (
              <>
                {application.status === 'Submitted for Activation' && (
                  <div
                    className={`px-3.5 py-2.5 rounded-xl border text-xs ${
                      adminEvidence.reviewReady
                        ? 'bg-teal-50 border-teal-200 text-teal-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <span className="font-bold">
                      {adminEvidence.reviewReady
                        ? 'Review ready: '
                        : 'Not review-ready: '}
                    </span>
                    {adminEvidence.reviewReady
                      ? 'Evidence package is ready for Super Admin activation review.'
                      : 'Activate and Return for Correction still follow application status rules.'}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(
                    [
                      {
                        type: 'nrcFront' as const,
                        label: 'National Registration Card (NRC Front)',
                        alt: 'NRC Front',
                      },
                      {
                        type: 'nrcBack' as const,
                        label: 'NRC Reverse Side (Thumbprint / Seal)',
                        alt: 'NRC Back',
                      },
                      {
                        type: 'ownerLivePhoto' as const,
                        label: 'Live Business Owner Photograph',
                        alt: 'Owner live photo',
                      },
                      {
                        type: 'pacraCertificate' as const,
                        label: 'PACRA Registration Certificate',
                        alt: 'PACRA certificate',
                      },
                      {
                        type: 'signature' as const,
                        label: 'Business Owner Signature',
                        alt: 'Signature',
                      },
                    ] as const
                  ).map((slot) => {
                    const receipt = receiptForEvidenceType(
                      adminEvidence,
                      slot.type
                    );
                    const preview = evidencePreviews[slot.type];
                    const previewMatches =
                      Boolean(receipt) &&
                      Boolean(preview) &&
                      preview!.sourceContentSha256 === receipt!.contentSha256;
                    const previewErr = evidencePreviewErrors[slot.type];
                    const previewBusy = Boolean(
                      evidencePreviewLoading[slot.type]
                    );
                    return (
                      <div
                        key={slot.type}
                        className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2"
                      >
                        <div className="flex justify-between items-center gap-2">
                          <span className="font-bold text-slate-800 text-xs">
                            {slot.label}
                          </span>
                          {receipt ? (
                            <span className="text-[10px] text-teal-800 bg-teal-50 px-2 py-0.5 rounded font-bold border border-teal-200 shrink-0">
                              Saved
                              {receipt.savedAt
                                ? ` · ${formatLusakaDateTime(receipt.savedAt)}`
                                : ''}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-bold border border-slate-200 shrink-0">
                              Missing
                            </span>
                          )}
                        </div>
                        <div
                          className={`border border-slate-200 rounded-lg overflow-hidden bg-white p-2 flex items-center justify-center min-h-[180px] ${
                            receipt && !previewMatches
                              ? 'cursor-pointer hover:border-[#0D93AA]'
                              : ''
                          }`}
                          role={
                            receipt && !previewMatches ? 'button' : undefined
                          }
                          tabIndex={
                            receipt && !previewMatches ? 0 : undefined
                          }
                          onClick={() => {
                            if (receipt && !previewMatches && !previewBusy) {
                              void openAdminEvidencePreview(slot.type);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (
                              receipt &&
                              !previewMatches &&
                              !previewBusy &&
                              (e.key === 'Enter' || e.key === ' ')
                            ) {
                              e.preventDefault();
                              void openAdminEvidencePreview(slot.type);
                            }
                          }}
                        >
                          {previewMatches && preview ? (
                            <img
                              src={preview.dataUrl}
                              alt={slot.alt}
                              className="max-h-56 object-contain rounded-md"
                            />
                          ) : receipt ? (
                            <div className="text-center text-xs space-y-1 px-2">
                              {previewBusy ? (
                                <div className="text-slate-500 font-medium">
                                  Loading preview…
                                </div>
                              ) : (
                                <>
                                  <Eye
                                    size={18}
                                    className="mx-auto text-[#0D93AA]"
                                  />
                                  <div className="text-teal-800 font-medium">
                                    Saved on server
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    Tap to open JPEG preview
                                  </div>
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="text-slate-400 italic text-xs">
                              Missing — not captured yet
                            </div>
                          )}
                        </div>
                        {previewErr && (
                          <div className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2">
                            <p className="text-[11px] text-amber-900">
                              {previewErr}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                void openAdminEvidencePreview(slot.type)
                              }
                              className="shrink-0 text-[11px] font-bold text-amber-900 underline cursor-pointer"
                            >
                              Retry
                            </button>
                          </div>
                        )}
                        {receipt && (
                          <div className="text-[10px] text-slate-500 font-mono truncate">
                            {receipt.contentType} · {receipt.byteSize} bytes
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <PenTool size={13} className="text-[#0D93AA]" />
                      Terms &amp; Conditions Acceptance
                    </span>
                    {adminEvidence.termsAcceptance ? (
                      <span className="text-[10px] text-teal-800 bg-teal-50 px-2 py-0.5 rounded font-bold border border-teal-200">
                        Saved
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-bold border border-slate-200">
                        Missing
                      </span>
                    )}
                  </div>
                  {adminEvidence.termsAcceptance ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700">
                      <div>
                        <span className="text-slate-500">Version:</span>{' '}
                        <strong>
                          {adminEvidence.termsAcceptance.termsVersionAccepted}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Accepted at:</span>{' '}
                        <strong>
                          {formatLusakaDateTime(
                            adminEvidence.termsAcceptance.acceptedAt
                          )}
                        </strong>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-slate-500">
                          Accepted by Executive:
                        </span>{' '}
                        <strong className="font-mono">
                          {
                            adminEvidence.termsAcceptance
                              .acceptedByExecutiveId
                          }
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">
                      Terms acceptance has not been recorded for this
                      application.
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-slate-500 space-y-2">
                <FileText size={32} className="mx-auto text-slate-300" />
                <div className="font-semibold text-slate-700">
                  No evidence receipts loaded
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Executive-captured text (getBusinessOnboardingAdminCapturedDetails) */}
      {activeTab === 'tablet_draft' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-3 flex-wrap">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Field Executive Digital Onboarding Form
                </h3>
                <p className="text-slate-500 text-xs">
                  Live Executive-captured business, owner, and proposed counts
                </p>
              </div>
              {adminCapturedDetails?.capturedDetails?.currentStep != null && (
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-mono text-[11px]">
                  Current Step:{' '}
                  {adminCapturedDetails.capturedDetails.currentStep} of 8
                </span>
              )}
            </div>

            {!isAdminEvidenceReviewableStatus(application.status) ? (
              <div className="py-10 text-center text-slate-500 space-y-2">
                <Tablet size={32} className="mx-auto text-slate-300" />
                <div className="font-semibold text-slate-700">
                  Captured details not available for this status
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Loads for Onboarding in Progress, Returned for Correction,
                  Submitted for Activation, and Active. Website application
                  data remains on Application Overview.
                </p>
              </div>
            ) : isLoadingCapturedDetails && !adminCapturedDetails ? (
              <div className="py-10 text-center text-slate-500 text-sm">
                Loading captured details…
              </div>
            ) : capturedDetailsLoadError ? (
              <div className="py-8 px-4 rounded-xl border border-rose-200 bg-rose-50 space-y-3 text-center">
                <p className="text-sm text-rose-800 font-semibold">
                  Could not load captured details
                </p>
                <p className="text-xs text-rose-700">
                  {capturedDetailsLoadError}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void loadAdminCapturedDetails(
                      application.id,
                      application.status
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 cursor-pointer"
                >
                  <RotateCcw size={13} />
                  Retry
                </button>
              </div>
            ) : !adminCapturedDetails?.capturedDetails ? (
              <div className="py-10 text-center text-slate-500 space-y-2">
                <Tablet size={32} className="mx-auto text-slate-300" />
                <div className="font-semibold text-slate-700">
                  No Executive-captured details yet
                </div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  The Field Executive has not saved onboarding text for this
                  application. Website submission remains on Application
                  Overview.
                </p>
              </div>
            ) : (
              <>
                {(adminCapturedDetails.draftRevision != null ||
                  adminCapturedDetails.draftSavedAt) && (
                  <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                    {adminCapturedDetails.draftRevision != null && (
                      <span>
                        Draft revision:{' '}
                        <strong className="text-slate-700 font-mono">
                          {adminCapturedDetails.draftRevision}
                        </strong>
                      </span>
                    )}
                    {adminCapturedDetails.draftSavedAt && (
                      <span>
                        Last saved:{' '}
                        <strong className="text-slate-700">
                          {formatLusakaDateTime(
                            adminCapturedDetails.draftSavedAt
                          )}
                        </strong>
                      </span>
                    )}
                  </div>
                )}

                <div
                  className={
                    liveSuperAdmin
                      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm'
                      : 'grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm'
                  }
                >
                  <div>
                    <span className="text-slate-500 font-medium">
                      Legal Registered Name:
                    </span>
                    <div className="font-semibold text-slate-900">
                      {displayCapturedText(
                        adminCapturedDetails.capturedDetails.legalBusinessName
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">
                      Trading Name:
                    </span>
                    <div className="font-semibold text-slate-900">
                      {displayCapturedText(
                        adminCapturedDetails.capturedDetails.tradingName
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">
                      PACRA Registration Number:
                    </span>
                    <div className="font-mono font-bold text-slate-900">
                      {displayCapturedText(
                        adminCapturedDetails.capturedDetails
                          .pacraRegistrationNumber
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">
                      Business Legal Structure:
                    </span>
                    <div className="font-semibold text-slate-900">
                      {displayCapturedText(
                        adminCapturedDetails.capturedDetails.businessType
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">
                      Owner Full Legal Name:
                    </span>
                    <div className="font-semibold text-slate-900">
                      {displayCapturedText(
                        adminCapturedDetails.capturedDetails.ownerFullLegalName
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">
                      NRC Number:
                    </span>
                    <div className="font-mono font-bold text-slate-900">
                      {displayCapturedText(
                        adminCapturedDetails.capturedDetails.ownerNrcNumber
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">
                      Verified Email:
                    </span>
                    <div className="font-medium text-slate-900">
                      {displayCapturedText(
                        adminCapturedDetails.capturedDetails.ownerEmail
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">
                      Verified Phone:
                    </span>
                    <div className="font-mono font-medium text-slate-900">
                      {displayCapturedText(
                        adminCapturedDetails.capturedDetails.ownerPhone
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">
                      Proposed Stores Count:
                    </span>
                    <div className="font-bold text-slate-900">
                      {adminCapturedDetails.capturedDetails
                        .proposedStoresCount === null
                        ? 'Not provided'
                        : `${displayCapturedCount(
                            adminCapturedDetails.capturedDetails
                              .proposedStoresCount
                          )} Stores`}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">
                      Proposed Booths Count:
                    </span>
                    <div className="font-bold text-slate-900">
                      {adminCapturedDetails.capturedDetails
                        .proposedBoothsCount === null
                        ? 'Not provided'
                        : `${displayCapturedCount(
                            adminCapturedDetails.capturedDetails
                              .proposedBoothsCount
                          )} Booths`}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Terms metadata from Admin evidence receipt only (not captured-details) */}
          {isAdminEvidenceReviewableStatus(application.status) && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <PenTool size={14} className="text-[#0D93AA]" />
                  Terms Acceptance Receipt
                </h3>
                <p className="text-slate-500 text-xs">
                  Metadata from getBusinessOnboardingAdminEvidence — signature
                  and document previews stay on NRC &amp; Captured Documents
                </p>
              </div>
              {isLoadingEvidence && !adminEvidence ? (
                <p className="text-sm text-slate-500">Loading terms receipt…</p>
              ) : evidenceLoadError ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 space-y-2">
                  <p className="text-xs text-amber-900">{evidenceLoadError}</p>
                  <button
                    type="button"
                    onClick={() =>
                      void loadAdminEvidence(application.id, application.status)
                    }
                    className="text-[11px] font-bold text-amber-900 underline cursor-pointer"
                  >
                    Retry evidence
                  </button>
                </div>
              ) : adminEvidence?.termsAcceptance ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700">
                  <div>
                    <span className="text-slate-500">Version:</span>{' '}
                    <strong>
                      {adminEvidence.termsAcceptance.termsVersionAccepted}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Accepted at:</span>{' '}
                    <strong>
                      {formatLusakaDateTime(
                        adminEvidence.termsAcceptance.acceptedAt
                      )}
                    </strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">
                      Accepted by Executive:
                    </span>{' '}
                    <strong className="font-mono">
                      {adminEvidence.termsAcceptance.acceptedByExecutiveId}
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  Terms acceptance receipt not saved yet.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Audit History */}
      {activeTab === 'audit_trail' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 text-sm">Permanent Compliance Audit Trail</h3>
            <p className="text-slate-500 text-xs">Immutable system log of all administrative and executive actions</p>
          </div>

          <div className="divide-y divide-slate-100">
            {application.auditLogs.map((log) => (
              <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-900 text-xs">{log.action}</div>
                  <div className="text-slate-500 text-[11.5px]">
                    By: <strong className="text-slate-700">{log.actorName}</strong> ({log.actorId})
                  </div>
                  {log.notes && (
                    <div className="text-slate-600 text-[11px] pt-0.5 italic">
                      “{log.notes}”
                    </div>
                  )}
                </div>
                <div className="text-right text-[11px] text-slate-400 shrink-0 font-mono">
                  {new Date(log.timestamp).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <ApproveApplicationModal
        application={application}
        isOpen={showApproveModal}
        onClose={closeApproveModal}
        onConfirm={() => void handleApprove()}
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
        application={application}
        isOpen={showAssignModal}
        onClose={closeAssignModal}
        onAssign={(data) => void handleAssign(data)}
        isSubmitting={isAssigning}
        errorMessage={assignError}
        assignmentSucceeded={assignmentSucceeded}
        assignmentReceipt={assignmentReceipt}
        refreshFailed={assignRefreshFailed}
        refreshErrorMessage={assignRefreshError}
        isRefreshing={isAssignRefreshing}
        onRetryRefresh={() => void handleRetryAssignRefresh()}
        mode={
          application.status === 'Returned for Correction' &&
          application.executiveAssignment?.status === 'Pending Reschedule'
            ? 'reschedule'
            : 'assign'
        }
      />
      <RequestMoreInfoModal
        application={application}
        isOpen={showRequestInfoModal}
        onClose={closeRequestInfoModal}
        onSubmit={(reason) => void handleRequestInfo(reason)}
        isSubmitting={isRequestingMoreInfo}
        errorMessage={moreInfoError}
        requestSucceeded={moreInfoSucceeded}
        requestReceipt={moreInfoReceipt}
        refreshFailed={moreInfoRefreshFailed}
        refreshErrorMessage={moreInfoRefreshError}
        isRefreshing={isMoreInfoRefreshing}
        onRetryRefresh={() => void handleRetryMoreInfoRefresh()}
      />
      <RejectApplicationModal
        application={application}
        isOpen={showRejectModal}
        onClose={closeRejectModal}
        onReject={(reason) => void handleReject(reason)}
        isSubmitting={isRejecting}
        errorMessage={rejectError}
        errorKind={rejectErrorKind}
        rejectionSucceeded={rejectionSucceeded}
        rejectionReceipt={rejectionReceipt}
        refreshFailed={rejectRefreshFailed}
        refreshErrorMessage={rejectRefreshError}
        isRefreshing={isRejectRefreshing}
        onRetryRefresh={() => void handleRetryRejectRefresh()}
        onRefreshApplication={() =>
          void handleRefreshApplicationBeforeRejectRetry()
        }
      />
      <WithdrawApplicationModal
        application={application}
        isOpen={showWithdrawModal}
        onClose={closeWithdrawModal}
        onWithdraw={(reason) => void handleWithdraw(reason)}
        isSubmitting={isWithdrawing}
        errorMessage={withdrawError}
        errorKind={withdrawErrorKind}
        withdrawalSucceeded={withdrawalSucceeded}
        withdrawalReceipt={withdrawalReceipt}
        refreshFailed={withdrawRefreshFailed}
        refreshErrorMessage={withdrawRefreshError}
        isRefreshing={isWithdrawRefreshing}
        onRetryRefresh={() => void handleRetryWithdrawRefresh()}
        onRefreshApplication={() =>
          void handleRefreshApplicationBeforeWithdrawRetry()
        }
      />
      <ActivateBusinessModal
        application={application}
        isOpen={showActivateModal}
        onClose={closeActivateModal}
        onConfirm={() => void handleActivate()}
        isSubmitting={isActivating}
        errorMessage={activateError}
        activationSucceeded={activationSucceeded}
        deliverySummary={deliverySummary}
      />
      <ReturnForCorrectionModal
        application={application}
        isOpen={showReturnModal}
        onClose={closeReturnModal}
        onSubmit={(reason) => void handleReturn(reason)}
        isSubmitting={isReturning}
        errorMessage={returnError}
        errorKind={returnErrorKind}
        returnSucceeded={returnSucceeded}
        returnReceipt={returnReceipt}
        refreshFailed={returnRefreshFailed}
        refreshErrorMessage={returnRefreshError}
        isRefreshing={isReturnRefreshing}
        onRetryRefresh={() => void handleRetryReturnRefresh()}
        onRefreshApplication={() =>
          void handleRefreshApplicationBeforeReturnRetry()
        }
      />
      <ActivationEmailPreviewModal
        application={application}
        isOpen={showEmailPreviewModal}
        onClose={() => setShowEmailPreviewModal(false)}
      />
    </div>
  );
};
