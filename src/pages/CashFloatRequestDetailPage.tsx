import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle, ShieldAlert, RefreshCw } from 'lucide-react';
import {
  mapBusinessOwnerCashFloatError,
  mapOwnerCashFloatToUiRequest,
  mapOwnerFulfilmentMethodToLabel,
} from '../auth/businessOwnerCashFloat';
import { adminService } from '../services/mockAdminService';
import {
  approveBusinessOwnerCashFloatRequestWithReconcile,
  getBusinessOwnerCashFloatRequest,
  rejectBusinessOwnerCashFloatRequestWithReconcile,
  reportBusinessOwnerCashFloatFulfilmentWithReconcile,
} from '../services/businessOwnerCashFloatService';
import { CashFloatRequest, CashFloatStatus } from '../types/admin';
import type {
  BusinessOwnerCashFloatError,
  OwnerCashFloatRequestListItem,
} from '../types/businessOwnerCashFloat';
import { CashFloatDetailSummary } from '../components/cash-float/CashFloatDetailSummary';
import { CashFloatRequestInfoCard } from '../components/cash-float/CashFloatRequestInfoCard';
import { CashFloatAgentCard } from '../components/cash-float/CashFloatAgentCard';
import { CashFloatBusinessCard } from '../components/cash-float/CashFloatBusinessCard';
import { CashFloatAgentNoteCard } from '../components/cash-float/CashFloatAgentNoteCard';
import { CashFloatManualFulfilmentCard } from '../components/cash-float/CashFloatManualFulfilmentCard';
import { CashFloatStatusHistoryCard } from '../components/cash-float/CashFloatStatusHistoryCard';
import {
  CashFloatActionPanel,
  CashFloatModalAction,
} from '../components/cash-float/CashFloatActionPanel';
import { CashFloatActionModal } from '../components/cash-float/CashFloatActionModal';
import { ToastNotification } from '../components/shared/ToastNotification';
import { useAuth } from '../context/AuthContext';
import { isLiveFirebaseBusinessAdminSession } from '../auth/liveOwnerSession';
import { BusinessAdminCashFloatRequestDetailPanel } from '../components/cash-float/BusinessAdminCashFloatRequestDetailPanel';

export const CashFloatRequestDetailPage: React.FC = () => {
  const { currentUser } = useAuth();

  if (isLiveFirebaseBusinessAdminSession(currentUser)) {
    return <LiveBaCashFloatRequestDetailPage />;
  }

  return <CashFloatRequestDetailPageBody />;
};

const LiveBaCashFloatRequestDetailPage: React.FC = () => {
  const { reference } = useParams<{ reference: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'Cash / Float Request Detail | TellerBud';
  }, []);

  const requestId = (reference || '').trim();

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
      {requestId ? (
        <BusinessAdminCashFloatRequestDetailPanel
          requestId={requestId}
          onBack={() =>
            navigate('/business-owner/operations/cash-float-requests')
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-3 w-full">
          <h2 className="text-base font-bold text-[#102025]">
            Cash / Float request unavailable
          </h2>
          <p className="text-xs text-gray-600 leading-relaxed">
            No request reference was provided.
          </p>
          <button
            type="button"
            onClick={() =>
              navigate('/business-owner/operations/cash-float-requests')
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7A8D] rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Cash / Float Requests</span>
          </button>
        </div>
      )}
    </div>
  );
};

const CashFloatRequestDetailPageBody: React.FC = () => {
  const { reference } = useParams<{ reference: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const liveOwnerCashFloat =
    currentUser?.role === 'business_owner' &&
    currentUser.authSource === 'firebase';

  const [request, setRequest] = useState<CashFloatRequest | null>(null);
  const [liveRequest, setLiveRequest] =
    useState<OwnerCashFloatRequestListItem | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadErrorKind, setLoadErrorKind] = useState<
    BusinessOwnerCashFloatError['kind'] | null
  >(null);

  const [activeModal, setActiveModal] = useState<CashFloatModalAction | null>(
    null
  );
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const applyLiveRequest = useCallback(
    (item: OwnerCashFloatRequestListItem) => {
      setLiveRequest(item);
      setRequest(
        mapOwnerCashFloatToUiRequest(
          item,
          currentUser?.businessName || item.businessId
        )
      );
      setNotFound(false);
      setLoadError(null);
      setLoadErrorKind(null);
    },
    [currentUser?.businessName]
  );

  const loadRequestData = useCallback(async () => {
    if (!reference) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoadError(null);
    setLoadErrorKind(null);

    try {
      if (liveOwnerCashFloat) {
        const { request: item } =
          await getBusinessOwnerCashFloatRequest(reference);
        applyLiveRequest(item);
      } else {
        const data = await adminService.getCashFloatRequestByReference(
          reference,
          {
            role: currentUser?.role,
            authSource: currentUser?.authSource,
          }
        );
        if (!data) {
          setNotFound(true);
          setRequest(null);
          setLiveRequest(null);
        } else {
          setNotFound(false);
          setRequest(data);
          setLiveRequest(null);
        }
      }
    } catch (err) {
      console.error('Failed to load cash / float request details:', err);
      if (liveOwnerCashFloat) {
        const mapped = mapBusinessOwnerCashFloatError(err);
        setRequest(null);
        setLiveRequest(null);
        if (mapped.kind === 'not_found') {
          setNotFound(true);
          setLoadError(null);
          setLoadErrorKind(null);
        } else {
          setNotFound(false);
          setLoadError(mapped.message);
          setLoadErrorKind(mapped.kind);
        }
      } else {
        setNotFound(true);
      }
    } finally {
      setLoading(false);
    }
  }, [
    reference,
    liveOwnerCashFloat,
    applyLiveRequest,
    currentUser?.role,
    currentUser?.authSource,
  ]);

  useEffect(() => {
    setLoading(true);
    loadRequestData();
    if (liveOwnerCashFloat) return;
    const unsubscribe = adminService.subscribe(loadRequestData);
    return () => unsubscribe();
  }, [loadRequestData, liveOwnerCashFloat]);

  const isBusinessOwner = currentUser?.role === 'business_owner';
  const isOtherBusiness =
    !liveOwnerCashFloat &&
    isBusinessOwner &&
    request &&
    currentUser?.businessName &&
    request.businessName.toLowerCase() !==
      currentUser.businessName.toLowerCase();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      const fallbackPath = isBusinessOwner
        ? '/business-owner/operations/cash-float-requests'
        : '/super-admin/operations/cash-float-requests';
      navigate(fallbackPath);
    }
  };

  const handleInitiateAction = (action: CashFloatModalAction) => {
    if (isOtherBusiness) return;
    if (liveOwnerCashFloat) {
      // completed / owner_fulfilled / rejected: no decision or report actions.
      if (
        request?.status === 'Completed' ||
        request?.status === 'Fulfilment Reported' ||
        request?.status === 'Rejected'
      ) {
        return;
      }
      const allowedPending =
        request?.status === 'Pending Review' &&
        (action === 'Approve' || action === 'Reject');
      const allowedApproved =
        request?.status === 'Approved' && action === 'Report Fulfilment';
      if (!allowedPending && !allowedApproved) return;
    }
    setModalError(null);
    setActiveModal(action);
  };

  const handleConfirmAction = async (payload?: {
    reason?: string;
    manualReference?: string;
    internalNote?: string;
    deliveredFullAmount?: boolean;
  }) => {
    if (!request || !activeModal || isProcessing || isOtherBusiness) return;

    setIsProcessing(true);
    setModalError(null);

    if (liveOwnerCashFloat) {
      if (
        activeModal !== 'Approve' &&
        activeModal !== 'Reject' &&
        activeModal !== 'Report Fulfilment'
      ) {
        setIsProcessing(false);
        return;
      }

      try {
        if (activeModal === 'Report Fulfilment') {
          if (payload?.deliveredFullAmount !== true) {
            setModalError(
              'Confirm that the full saved amount was delivered before reporting fulfilment.'
            );
            setIsProcessing(false);
            return;
          }
          const outcome =
            await reportBusinessOwnerCashFloatFulfilmentWithReconcile(
              request.reference,
              { manualReference: payload.manualReference }
            );

          if (outcome.kind === 'reported') {
            if (outcome.request) {
              applyLiveRequest(outcome.request);
            } else {
              await loadRequestData();
            }
            setActiveModal(null);
            const retryNote =
              outcome.report.created === false
                ? ' Fulfilment was already recorded.'
                : '';
            setToastMessage(`Owner fulfilment reported.${retryNote}`);
          } else if (outcome.kind === 'reconciled') {
            applyLiveRequest(outcome.request);
            setActiveModal(null);
            setToastMessage('Owner fulfilment was already recorded.');
          } else if (outcome.kind === 'conflict') {
            if (outcome.request) {
              applyLiveRequest(outcome.request);
            }
            setModalError(
              `${outcome.error.message} Refresh the request before trying again.`
            );
          } else {
            if (outcome.request) {
              applyLiveRequest(outcome.request);
            }
            setModalError(
              outcome.error.message +
                (outcome.request
                  ? ' Current status was refreshed — review before retrying.'
                  : ' Fulfilment was not confirmed. Refresh and retry if needed.')
            );
          }
          return;
        }

        const outcome =
          activeModal === 'Approve'
            ? await approveBusinessOwnerCashFloatRequestWithReconcile(
                request.reference
              )
            : await rejectBusinessOwnerCashFloatRequestWithReconcile(
                request.reference,
                payload?.reason || ''
              );

        if (outcome.kind === 'decided') {
          if (outcome.request) {
            applyLiveRequest(outcome.request);
          } else {
            await loadRequestData();
          }
          setActiveModal(null);
          const retryNote =
            outcome.decision.created === false
              ? ' Decision was already recorded.'
              : '';
          setToastMessage(
            activeModal === 'Approve'
              ? `Approval decision recorded.${retryNote}`
              : `Rejection decision recorded.${retryNote}`
          );
        } else if (outcome.kind === 'reconciled') {
          applyLiveRequest(outcome.request);
          setActiveModal(null);
          setToastMessage(
            activeModal === 'Approve'
              ? 'Approval decision was already recorded.'
              : 'Rejection decision was already recorded.'
          );
        } else if (outcome.kind === 'conflict') {
          if (outcome.request) {
            applyLiveRequest(outcome.request);
          }
          setModalError(
            `${outcome.error.message} Refresh the request before trying again.`
          );
        } else {
          if (outcome.request) {
            applyLiveRequest(outcome.request);
          }
          setModalError(
            outcome.error.message +
              (outcome.request
                ? ' Current status was refreshed — review before retrying.'
                : ' The decision was not confirmed. Refresh and retry if needed.')
          );
        }
      } catch (err) {
        const mapped = mapBusinessOwnerCashFloatError(err);
        setModalError(mapped.message);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    let targetStatus: CashFloatStatus;
    let successToastText: string;

    switch (activeModal) {
      case 'Approve':
        targetStatus = 'Approved';
        successToastText = 'Request Approved';
        break;
      case 'Mark Processing':
        targetStatus = 'Processing';
        successToastText = 'Request marked as Processing';
        break;
      case 'Mark Fulfilled':
        targetStatus = 'Fulfilled';
        successToastText = 'Request Fulfilled';
        break;
      case 'Reject':
        targetStatus = 'Rejected';
        successToastText = 'Request Rejected';
        break;
    }

    // Firebase sessions must not fall through to in-memory cash-float mutations.
    // Live Owner Approve/Reject/Fulfilment already returned above.
    if (currentUser?.authSource === 'firebase') {
      setModalError(
        'Not available in the live portal. This prototype cash/float status change only exists in local demo sessions and is not connected to Firebase.'
      );
      setIsProcessing(false);
      return;
    }

    try {
      const actorName =
        currentUser?.fullName ||
        (isBusinessOwner ? 'Business Owner' : 'TellerBud Admin');
      const response = await adminService.updateCashFloatStatus(
        request.reference,
        targetStatus,
        actorName,
        payload,
        currentUser
      );

      if (response.success) {
        setRequest(response.request);
        setActiveModal(null);
        setToastMessage(successToastText);
      } else {
        setModalError(response.error || 'Unable to update request. Try again.');
      }
    } catch (err) {
      console.error('Error executing status update:', err);
      setModalError('Unable to update request. Try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const liveShellClass = liveOwnerCashFloat
    ? 'p-4 sm:p-6 lg:p-8 space-y-4 w-full'
    : '';

  if (loading) {
    return (
      <div
        className={
          liveOwnerCashFloat
            ? `${liveShellClass} animate-pulse`
            : 'p-6 space-y-6 max-w-6xl mx-auto animate-pulse'
        }
      >
        <div className="h-6 w-56 bg-gray-200 rounded" />
        <div className="h-20 bg-gray-200 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <div className="h-48 bg-gray-200 rounded-xl" />
            <div className="h-36 bg-gray-200 rounded-xl" />
            <div className="h-36 bg-gray-200 rounded-xl" />
            <div className="h-48 bg-gray-200 rounded-xl" />
          </div>
          <div className="lg:col-span-4 h-64 bg-gray-200 rounded-xl" />
        </div>
      </div>
    );
  }

  if (loadError && !request) {
    return (
      <div
        className={
          liveOwnerCashFloat
            ? liveShellClass
            : 'p-6 space-y-6 max-w-4xl mx-auto py-10'
        }
      >
        <div>
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D93AA] hover:text-[#0b8296] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 rounded-md px-1 py-0.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Cash / Float Requests</span>
          </button>
        </div>

        <div
          className={`bg-white border border-red-100 rounded-xl p-8 text-center shadow-sm space-y-4 ${
            liveOwnerCashFloat ? 'w-full' : 'max-w-md mx-auto'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#102025]">
            Unable to load Cash / Float request
          </h2>
          <p className="text-xs text-gray-600">{loadError}</p>
          {(loadErrorKind === 'permission' ||
            loadErrorKind === 'not_found' ||
            loadErrorKind === 'conflicting_decision' ||
            loadErrorKind === 'failed_precondition' ||
            loadErrorKind === 'service_unavailable' ||
            loadErrorKind === 'unknown') && (
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadRequestData();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0D93AA] text-white text-xs font-semibold rounded-lg hover:bg-[#0b8296] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          )}
        </div>
      </div>
    );
  }

  if (notFound || !request) {
    return (
      <div
        className={
          liveOwnerCashFloat
            ? liveShellClass
            : 'p-6 space-y-6 max-w-4xl mx-auto py-10'
        }
      >
        <div>
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D93AA] hover:text-[#0b8296] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 rounded-md px-1 py-0.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Cash / Float Requests</span>
          </button>
        </div>

        <div
          className={`bg-white border border-gray-100 rounded-xl p-8 text-center shadow-sm ${
            liveOwnerCashFloat ? 'w-full' : 'max-w-md mx-auto'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#102025] mb-2">
            Cash / Float request not found.
          </h2>
          <p className="text-xs text-gray-500 mb-6">
            {reference
              ? `The reference "${reference}" does not exist for this Business Owner.`
              : 'No request reference was provided.'}
          </p>
          <button
            type="button"
            onClick={handleBack}
            className="px-4 py-2 bg-[#0D93AA] text-white text-xs font-semibold rounded-lg hover:bg-[#0b8296] transition-colors cursor-pointer"
          >
            Return to Queue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        liveOwnerCashFloat
          ? `${liveShellClass} pb-12`
          : 'p-6 space-y-6 max-w-6xl mx-auto pb-12'
      }
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D93AA] hover:text-[#0b8296] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 rounded-md px-1 py-0.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Cash / Float Requests</span>
        </button>
        {liveOwnerCashFloat && (
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadRequestData();
            }}
            disabled={isProcessing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        )}
      </div>

      <CashFloatDetailSummary request={request} />

      {isOtherBusiness && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3 text-xs text-amber-800">
          <ShieldAlert className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <span>
            This Cash / Float request belongs to{' '}
            <strong>{request.businessName}</strong>. You are currently logged in
            as <strong>{currentUser?.businessName}</strong>. Actions are
            restricted.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <CashFloatRequestInfoCard request={request} />
          <CashFloatAgentCard request={request} />
          <CashFloatBusinessCard request={request} />
          {request.notes && <CashFloatAgentNoteCard note={request.notes} />}
          {(request.status === 'Fulfilled' ||
            request.status === 'Fulfilment Reported' ||
            request.status === 'Completed') && (
            <CashFloatManualFulfilmentCard request={request} />
          )}
          <CashFloatStatusHistoryCard history={request.history || []} />
        </div>

        <div className="lg:col-span-4 sticky top-20">
          <CashFloatActionPanel
            status={request.status}
            onInitiateAction={handleInitiateAction}
            disabled={isProcessing || Boolean(isOtherBusiness)}
            title={
              isBusinessOwner
                ? 'Business Owner Actions'
                : 'Business Owner Actions (TellerBud Admin Monitoring)'
            }
            liveDecisionOnly={liveOwnerCashFloat}
            decidedAt={liveRequest?.decidedAt}
            rejectionReason={liveRequest?.rejectionReason}
            fulfilmentMethod={
              liveRequest?.ownerFulfilment
                ? mapOwnerFulfilmentMethodToLabel(
                    liveRequest.ownerFulfilment.method
                  )
                : request.fulfilmentMethod
            }
            fulfilmentReportedAt={
              liveRequest?.ownerFulfilment?.reportedAt ?? null
            }
            fulfilmentManualReference={
              liveRequest?.ownerFulfilment?.manualReference ?? null
            }
            agentReceiptConfirmedAt={
              liveRequest?.agentReceipt?.confirmedAt ??
              request.agentReceiptConfirmedAt ??
              null
            }
            agentReceiptConfirmedByPublicAgentId={
              liveRequest?.agentReceipt?.confirmedByPublicAgentId ??
              request.agentReceiptConfirmedByPublicAgentId ??
              null
            }
          />
        </div>
      </div>

      <CashFloatActionModal
        actionType={activeModal}
        request={request}
        isOpen={Boolean(activeModal)}
        isProcessing={isProcessing}
        errorMessage={modalError}
        liveDecisionOnly={liveOwnerCashFloat}
        onClose={() => {
          if (!isProcessing) {
            setActiveModal(null);
            setModalError(null);
          }
        }}
        onConfirm={handleConfirmAction}
      />

      <ToastNotification
        message={toastMessage}
        onClose={() => setToastMessage(null)}
      />
    </div>
  );
};
