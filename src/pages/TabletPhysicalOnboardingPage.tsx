import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Save,
  CheckCircle2,
  Camera,
  RotateCcw,
  Upload,
  User,
  Building2,
  FileText,
  ShieldCheck,
  MapPin,
  Lock,
  AlertCircle,
  Eye,
  PenTool,
  Scale,
  Calendar,
  Check,
  FileCheck2,
} from 'lucide-react';
import {
  BusinessOnboardingApplication,
  BusinessLegalType,
  DigitalOnboardingDraft,
  FieldCorrectionAudit,
} from '../types/businessOnboarding';
import { businessOnboardingService } from '../services/businessOnboardingService';
import {
  getBusinessOnboardingDraft,
  getBusinessOnboardingExecutiveAssignment,
  hasAuthenticatedExecutiveSession,
  saveBusinessOnboardingDraft,
  submitBusinessOnboardingForActivation,
} from '../services/businessOnboardingExecutiveService';
import {
  acceptBusinessOnboardingTerms,
  getBusinessOnboardingEvidence,
  getBusinessOnboardingEvidenceImage,
  saveBusinessOnboardingSignature,
  uploadBusinessOnboardingNrc,
  uploadBusinessOnboardingOwnerLivePhoto,
  uploadBusinessOnboardingPacraDocument,
} from '../services/businessOnboardingEvidenceService';
import {
  buildLiveExecutiveTabletDraft,
  emptyTabletDraft,
  isExecutiveEditableApplicationStatus,
  mapBusinessOnboardingExecutiveError,
} from '../auth/businessOnboardingExecutive';
import { isLiveFirebaseSuperAdminSession } from '../auth/liveSuperAdminSession';
import {
  BUSINESS_ONBOARDING_TERMS_VERSION,
  cameraTargetToEvidenceType,
  evidenceReceiptFromUpload,
  mapBusinessOnboardingEvidenceError,
  nrcSideForEvidenceType,
  receiptForEvidenceType,
} from '../auth/businessOnboardingEvidence';
import type {
  GetBusinessOnboardingExecutiveAssignmentResponse,
  SubmitBusinessOnboardingForActivationResponse,
} from '../types/businessOnboardingExecutive';
import type {
  BusinessOnboardingEvidenceImageType,
  EvidenceImagePreview,
  EvidenceWriteKey,
  GetBusinessOnboardingEvidenceResponse,
  PendingEvidenceWrite,
} from '../types/businessOnboardingEvidence';
import {
  formatZambianNrc,
  normalizeNrcDigits,
  isValidZambianNrc,
} from '../utils/formatters';
import {
  encodeVideoFrameAsJpeg,
  mapCameraAccessError,
} from '../utils/executiveCameraCapture';
import {
  ACTIVE_TERMS_CONFIG,
  createTermsAcceptanceRecord,
  formatLusakaDateTime,
} from '../data/termsAndConditionsData';
import { useAuth } from '../context/AuthContext';

const LEGAL_STRUCTURES: BusinessLegalType[] = [
  'Sole Proprietorship',
  'Private Limited Company (PLC)',
  'Public Limited Company',
  'Partnership',
  'Cooperative',
  'Registered Society / NGO',
];

function buildMockDraft(
  application: BusinessOnboardingApplication | null
): DigitalOnboardingDraft {
  if (application?.digitalOnboarding) {
    return {
      ...application.digitalOnboarding,
      ownerNrcNumber: formatZambianNrc(
        application.digitalOnboarding.ownerNrcNumber
      ),
    };
  }
  return emptyTabletDraft({
    legalBusinessName: application?.websiteData.businessName || '',
    tradingName: application?.websiteData.businessName || '',
    businessRegistrationDate: '2023-05-10',
    primaryBusinessAddress:
      application?.websiteData.cityLocations?.[
        application?.websiteData.operatingCities[0] || ''
      ] || '',
    operatingCities: application?.websiteData.operatingCities || ['Lusaka'],
    cityLocations: application?.websiteData.cityLocations || { Lusaka: '' },
    numberOfAgents: application?.websiteData.numberOfAgents || 5,
    selectedProviders: application?.websiteData.selectedProviders || [
      'Airtel Money',
      'MTN Mobile Money',
    ],
    businessContactPhone: application?.websiteData.phone || '',
    businessEmailAddress: application?.websiteData.email || '',
    ownerFullLegalName: application?.websiteData.ownerFullName || '',
    ownerDateOfBirth: '1985-07-15',
    ownerPhone: application?.websiteData.phone || '',
    ownerEmail: application?.websiteData.email || '',
    ownerPosition: 'Managing Director',
    proposedStoresCount: application?.websiteData.operatingCities.length || 1,
    proposedBoothsCount: application?.websiteData.numberOfAgents || 5,
  });
}

export const TabletPhysicalOnboardingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const isExecutivePortalRoute = location.pathname.startsWith('/executive/');
  const assignmentsHomePath = '/executive/assignments';
  const blockLiveSaMockPreview = isLiveFirebaseSuperAdminSession(currentUser);

  const [liveExecutiveMode, setLiveExecutiveMode] = useState(false);
  const [bootstrapLoading, setBootstrapLoading] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [assignment, setAssignment] =
    useState<GetBusinessOnboardingExecutiveAssignmentResponse | null>(null);
  const [draftRevision, setDraftRevision] = useState(0);
  const [applicationStatus, setApplicationStatus] = useState<string>('');
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [submitSucceeded, setSubmitSucceeded] = useState(false);
  const [submitReceipt, setSubmitReceipt] =
    useState<SubmitBusinessOnboardingForActivationResponse | null>(null);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [refreshErrorMessage, setRefreshErrorMessage] = useState<string | null>(
    null
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  /** Saved evidence receipts (null item = missing). Distinct from load failure. */
  const [evidence, setEvidence] =
    useState<GetBusinessOnboardingEvidenceResponse | null>(null);
  const [evidenceLoadError, setEvidenceLoadError] = useState<string | null>(
    null
  );
  const [isLoadingEvidence, setIsLoadingEvidence] = useState(false);
  /** In-memory JPEG previews keyed by evidence type; SHA-matched to receipts. */
  const [evidencePreviews, setEvidencePreviews] = useState<
    Partial<Record<BusinessOnboardingEvidenceImageType, EvidenceImagePreview>>
  >({});
  const [evidencePreviewErrors, setEvidencePreviewErrors] = useState<
    Partial<Record<BusinessOnboardingEvidenceImageType, string>>
  >({});
  const [evidencePreviewLoading, setEvidencePreviewLoading] = useState<
    Partial<Record<BusinessOnboardingEvidenceImageType, boolean>>
  >({});
  /** In-memory captures / terms awaiting Firebase write (or post-write refresh). */
  const [pendingWrites, setPendingWrites] = useState<
    Partial<Record<EvidenceWriteKey, PendingEvidenceWrite>>
  >({});
  const evidenceRequestGenRef = useRef(0);
  const evidenceRef = useRef<GetBusinessOnboardingEvidenceResponse | null>(null);

  const [application, setApplication] = useState<BusinessOnboardingApplication | null>(() =>
    blockLiveSaMockPreview || !id
      ? null
      : businessOnboardingService.getApplicationById(id) || null
  );

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [executiveId, setExecutiveId] = useState<string>('TB-EMP-000001');
  const [executiveName, setExecutiveName] = useState<string>(
    'Grace Tembo (Senior Onboarding Executive)'
  );

  // Form states initialized from prefilled data or existing draft
  const [draft, setDraft] = useState<DigitalOnboardingDraft>(() =>
    blockLiveSaMockPreview || !id
      ? emptyTabletDraft()
      : buildMockDraft(
          businessOnboardingService.getApplicationById(id) || null
        )
  );

  const [error, setError] = useState<string | null>(null);
  const [nrcError, setNrcError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Camera capture state ('nrc_front' | 'nrc_back' | 'photo' | 'pacra')
  const [cameraActive, setCameraActive] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraStreamReady, setCameraStreamReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // E-Signature Canvas
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Ref tracks stroke state synchronously — React state alone drops fast mousemove strokes. */
  const isDrawingRef = useRef(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  /** When true, show the pad even if a server signature receipt already exists. */
  const [forceSignaturePad, setForceSignaturePad] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const clearEvidencePreviews = useCallback(() => {
    setEvidencePreviews({});
    setEvidencePreviewErrors({});
    setEvidencePreviewLoading({});
  }, []);

  const clearEvidenceState = useCallback(() => {
    evidenceRequestGenRef.current += 1;
    evidenceRef.current = null;
    setEvidence(null);
    setEvidenceLoadError(null);
    setIsLoadingEvidence(false);
    setPendingWrites({});
    clearEvidencePreviews();
  }, [clearEvidencePreviews]);

  const setPendingWrite = (
    key: EvidenceWriteKey,
    next: PendingEvidenceWrite | null
  ) => {
    setPendingWrites((prev) => {
      const copy = { ...prev };
      if (!next) {
        delete copy[key];
      } else {
        copy[key] = next;
      }
      return copy;
    });
  };

  const applyTermsFromEvidence = (
    terms: GetBusinessOnboardingEvidenceResponse['termsAcceptance']
  ) => {
    if (!terms) return;
    setDraft((prev) => ({
      ...prev,
      acceptedOnboardingTerms: true,
      termsVersionAccepted: terms.termsVersionAccepted,
      termsAcceptedTimestamp: terms.acceptedAt,
      termsAcceptanceRecord: {
        termsTitle: ACTIVE_TERMS_CONFIG.footerTitle || ACTIVE_TERMS_CONFIG.title,
        version: terms.termsVersionAccepted,
        effectiveDate: ACTIVE_TERMS_CONFIG.effectiveDate,
        acceptedAt: terms.acceptedAt,
        acceptedAtFormattedLusaka: formatLusakaDateTime(terms.acceptedAt),
        ownerFullName: prev.ownerFullLegalName,
        ownerId: 'TB-BOO-Pending',
        businessName: prev.legalBusinessName,
        businessId: 'TB-BIZ-Pending',
        onboardingReference: id || '',
        executiveId: terms.acceptedByExecutiveId,
        executiveName,
        timezone: 'Africa/Lusaka',
        status: 'ACCEPTED',
      },
    }));
  };

  const loadEvidenceForAssignment = async (
    applicationId: string,
    options?: { soft?: boolean }
  ) => {
    const soft = Boolean(options?.soft);
    const gen = ++evidenceRequestGenRef.current;
    setIsLoadingEvidence(true);
    setEvidenceLoadError(null);
    try {
      const next = await getBusinessOnboardingEvidence(applicationId);
      if (gen !== evidenceRequestGenRef.current) return null;
      evidenceRef.current = next;
      setEvidence(next);
      if (next.readOnly) {
        setIsReadOnly(true);
      }
      if (next.signature) {
        setHasSignature(true);
      }
      if (next.termsAcceptance) {
        applyTermsFromEvidence(next.termsAcceptance);
      }
      // Drop any preview that no longer matches the current receipt SHA.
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
      setEvidenceLoadError(mapBusinessOnboardingEvidenceError(err).message);
      if (!soft) {
        evidenceRef.current = null;
        setEvidence(null);
        clearEvidencePreviews();
      }
      return null;
    } finally {
      if (gen === evidenceRequestGenRef.current) {
        setIsLoadingEvidence(false);
      }
    }
  };

  const openEvidencePreview = async (
    evidenceType: BusinessOnboardingEvidenceImageType
  ) => {
    if (!liveExecutiveMode || !assignment) return;
    const receipt = receiptForEvidenceType(evidenceRef.current, evidenceType);
    if (!receipt) return;

    const existing = evidencePreviews[evidenceType];
    if (
      existing &&
      existing.sourceContentSha256 === receipt.contentSha256
    ) {
      return;
    }

    const applicationId = assignment.applicationId;
    const expectedSha = receipt.contentSha256;
    setEvidencePreviewLoading((prev) => ({ ...prev, [evidenceType]: true }));
    setEvidencePreviewErrors((prev) => {
      const next = { ...prev };
      delete next[evidenceType];
      return next;
    });

    try {
      const image = await getBusinessOnboardingEvidenceImage({
        applicationId,
        evidenceType,
      });
      // Ignore stale responses that no longer match the current receipt.
      const currentReceipt = receiptForEvidenceType(
        evidenceRef.current,
        evidenceType
      );
      if (
        !currentReceipt ||
        image.sourceContentSha256 !== currentReceipt.contentSha256 ||
        image.sourceContentSha256 !== expectedSha
      ) {
        return;
      }
      setEvidencePreviews((prev) => ({
        ...prev,
        [evidenceType]: {
          evidenceType,
          sourceContentSha256: image.sourceContentSha256,
          dataUrl: `data:image/jpeg;base64,${image.imageBase64}`,
        },
      }));
    } catch (err) {
      setEvidencePreviewErrors((prev) => ({
        ...prev,
        [evidenceType]: mapBusinessOnboardingEvidenceError(err).message,
      }));
    } finally {
      setEvidencePreviewLoading((prev) => ({
        ...prev,
        [evidenceType]: false,
      }));
    }
  };

  const invalidateEvidencePreview = (
    evidenceType: BusinessOnboardingEvidenceImageType
  ) => {
    setEvidencePreviews((prev) => {
      if (!prev[evidenceType]) return prev;
      const next = { ...prev };
      delete next[evidenceType];
      return next;
    });
    setEvidencePreviewErrors((prev) => {
      if (!prev[evidenceType]) return prev;
      const next = { ...prev };
      delete next[evidenceType];
      return next;
    });
  };

  const applyOptimisticImageReceipt = (
    evidenceType: BusinessOnboardingEvidenceImageType,
    receipt: {
      contentType: string;
      byteSize: number;
      contentSha256: string;
      savedAt: string | null;
    }
  ) => {
    const mapped = evidenceReceiptFromUpload(receipt);
    setEvidence((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [evidenceType]: mapped };
      evidenceRef.current = next;
      return next;
    });
    invalidateEvidencePreview(evidenceType);
  };

  const refreshEvidenceAfterWrite = async (
    applicationId: string,
    writeKey: EvidenceWriteKey
  ) => {
    const refreshed = await loadEvidenceForAssignment(applicationId, {
      soft: true,
    });
    if (refreshed) {
      setPendingWrite(writeKey, null);
      return true;
    }
    setPendingWrite(writeKey, {
      status: 'refresh_error',
      error:
        'Evidence saved, but refreshing receipts failed. Retry refresh — do not upload again.',
    });
    return false;
  };

  const clearLocalCaptureFromDraft = (
    evidenceType: BusinessOnboardingEvidenceImageType
  ) => {
    setDraft((prev) => {
      switch (evidenceType) {
        case 'nrcFront':
          return {
            ...prev,
            nrcFrontImage: undefined,
            nrcFrontCapturedAt: undefined,
          };
        case 'nrcBack':
          return {
            ...prev,
            nrcBackImage: undefined,
            nrcBackCapturedAt: undefined,
          };
        case 'pacraCertificate':
          return {
            ...prev,
            supportingBusinessDoc: undefined,
            supportingBusinessDocCapturedAt: undefined,
            pacraDocument: undefined,
            pacraDocumentCapturedAt: undefined,
          };
        case 'ownerLivePhoto':
          return {
            ...prev,
            ownerLivePhoto: undefined,
            ownerLivePhotoCapturedAt: undefined,
          };
        case 'signature':
          return {
            ...prev,
            eSignatureData: undefined,
            eSignatureTimestamp: undefined,
          };
        default:
          return prev;
      }
    });
    if (evidenceType === 'signature') {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      setHasSignature(Boolean(evidenceRef.current?.signature));
    }
  };

  const discardUnsavedCapture = (
    evidenceType: BusinessOnboardingEvidenceImageType
  ) => {
    setPendingWrite(evidenceType, null);
    clearLocalCaptureFromDraft(evidenceType);
    if (evidenceType === 'signature') {
      setForceSignaturePad(false);
    }
  };

  const saveEvidenceImage = async (
    evidenceType: BusinessOnboardingEvidenceImageType
  ) => {
    if (!liveExecutiveMode || isReadOnly || !assignment) return;
    const pending = pendingWrites[evidenceType];
    const dataUrl =
      pending?.dataUrl ||
      (evidenceType === 'nrcFront'
        ? draft.nrcFrontImage
        : evidenceType === 'nrcBack'
          ? draft.nrcBackImage
          : evidenceType === 'pacraCertificate'
            ? draft.supportingBusinessDoc || draft.pacraDocument
            : evidenceType === 'ownerLivePhoto'
              ? draft.ownerLivePhoto
              : draft.eSignatureData);
    if (!dataUrl) {
      setPendingWrite(evidenceType, {
        status: 'error',
        error: 'No unsaved capture to upload.',
      });
      return;
    }

    const applicationId = assignment.applicationId;
    setPendingWrite(evidenceType, {
      status: 'saving',
      dataUrl,
    });

    try {
      let savedAt: string | null = new Date().toISOString();
      let contentType = 'image/jpeg';
      let byteSize = 0;
      let contentSha256 = '';

      if (evidenceType === 'nrcFront' || evidenceType === 'nrcBack') {
        const side = nrcSideForEvidenceType(evidenceType)!;
        const res = await uploadBusinessOnboardingNrc({
          applicationId,
          side,
          imageDataUrlOrBase64: dataUrl,
        });
        contentType = res.contentType;
        byteSize = res.byteSize;
        contentSha256 = res.contentSha256;
      } else if (evidenceType === 'pacraCertificate') {
        const res = await uploadBusinessOnboardingPacraDocument({
          applicationId,
          imageDataUrlOrBase64: dataUrl,
        });
        contentType = res.contentType;
        byteSize = res.byteSize;
        contentSha256 = res.contentSha256;
      } else if (evidenceType === 'ownerLivePhoto') {
        const res = await uploadBusinessOnboardingOwnerLivePhoto({
          applicationId,
          imageDataUrlOrBase64: dataUrl,
        });
        contentType = res.contentType;
        byteSize = res.byteSize;
        contentSha256 = res.contentSha256;
      } else {
        // Signature requires a successful terms acceptance first.
        if (!evidenceRef.current?.termsAcceptance) {
          throw {
            kind: 'failed_precondition',
            message:
              'Terms and Declarations must be accepted before saving a signature.',
          };
        }
        const res = await saveBusinessOnboardingSignature({
          applicationId,
          imageDataUrlOrBase64: dataUrl,
        });
        contentType = res.contentType;
        byteSize = res.byteSize;
        contentSha256 = res.contentSha256;
        savedAt = res.recordedAt;
        setHasSignature(true);
        setForceSignaturePad(false);
      }

      applyOptimisticImageReceipt(evidenceType, {
        contentType,
        byteSize,
        contentSha256,
        savedAt,
      });
      clearLocalCaptureFromDraft(evidenceType);
      showToast(
        evidenceType === 'signature'
          ? 'Signature saved.'
          : 'Evidence saved.'
      );

      const ok = await refreshEvidenceAfterWrite(applicationId, evidenceType);
      if (!ok) {
        showToast('Saved — retry evidence refresh.');
      }
    } catch (err) {
      setPendingWrite(evidenceType, {
        status: 'error',
        dataUrl,
        error: mapBusinessOnboardingEvidenceError(err).message,
      });
    }
  };

  const saveTermsAcceptance = async () => {
    if (!liveExecutiveMode || isReadOnly || !assignment) return;
    if (!draft.confirmedAccuracy || !draft.acceptedOnboardingTerms) {
      setPendingWrite('terms', {
        status: 'error',
        error:
          'Confirm accuracy and accept the Terms & Conditions before saving.',
      });
      return;
    }

    const applicationId = assignment.applicationId;
    setPendingWrite('terms', { status: 'saving' });
    try {
      const res = await acceptBusinessOnboardingTerms(applicationId);
      applyTermsFromEvidence({
        termsVersionAccepted:
          res.termsVersionAccepted || BUSINESS_ONBOARDING_TERMS_VERSION,
        acceptedByExecutiveId: res.acceptedByExecutiveId,
        acceptedAt: res.acceptedAt,
      });
      setEvidence((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          termsAcceptance: {
            termsVersionAccepted: res.termsVersionAccepted,
            acceptedByExecutiveId: res.acceptedByExecutiveId,
            acceptedAt: res.acceptedAt,
          },
        };
        evidenceRef.current = next;
        return next;
      });
      showToast(
        res.created
          ? 'Terms acceptance saved.'
          : 'Terms acceptance already on file.'
      );
      const ok = await refreshEvidenceAfterWrite(applicationId, 'terms');
      if (!ok) {
        showToast('Terms saved — retry evidence refresh.');
      }
    } catch (err) {
      setPendingWrite('terms', {
        status: 'error',
        error: mapBusinessOnboardingEvidenceError(err).message,
      });
    }
  };

  const retryEvidenceRefreshOnly = async (writeKey: EvidenceWriteKey) => {
    if (!assignment?.applicationId) return;
    setPendingWrite(writeKey, { status: 'saving' });
    const ok = await refreshEvidenceAfterWrite(
      assignment.applicationId,
      writeKey
    );
    if (!ok) {
      setPendingWrite(writeKey, {
        status: 'refresh_error',
        error:
          'Evidence was already saved. Refresh still failed — retry without uploading again.',
      });
    }
  };

  const applyLiveAssignment = (
    next: GetBusinessOnboardingExecutiveAssignmentResponse
  ) => {
    setAssignment(next);
    setApplicationStatus(next.status);
    setExecutiveId(next.appointment.executiveId);
    setExecutiveName(next.appointment.executiveName);
    const readOnly =
      next.status === 'Submitted for Activation' ||
      next.appointment.status === 'Completed';
    setIsReadOnly(readOnly);
  };

  // Clear in-memory evidence previews when the Executive signs out.
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'executive') {
      clearEvidenceState();
    }
  }, [currentUser, clearEvidenceState]);

  const refreshLiveAssignment = async (quiet = false) => {
    if (!id) return null;
    if (!quiet) setIsRefreshing(true);
    try {
      const next = await getBusinessOnboardingExecutiveAssignment(id);
      applyLiveAssignment(next);
      setRefreshFailed(false);
      setRefreshErrorMessage(null);
      return next;
    } catch (err) {
      const mapped = mapBusinessOnboardingExecutiveError(err);
      if (!quiet) {
        setRefreshFailed(true);
        setRefreshErrorMessage(mapped.message);
      }
      throw mapped;
    } finally {
      if (!quiet) setIsRefreshing(false);
    }
  };

  // Bootstrap: Executive Firebase session → live assignment + draft; else mock preview.
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      if (!id) {
        setBootstrapLoading(false);
        setBootstrapError('Onboarding application id is required.');
        return;
      }

      setBootstrapLoading(true);
      setBootstrapError(null);
      // Clear prior application notes/assignment/evidence when the route id changes.
      setAssignment(null);
      setSubmitSucceeded(false);
      setSubmitReceipt(null);
      setApplicationStatus('');
      setForceSignaturePad(false);
      clearEvidenceState();

      const isExecutive = await hasAuthenticatedExecutiveSession();
      if (cancelled) return;

      if (!isExecutive) {
        if (isExecutivePortalRoute) {
          setLiveExecutiveMode(false);
          setBootstrapError(
            'Executive Firebase session required (tellerbudRole: executive).'
          );
          setBootstrapLoading(false);
          return;
        }
        // Live Firebase Super Admin: never fall through to mock draft / save / submit.
        if (isLiveFirebaseSuperAdminSession(currentUser)) {
          setLiveExecutiveMode(false);
          setApplication(null);
          setDraft(emptyTabletDraft());
          setBootstrapError(
            'Mock tablet onboarding preview is not available in a live Super Admin session. Field capture uses Executive Firebase assignment-scoped callables.'
          );
          setBootstrapLoading(false);
          return;
        }
        // Local / demo Super Admin preview path (mock). Live tablet requires Executive claim.
        const mock = businessOnboardingService.getApplicationById(id) || null;
        setLiveExecutiveMode(false);
        setApplication(mock);
        if (mock) {
          setApplicationStatus(mock.status);
          setIsReadOnly(mock.status === 'Submitted for Activation');
          const mockDraft = buildMockDraft(mock);
          setDraft(mockDraft);
          setCurrentStep(mockDraft.currentStep || 1);
          if (mock.executiveAssignment) {
            setExecutiveId(mock.executiveAssignment.executiveId);
            setExecutiveName(mock.executiveAssignment.executiveName);
          }
          if (mock.digitalOnboarding?.eSignatureData) setHasSignature(true);
        } else {
          setBootstrapError('Onboarding application not found in local preview data.');
        }
        setBootstrapLoading(false);
        return;
      }

      setLiveExecutiveMode(true);
      try {
        const nextAssignment = await getBusinessOnboardingExecutiveAssignment(id);
        if (cancelled) return;
        applyLiveAssignment(nextAssignment);

        if (isExecutiveEditableApplicationStatus(nextAssignment.status)) {
          const draftRes = await getBusinessOnboardingDraft(
            nextAssignment.applicationId
          );
          if (cancelled) return;
          setDraftRevision(draftRes.revision);
          const mapped = buildLiveExecutiveTabletDraft({
            serverDraft: draftRes.draft,
            websiteData: nextAssignment.websiteData,
            savedAt: draftRes.savedAt,
          });
          if (mapped.ownerNrcNumber) {
            mapped.ownerNrcNumber = formatZambianNrc(mapped.ownerNrcNumber);
          }
          setDraft(mapped);
          setCurrentStep(mapped.currentStep || 1);
        } else {
          // Read-only statuses still show assignment + website prefill; draft text may be unavailable.
          const readonlyPrefill = buildLiveExecutiveTabletDraft({
            serverDraft: {},
            websiteData: nextAssignment.websiteData,
          });
          setDraft(readonlyPrefill);
          setCurrentStep(1);
        }

        if (!cancelled) setBootstrapLoading(false);

        // Evidence is secondary — do not block the editable draft shell.
        void loadEvidenceForAssignment(nextAssignment.applicationId);
      } catch (err) {
        if (cancelled) return;
        setBootstrapError(mapBusinessOnboardingExecutiveError(err).message);
        setBootstrapLoading(false);
      } finally {
        if (!cancelled) setBootstrapLoading(false);
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [id, isExecutivePortalRoute, currentUser]);

  useEffect(() => {
    if (liveExecutiveMode) return;
    if (application?.digitalOnboarding?.currentStep) {
      setCurrentStep(application.digitalOnboarding.currentStep);
    }
    if (application?.digitalOnboarding?.ownerNrcNumber) {
      const formatted = formatZambianNrc(application.digitalOnboarding.ownerNrcNumber);
      setDraft((prev) => {
        if (prev.ownerNrcNumber !== formatted) {
          return { ...prev, ownerNrcNumber: formatted };
        }
        return prev;
      });
      if (isValidZambianNrc(formatted)) {
        setNrcError(null);
        setError((prev) => (prev === 'Please enter the complete 9-digit NRC number.' ? null : prev));
      }
    }
    if (application?.digitalOnboarding?.eSignatureData) {
      setHasSignature(true);
    }
  }, [application, liveExecutiveMode]);

  // Progressive NRC Input Handler
  const handleNrcChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const formatted = formatZambianNrc(rawVal);

    setDraft((prev) => ({
      ...prev,
      ownerNrcNumber: formatted,
    }));

    if (isValidZambianNrc(formatted)) {
      setNrcError(null);
      if (error === 'Please enter the complete 9-digit NRC number.') {
        setError(null);
      }
    }
  };

  // Backspace keydown handler: natural digit deletion across slashes
  const handleNrcKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const { selectionStart, selectionEnd, value } = input;

    if (e.key === 'Backspace' && selectionStart === selectionEnd && selectionStart !== null) {
      if (value[selectionStart - 1] === '/') {
        e.preventDefault();
        const before = value.slice(0, selectionStart - 1);
        const after = value.slice(selectionStart);
        const newBeforeDigits = before.replace(/\D/g, '').slice(0, -1);
        const afterDigits = after.replace(/\D/g, '');
        const formatted = formatZambianNrc(newBeforeDigits + afterDigits);
        setDraft((prev) => ({ ...prev, ownerNrcNumber: formatted }));
      }
    }
  };

  // Paste handler
  const handleNrcPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    const formatted = formatZambianNrc(pastedText);

    setDraft((prev) => ({
      ...prev,
      ownerNrcNumber: formatted,
    }));

    if (isValidZambianNrc(formatted)) {
      setNrcError(null);
      if (error === 'Please enter the complete 9-digit NRC number.') {
        setError(null);
      }
    }
  };

  // Blur validation
  const handleNrcBlur = () => {
    const digits = normalizeNrcDigits(draft.ownerNrcNumber);
    if (digits.length > 0 && digits.length < 9) {
      setNrcError('Please enter the complete 9-digit NRC number.');
    } else {
      setNrcError(null);
    }
  };

  // Auto save draft whenever step or critical state changes.
  // Returns false when live save fails so step navigation can stay put.
  const handleSaveDraft = async (): Promise<boolean> => {
    if (isReadOnly || isSavingDraft || isSubmitting) return false;
    const updated = {
      ...draft,
      currentStep,
      lastSavedAt: new Date().toISOString(),
    };
    setDraft(updated);

    if (liveExecutiveMode && id) {
      setIsSavingDraft(true);
      try {
        const saved = await saveBusinessOnboardingDraft({
          applicationId: assignment?.applicationId || id,
          expectedRevision: draftRevision,
          draft: updated,
        });
        setDraftRevision(saved.revision);
        setDraft((prev) => ({ ...prev, lastSavedAt: saved.savedAt }));
        showToast('Draft saved.');
        return true;
      } catch (err) {
        const mapped = mapBusinessOnboardingExecutiveError(err);
        setError(mapped.message);
        if (mapped.kind === 'aborted') {
          showToast('Draft revision conflict — refresh to continue.');
        }
        return false;
      } finally {
        setIsSavingDraft(false);
      }
    }

    if (isLiveFirebaseSuperAdminSession(currentUser)) {
      setError(
        'Mock tablet onboarding save is not available in a live Super Admin session.'
      );
      return false;
    }

    if (!application) return false;
    businessOnboardingService.saveOnboardingDraft(
      application.id,
      updated,
      executiveId,
      executiveName
    );
    showToast('Draft auto-saved successfully.');
    return true;
  };

  // Camera Handling
  const releaseCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    releaseCameraStream();
    setCameraActive(null);
    setCameraError(null);
    setCameraStarting(false);
    setCameraStreamReady(false);
  }, [releaseCameraStream]);

  // Release the camera when the Executive leaves the tablet page or changes assignment.
  useEffect(() => {
    return () => {
      releaseCameraStream();
    };
  }, [releaseCameraStream, id]);

  useEffect(() => {
    // Leaving a capture step while the dialog is open must free the stream.
    if (
      cameraActive &&
      ((cameraActive === 'photo' && currentStep !== 5) ||
        (cameraActive !== 'photo' && currentStep !== 4))
    ) {
      stopCamera();
    }
  }, [currentStep, cameraActive, stopCamera]);

  // Re-attach the stream when the preview <video> remounts after an error/retry.
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!cameraActive || cameraError || !video || !stream) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    void video.play().catch(() => {
      /* preview play can fail briefly; Take Photo still encodes when frames exist */
    });
  }, [cameraActive, cameraError, cameraStreamReady, cameraStarting]);

  const startCamera = async (targetDoc: string) => {
    if (isReadOnly) return;
    setCameraError(null);
    setCameraStreamReady(false);
    setCameraActive(targetDoc);
    setCameraStarting(true);
    releaseCameraStream();

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw { name: 'NotFoundError' };
      }
      const facingMode = targetDoc === 'photo' ? 'user' : 'environment';
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          /* autoplay can be blocked briefly; frame may still become ready */
        }
      }
      setCameraStreamReady(true);
      setCameraError(null);
    } catch (err) {
      releaseCameraStream();
      setCameraStreamReady(false);
      const message = mapCameraAccessError(err);
      if (liveExecutiveMode) {
        // Keep dialog open with Retry; do not invent a capture.
        setCameraError(message);
      } else {
        // Local mock preview may still use the SVG simulator on Take Photo.
        setCameraError(null);
        console.warn(
          'Live camera stream not accessible; mock preview may use the tablet photo simulator.',
          err
        );
      }
    } finally {
      setCameraStarting(false);
    }
  };

  const applyCapturedImage = (targetDoc: string, dataUrl: string) => {
    const timestamp = new Date().toISOString();
    if (targetDoc === 'nrc_front') {
      setDraft((prev) => ({
        ...prev,
        nrcFrontImage: dataUrl,
        nrcFrontCapturedAt: timestamp,
      }));
    } else if (targetDoc === 'nrc_back') {
      setDraft((prev) => ({
        ...prev,
        nrcBackImage: dataUrl,
        nrcBackCapturedAt: timestamp,
      }));
    } else if (targetDoc === 'photo') {
      setDraft((prev) => ({
        ...prev,
        ownerLivePhoto: dataUrl,
        ownerLivePhotoCapturedAt: timestamp,
      }));
    } else if (targetDoc === 'pacra') {
      setDraft((prev) => ({
        ...prev,
        supportingBusinessDoc: dataUrl,
        supportingBusinessDocCapturedAt: timestamp,
        pacraDocument: dataUrl,
        pacraDocumentCapturedAt: timestamp,
      }));
    }

    const replacedType = cameraTargetToEvidenceType(targetDoc);
    if (replacedType) {
      invalidateEvidencePreview(replacedType);
      if (liveExecutiveMode && !isReadOnly) {
        setPendingWrite(replacedType, {
          status: 'unsaved',
          dataUrl,
        });
      }
    }
  };

  const capturePhoto = (targetDoc: string) => {
    setCameraError(null);

    // Live Executive: only a real camera frame may become ready to save.
    if (liveExecutiveMode) {
      if (!videoRef.current || !streamRef.current) {
        setCameraError(
          targetDoc === 'photo'
            ? 'Owner live photo requires a fresh tablet camera capture. Tap Retry to open the camera.'
            : 'Camera is not ready. Tap Retry to open the camera, then take the photo again.'
        );
        return;
      }
      const encoded = encodeVideoFrameAsJpeg(videoRef.current);
      if (encoded.ok === false) {
        setCameraError(encoded.message);
        return;
      }
      applyCapturedImage(targetDoc, encoded.dataUrl);
      stopCamera();
      showToast('Photo captured — save to Firebase to keep it.');
      return;
    }

    // Mock / local preview path — SVG simulator remains for offline UI demos only.
    let dataUrl = '';
    if (videoRef.current && streamRef.current) {
      const encoded = encodeVideoFrameAsJpeg(videoRef.current);
      if (encoded.ok) {
        dataUrl = encoded.dataUrl;
      }
    }
    if (!dataUrl) {
      if (targetDoc === 'nrc_front') {
        dataUrl = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="250" viewBox="0 0 400 250"><rect width="400" height="250" fill="%23e2e8f0" rx="12"/><text x="20" y="40" font-family="sans-serif" font-size="13" font-weight="bold" fill="%231e293b">REPUBLIC OF ZAMBIA - NRC</text><rect x="20" y="60" width="80" height="100" fill="%2394a3b8" rx="6"/><text x="120" y="80" font-family="sans-serif" font-size="12" fill="%231e293b">NRC: ${draft.ownerNrcNumber || '619283/21/1'}</text><text x="120" y="105" font-family="sans-serif" font-size="12" fill="%231e293b">Name: ${draft.ownerFullLegalName.toUpperCase()}</text><text x="120" y="130" font-family="sans-serif" font-size="12" fill="%231e293b">DOB: ${draft.ownerDateOfBirth}</text><text x="120" y="155" font-family="sans-serif" font-size="11" fill="%230284c7">TABLET VERIFIED ORIGINAL</text></svg>`;
      } else if (targetDoc === 'nrc_back') {
        dataUrl = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="250" viewBox="0 0 400 250"><rect width="400" height="250" fill="%23e2e8f0" rx="12"/><text x="20" y="40" font-family="sans-serif" font-size="13" font-weight="bold" fill="%231e293b">NRC REVERSE (THUMBPRINT)</text><rect x="20" y="70" width="100" height="80" fill="%23cbd5e1" rx="4"/><text x="140" y="100" font-family="sans-serif" font-size="12" fill="%231e293b">Registrar Seal Verified</text></svg>`;
      } else if (targetDoc === 'photo') {
        dataUrl = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><rect width="300" height="300" fill="%23f1f5f9" rx="16"/><circle cx="150" cy="110" r="50" fill="%230d9488"/><circle cx="150" cy="240" r="85" fill="%230d9488"/><text x="70" y="285" font-family="sans-serif" font-size="12" font-weight="bold" fill="%230f766e">LIVE TABLET CAPTURE</text></svg>`;
      } else {
        dataUrl = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="250" viewBox="0 0 400 250"><rect width="400" height="250" fill="%23f8fafc" stroke="%23cbd5e1" rx="8"/><text x="30" y="40" font-family="sans-serif" font-size="13" font-weight="bold" fill="%230f172a">PACRA CERTIFICATE OF REGISTRATION</text><text x="30" y="80" font-family="sans-serif" font-size="12" fill="%23334155">No: ${draft.pacraRegistrationNumber || 'PACRA-ZM-8820'}</text><text x="30" y="110" font-family="sans-serif" font-size="12" fill="%23334155">Company: ${draft.legalBusinessName}</text></svg>`;
      }
    }

    applyCapturedImage(targetDoc, dataUrl);
    stopCamera();
    showToast('Photo captured successfully.');
  };

  // Canvas E-Signature
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    isDrawingRef.current = true;
    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    setIsDrawing(false);
    if (canvasRef.current) {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      setDraft((prev) => ({
        ...prev,
        eSignatureData: dataUrl,
        eSignatureTimestamp: new Date().toISOString(),
      }));
      if (liveExecutiveMode && !isReadOnly) {
        setPendingWrite('signature', {
          status: 'unsaved',
          dataUrl,
        });
      }
    }
  };

  const handleClearSignature = () => {
    if (liveExecutiveMode && pendingWrites.signature) {
      discardUnsavedCapture('signature');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(Boolean(evidence?.signature));
    setDraft((prev) => ({
      ...prev,
      eSignatureData: undefined,
      eSignatureTimestamp: undefined,
    }));
  };

  const hasPersistedNrcFront = Boolean(evidence?.nrcFront);
  const hasPersistedNrcBack = Boolean(evidence?.nrcBack);
  const hasPersistedOwnerLivePhoto = Boolean(evidence?.ownerLivePhoto);
  const hasPersistedSignature = Boolean(evidence?.signature);
  const hasPersistedTerms = Boolean(evidence?.termsAcceptance);

  const hasSavedNrcFront =
    Boolean(draft.nrcFrontImage) || hasPersistedNrcFront;
  const hasSavedNrcBack =
    Boolean(draft.nrcBackImage) || hasPersistedNrcBack;
  const hasSavedPacra =
    Boolean(draft.supportingBusinessDoc || draft.pacraDocument) ||
    Boolean(evidence?.pacraCertificate);
  const hasSavedOwnerLivePhoto =
    Boolean(draft.ownerLivePhoto) || hasPersistedOwnerLivePhoto;
  const hasSavedSignature =
    Boolean(draft.eSignatureData) ||
    hasSignature ||
    hasPersistedSignature;
  const hasSavedTerms =
    Boolean(draft.acceptedOnboardingTerms) || hasPersistedTerms;

  const hasBlockingPendingEvidence = Object.entries(pendingWrites).some(
    ([key, write]) => {
      if (!write) return false;
      if (
        write.status === 'saving' ||
        write.status === 'unsaved' ||
        write.status === 'error' ||
        write.status === 'refresh_error'
      ) {
        // PACRA is optional for workflow progression, but unsaved PACRA still
        // blocks activation submit until saved or discarded.
        return true;
      }
      return key === 'terms' && write.status === 'saving';
    }
  );

  const resolveEvidenceDisplayUrl = (
    localDataUrl: string | undefined,
    evidenceType: BusinessOnboardingEvidenceImageType
  ): string | null => {
    const pending = pendingWrites[evidenceType];
    if (pending?.dataUrl) return pending.dataUrl;
    if (localDataUrl) return localDataUrl;
    const receipt = receiptForEvidenceType(evidence, evidenceType);
    const preview = evidencePreviews[evidenceType];
    if (
      receipt &&
      preview &&
      preview.sourceContentSha256 === receipt.contentSha256
    ) {
      return preview.dataUrl;
    }
    return null;
  };

  const renderEvidenceWriteStatus = (writeKey: EvidenceWriteKey) => {
    const pending = pendingWrites[writeKey];
    if (!pending) {
      const persisted =
        writeKey === 'terms'
          ? hasPersistedTerms
          : Boolean(
              receiptForEvidenceType(
                evidence,
                writeKey as BusinessOnboardingEvidenceImageType
              )
            );
      if (persisted) {
        return (
          <div className="text-[10px] text-teal-700 font-semibold">
            Saved to Firebase
          </div>
        );
      }
      return null;
    }
    if (pending.status === 'saving') {
      return (
        <div className="text-[10px] text-[#0D93AA] font-semibold">
          Saving…
        </div>
      );
    }
    if (pending.status === 'unsaved') {
      return (
        <div className="text-[10px] text-amber-700 font-semibold">
          Unsaved capture — previous saved receipt kept until this upload
          succeeds
        </div>
      );
    }
    if (pending.status === 'refresh_error') {
      return (
        <div className="text-[10px] text-amber-800 space-y-1">
          <div>{pending.error}</div>
          <button
            type="button"
            onClick={() => void retryEvidenceRefreshOnly(writeKey)}
            className="underline font-semibold"
          >
            Retry refresh
          </button>
        </div>
      );
    }
    return (
      <div className="text-[10px] text-rose-600 space-y-1">
        <div>{pending.error || 'Save failed. Retry or discard.'}</div>
      </div>
    );
  };

  // Step Validation & Progression
  const handleNextStep = async () => {
    setError(null);

    // Read-only: allow browsing steps for authorized previews without re-validation.
    if (isReadOnly) {
      setCurrentStep((prev) => Math.min(8, prev + 1));
      return;
    }

    // Step-specific validations
    if (currentStep === 1) {
      if (!draft.ownerFullLegalName.trim()) {
        setError('Please enter the Business Owner full name.');
        return;
      }
      if (!draft.legalBusinessName.trim()) {
        setError('Please enter the Business name.');
        return;
      }
    } else if (currentStep === 2) {
      if (!draft.pacraRegistrationNumber.trim()) {
        setError('Please enter the official PACRA registration number.');
        return;
      }
      if (!draft.primaryBusinessAddress.trim()) {
        setError('Please provide the primary business address.');
        return;
      }
    } else if (currentStep === 3) {
      if (!draft.ownerFullLegalName.trim()) {
        setError('Please enter the Business Owner full legal name.');
        return;
      }
      const nrcDigits = normalizeNrcDigits(draft.ownerNrcNumber);
      if (nrcDigits.length < 9 || !isValidZambianNrc(draft.ownerNrcNumber)) {
        setError('Please enter the complete 9-digit NRC number.');
        setNrcError('Please enter the complete 9-digit NRC number.');
        return;
      }

      // Local preview only — live uniqueness is enforced server-side on submit/upload.
      if (!liveExecutiveMode) {
        const allApps = businessOnboardingService.getApplications();
        const duplicate = allApps.find(
          (a) =>
            a.id !== application?.id &&
            a.digitalOnboarding?.ownerNrcNumber &&
            normalizeNrcDigits(a.digitalOnboarding.ownerNrcNumber) === nrcDigits
        );
        if (duplicate) {
          setError(
            `This NRC number is already registered under ${duplicate.websiteData.businessName} (${duplicate.websiteData.ownerFullName}).`
          );
          setNrcError(
            'This NRC number is already registered to another Business Owner.'
          );
          return;
        }
      }

      if (!draft.ownerEmail.trim()) {
        setError('Business Owner email is mandatory before digital onboarding can be submitted.');
        return;
      }
    } else if (currentStep === 4) {
      if (!hasSavedNrcFront) {
        setError('Please capture the NRC Front image.');
        return;
      }
      if (!hasSavedNrcBack) {
        setError('Please capture the NRC Back image.');
        return;
      }
    } else if (currentStep === 5) {
      if (!hasSavedOwnerLivePhoto) {
        setError('Please capture the live photograph of the Business Owner.');
        return;
      }
    } else if (currentStep === 6) {
      // Step 6: Operational setup
      if (draft.proposedStoresCount < 1) {
        setError('Proposed stores count must be at least 1.');
        return;
      }
    } else if (currentStep === 7) {
      // Step 7: Terms & Conditions Acceptance — saved receipt counts toward the requirement.
      if (!hasSavedTerms) {
        setError('The Business Owner must read and accept the Terms & Conditions before continuing to signature.');
        return;
      }

      if (evidence?.termsAcceptance) {
        if (!draft.acceptedOnboardingTerms) {
          applyTermsFromEvidence(evidence.termsAcceptance);
        }
        const saved = await handleSaveDraft();
        if (!saved) return;
        setCurrentStep((prev) => Math.min(8, prev + 1));
        return;
      }

      // Record verified Terms Acceptance metadata
      const ts = new Date().toISOString();
      const termsRecord = createTermsAcceptanceRecord({
        ownerFullName:
          draft.ownerFullLegalName ||
          assignment?.websiteData.ownerFullName ||
          application?.websiteData.ownerFullName ||
          '',
        ownerId:
          assignment?.businessOwnerId ||
          application?.businessOwnerId ||
          'TB-BOO-Pending',
        businessName:
          draft.legalBusinessName ||
          assignment?.websiteData.businessName ||
          application?.websiteData.businessName ||
          '',
        businessId:
          assignment?.businessId ||
          application?.businessId ||
          'TB-BIZ-Pending',
        onboardingReference: assignment?.applicationId || application?.id || id || '',
        executiveId,
        executiveName,
        timestamp: ts,
      });

      setDraft((prev) => ({
        ...prev,
        acceptedOnboardingTerms: true,
        termsVersionAccepted: ACTIVE_TERMS_CONFIG.version,
        termsAcceptedTimestamp: ts,
        termsAcceptanceRecord: termsRecord,
      }));
    }

    const saved = await handleSaveDraft();
    if (!saved) return;
    setCurrentStep((prev) => Math.min(8, prev + 1));
  };

  const handlePrevStep = async () => {
    setError(null);
    if (isReadOnly) {
      setCurrentStep((prev) => Math.max(1, prev - 1));
      return;
    }
    const saved = await handleSaveDraft();
    if (!saved) return;
    setCurrentStep((prev) => Math.max(1, prev - 1));
  };

  // Final Submit for Activation (from Step 8 E-Signature)
  const handleSubmitForActivation = async () => {
    if (isReadOnly || isSubmitting || submitSucceeded) return;
    setError(null);

    if (!hasSavedTerms) {
      setError('Terms & Conditions must be accepted prior to submission.');
      setCurrentStep(7);
      return;
    }

    if (!hasSavedSignature) {
      setError('Handwritten signature on tablet is required. Please sign inside the signature box.');
      return;
    }

    if (liveExecutiveMode && id) {
      if (hasBlockingPendingEvidence) {
        setError(
          'Finish or discard unsaved evidence captures before submitting. Do not submit while a save is pending.'
        );
        return;
      }
      if (
        !hasPersistedNrcFront ||
        !hasPersistedNrcBack ||
        !hasPersistedOwnerLivePhoto ||
        !hasPersistedTerms ||
        !hasPersistedSignature
      ) {
        setError(
          'Required evidence must be saved to Firebase before submission (NRC front/back, live photo, terms acceptance, and signature). PACRA remains optional.'
        );
        return;
      }

      setIsSubmitting(true);
      try {
        const canonicalId = assignment?.applicationId || id;
        // Persist latest editable fields before submit (revision-checked).
        try {
          const saved = await saveBusinessOnboardingDraft({
            applicationId: canonicalId,
            expectedRevision: draftRevision,
            draft: { ...draft, currentStep },
          });
          setDraftRevision(saved.revision);
        } catch (saveErr) {
          throw mapBusinessOnboardingExecutiveError(saveErr);
        }

        const receipt = await submitBusinessOnboardingForActivation(canonicalId);
        setSubmitReceipt(receipt);
        setSubmitSucceeded(true);
        setIsReadOnly(true);
        setApplicationStatus(receipt.status);
        showToast(
          receipt.created
            ? 'Onboarding submitted for TellerBud Admin activation.'
            : 'Already submitted for activation.'
        );

        try {
          await refreshLiveAssignment(true);
          setRefreshFailed(false);
          setRefreshErrorMessage(null);
        } catch (refreshErr) {
          setRefreshFailed(true);
          setRefreshErrorMessage(
            mapBusinessOnboardingExecutiveError(refreshErr).message
          );
        }
        try {
          await loadEvidenceForAssignment(canonicalId);
        } catch {
          /* evidence retry banner handles failure */
        }
      } catch (err) {
        setError(mapBusinessOnboardingExecutiveError(err).message);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (isLiveFirebaseSuperAdminSession(currentUser)) {
      setError(
        'Mock tablet onboarding submit is not available in a live Super Admin session.'
      );
      return;
    }

    if (!application) return;
    const res = businessOnboardingService.submitOnboardingForActivation(
      application.id,
      draft,
      executiveId,
      executiveName
    );

    if (res.success) {
      showToast('Onboarding completed & submitted for TellerBud Admin activation!');
      setTimeout(() => {
        navigate(`/super-admin/people/business-onboarding/${application.id}`);
      }, 1200);
    } else {
      setError(res.error || 'Failed to submit onboarding record.');
    }
  };

  const handleRetryAssignmentRefresh = async () => {
    if (!submitSucceeded || isRefreshing) return;
    try {
      await refreshLiveAssignment(false);
      showToast('Assignment refreshed.');
    } catch {
      // refreshFailed already set
    }
  };

  const tabletShellClass = isExecutivePortalRoute
    ? 'min-h-screen bg-[#FAFAFA] text-xs'
    : 'w-full text-xs';

  if (bootstrapLoading) {
    return (
      <div className={tabletShellClass}>
        <main
          id="executive-tablet-page"
          className="p-4 sm:p-6 lg:p-8 space-y-4 w-full"
        >
          {isExecutivePortalRoute ? (
            <h1 className="text-base font-bold text-[#102025]">Tablet Onboarding</h1>
          ) : null}
          <div className="bg-white border border-gray-100 rounded-xl shadow-sm p-8 flex items-center justify-center gap-2 text-xs text-gray-500 w-full">
            <div className="inline-block animate-spin w-4 h-4 border-2 border-[#0D93AA] border-t-transparent rounded-full" />
            Loading Executive tablet assignment…
          </div>
        </main>
      </div>
    );
  }

  if (bootstrapError && !application && !assignment) {
    return (
      <div className={tabletShellClass}>
        <main
          id="executive-tablet-page"
          className="p-4 sm:p-6 lg:p-8 space-y-4 w-full"
        >
          {isExecutivePortalRoute ? (
            <h1 className="text-base font-bold text-[#102025]">Tablet Onboarding</h1>
          ) : null}
          <div
            role="alert"
            className="bg-white border border-rose-200 rounded-xl shadow-sm p-5 space-y-3 w-full"
          >
            <div className="flex items-start gap-2 text-rose-700 text-xs">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{bootstrapError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isExecutivePortalRoute) {
                  navigate(assignmentsHomePath);
                  return;
                }
                navigate(-1);
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold"
            >
              {isExecutivePortalRoute ? 'Back to My Assignments' : 'Go back'}
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (!application && !assignment) {
    return (
      <div className={tabletShellClass}>
        <main
          id="executive-tablet-page"
          className="p-4 sm:p-6 lg:p-8 space-y-4 w-full"
        >
          {isExecutivePortalRoute ? (
            <h1 className="text-base font-bold text-[#102025]">Tablet Onboarding</h1>
          ) : null}
          <div className="bg-white border border-gray-100 rounded-xl shadow-sm p-8 text-center text-xs text-gray-500 w-full">
            Onboarding assignment was not found.
          </div>
        </main>
      </div>
    );
  }

  const displayBusinessName =
    draft.legalBusinessName ||
    assignment?.websiteData.businessName ||
    application?.websiteData.businessName ||
    'Business Onboarding';
  const displayBusinessId =
    assignment?.businessId ||
    application?.businessId ||
    'TB-BIZ-Pending';
  const pendingReschedule =
    liveExecutiveMode &&
    assignment?.appointment.status === 'Pending Reschedule';
  const returnedForCorrection =
    applicationStatus === 'Returned for Correction' ||
    application?.status === 'Returned for Correction';
  const canEditLive =
    liveExecutiveMode &&
    !isReadOnly &&
    isExecutiveEditableApplicationStatus(applicationStatus);

  const STEPS = [
    { num: 1, label: 'Prefilled Info' },
    { num: 2, label: 'Business Details' },
    { num: 3, label: 'Owner Details' },
    { num: 4, label: 'NRC & Documents' },
    { num: 5, label: 'Live Photo' },
    { num: 6, label: 'Account Setup' },
    { num: 7, label: 'Terms & Conditions' },
    { num: 8, label: 'Business Owner E-Sign' },
  ];

  return (
    <div
      className={`${tabletShellClass} flex flex-col justify-between pb-12 select-none`}
    >
      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-2xl animate-in slide-in-from-top-2">
          <CheckCircle2 size={15} className="text-teal-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {isExecutivePortalRoute ? (
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between sticky top-0 z-30">
          <p className="text-sm font-bold text-[#102025] tracking-tight">
            TellerBud Executive
          </p>
          <span className="font-mono text-[11px] text-slate-500">{executiveId}</span>
        </header>
      ) : null}

      <main
        id="executive-tablet-page"
        className="p-4 sm:p-6 lg:p-8 space-y-4 w-full flex-1"
      >
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (isExecutivePortalRoute) {
                  navigate(assignmentsHomePath);
                  return;
                }
                if (application) {
                  navigate(
                    `/super-admin/people/business-onboarding/${application.id}`
                  );
                  return;
                }
                navigate(-1);
              }}
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              title={
                isExecutivePortalRoute
                  ? 'Back to My Assignments'
                  : 'Exit Tablet Mode'
              }
              aria-label={
                isExecutivePortalRoute
                  ? 'Back to My Assignments'
                  : 'Exit Tablet Mode'
              }
            >
              <ArrowLeft size={16} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-[#102025] truncate">
                {displayBusinessName}
              </h1>
              <p className="text-[11px] text-slate-500 mt-0.5">
                <span className="font-mono">{displayBusinessId}</span>
                {(applicationStatus || application?.status) && (
                  <>
                    {' · '}
                    {applicationStatus || application?.status}
                  </>
                )}
                {' · '}
                <span className="font-mono">{executiveId}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSaveDraft()}
            disabled={isReadOnly || isSavingDraft || isSubmitting}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Save size={13} />
            <span>{isSavingDraft ? 'Saving…' : 'Save Draft'}</span>
          </button>
        </div>

      {/* 8-Step Horizontal Progress Bar */}
      <div className="bg-white border border-gray-100 rounded-xl px-3 py-2.5 overflow-x-auto shadow-sm w-full">
        <div className="flex items-center justify-between min-w-[840px] w-full gap-2">
          {STEPS.map((s) => {
            const isDone = currentStep > s.num;
            const isCurrent = currentStep === s.num;

            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num <= currentStep || isDone) {
                    setCurrentStep(s.num);
                  }
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isCurrent
                    ? 'bg-[#0D93AA] text-white shadow-xs'
                    : isDone
                    ? 'bg-teal-50 text-teal-800 border border-teal-200'
                    : 'bg-slate-50 text-slate-400 border border-slate-200'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                    isCurrent
                      ? 'bg-white text-[#0D93AA]'
                      : isDone
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isDone ? <CheckCircle2 size={12} /> : s.num}
                </div>
                <span className="whitespace-nowrap">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-6 w-full">
          {liveExecutiveMode && pendingReschedule && !isReadOnly && (
            <div
              role="status"
              className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-950 text-xs space-y-1"
            >
              <p className="font-semibold flex items-center gap-2">
                <Calendar size={14} className="shrink-0" />
                Appointment status: Pending Reschedule
              </p>
              <p>
                Super Admin returned this package for correction. The scheduled
                appointment (
                <span className="font-mono font-semibold">
                  {assignment?.appointment.scheduledOnboardingDate}
                </span>
                ) stays on record. There is no Executive reschedule callable yet
                — continue correcting the requested items and resubmit when
                ready.
              </p>
            </div>
          )}

          {liveExecutiveMode &&
            !isReadOnly &&
            !submitSucceeded &&
            (returnedForCorrection ||
              Boolean(assignment?.correctionNotes?.trim())) && (
            <div
              role="status"
              className="p-4 bg-orange-50 border border-orange-200 rounded-2xl text-orange-950 text-xs space-y-1.5"
            >
              <p className="font-semibold">
                {returnedForCorrection
                  ? 'Returned for Correction'
                  : 'Correction notes'}
              </p>
              <p className="whitespace-pre-wrap text-orange-950/95">
                {assignment?.correctionNotes?.trim()
                  ? assignment.correctionNotes
                  : 'No correction notes were provided.'}
              </p>
            </div>
          )}

          {(isReadOnly || submitSucceeded) && (
            <div
              role="status"
              className="p-4 bg-teal-50 border border-teal-200 rounded-2xl text-teal-950 text-xs space-y-2"
            >
              <p className="font-semibold flex items-center gap-2">
                <CheckCircle2 size={14} className="shrink-0" />
                Status:{' '}
                {submitReceipt?.status ||
                  applicationStatus ||
                  'Submitted for Activation'}{' '}
                (read-only)
              </p>
              {submitReceipt && (
                <p>
                  Submitted at{' '}
                  <span className="font-mono">{submitReceipt.submittedAt}</span>
                  {submitReceipt.created ? '' : ' · already recorded'}.
                </p>
              )}
              {refreshFailed && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-amber-900">
                    Submission succeeded, but refreshing the assignment failed.
                    Retry refresh — do not resubmit.
                    {refreshErrorMessage ? ` ${refreshErrorMessage}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRetryAssignmentRefresh()}
                    disabled={isRefreshing}
                    className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-950 text-[11px] font-semibold disabled:opacity-60"
                  >
                    {isRefreshing ? 'Refreshing…' : 'Retry refresh'}
                  </button>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 flex items-center gap-2.5 text-xs">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {liveExecutiveMode && evidenceLoadError && (
            <div
              role="alert"
              className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-950 flex flex-col sm:flex-row sm:items-center gap-3 text-xs"
            >
              <div className="flex items-start gap-2.5 flex-1">
                <AlertCircle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Saved evidence could not be loaded. This is not the same as a
                  missing capture — retry to restore receipts.
                  {evidenceLoadError ? ` ${evidenceLoadError}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (assignment?.applicationId) {
                    void loadEvidenceForAssignment(assignment.applicationId);
                  }
                }}
                disabled={isLoadingEvidence || !assignment?.applicationId}
                className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-950 text-[11px] font-semibold disabled:opacity-60 shrink-0"
              >
                {isLoadingEvidence ? 'Retrying…' : 'Retry evidence load'}
              </button>
            </div>
          )}

          {liveExecutiveMode && isLoadingEvidence && !evidence && !evidenceLoadError && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-slate-600 text-xs">
              Loading saved evidence receipts…
            </div>
          )}

          <fieldset
            disabled={isReadOnly || (liveExecutiveMode && !canEditLive && !isReadOnly)}
            className="space-y-6 min-w-0 disabled:opacity-90"
          >

          {/* STEP 1: Prefilled Application Information */}
          {currentStep === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#0D93AA] text-white text-xs flex items-center justify-center">
                    1
                  </span>
                  <span>Prefilled Website Application Information</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Business Name</label>
                  <input
                    type="text"
                    value={draft.legalBusinessName}
                    onChange={(e) => setDraft({ ...draft, legalBusinessName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Business Owner Full Name</label>
                  <input
                    type="text"
                    value={draft.ownerFullLegalName}
                    onChange={(e) => setDraft({ ...draft, ownerFullLegalName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Contact Phone Number</label>
                  <input
                    type="text"
                    value={draft.ownerPhone}
                    onChange={(e) => setDraft({ ...draft, ownerPhone: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-mono font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Contact Email</label>
                  <input
                    type="email"
                    value={draft.ownerEmail}
                    onChange={(e) => setDraft({ ...draft, ownerEmail: e.target.value })}
                    placeholder="Mandatory for activation confirmation"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-medium focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Operating Cities</label>
                  <input
                    type="text"
                    value={draft.operatingCities.join(', ')}
                    readOnly
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700 font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Agents Count</label>
                  <input
                    type="number"
                    value={draft.numberOfAgents}
                    onChange={(e) => setDraft({ ...draft, numberOfAgents: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-bold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Business Information */}
          {currentStep === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#0D93AA] text-white text-xs flex items-center justify-center">
                    2
                  </span>
                  <span>Registered Business Information</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Trading Name (if different)</label>
                  <input
                    type="text"
                    value={draft.tradingName}
                    onChange={(e) => setDraft({ ...draft, tradingName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    PACRA Registration Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={draft.pacraRegistrationNumber}
                    onChange={(e) => setDraft({ ...draft, pacraRegistrationNumber: e.target.value.toUpperCase() })}
                    placeholder="e.g. PACRA-12023-884910"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-mono font-bold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    Legal Business Structure <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={draft.businessType}
                    onChange={(e) => setDraft({ ...draft, businessType: e.target.value as BusinessLegalType })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA] cursor-pointer"
                  >
                    {LEGAL_STRUCTURES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Business Registration Date</label>
                  <input
                    type="date"
                    value={draft.businessRegistrationDate}
                    onChange={(e) => setDraft({ ...draft, businessRegistrationDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    Primary Business Operating Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={draft.primaryBusinessAddress}
                    onChange={(e) => setDraft({ ...draft, primaryBusinessAddress: e.target.value })}
                    placeholder="e.g. Plot 4180, Lumumba Road, Light Industrial Area, Lusaka"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Business Owner Information */}
          {currentStep === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#0D93AA] text-white text-xs flex items-center justify-center">
                    3
                  </span>
                  <span>Business Owner Identity Details</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    Full Legal Name (as per NRC) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={draft.ownerFullLegalName}
                    onChange={(e) => setDraft({ ...draft, ownerFullLegalName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    NRC Number <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={11}
                      value={draft.ownerNrcNumber}
                      onChange={handleNrcChange}
                      onKeyDown={handleNrcKeyDown}
                      onPaste={handleNrcPaste}
                      onBlur={handleNrcBlur}
                      placeholder="123456/00/1"
                      className={`w-full bg-slate-50 border ${
                        nrcError ? 'border-rose-400 bg-rose-50/30 ring-1 ring-rose-300' : 'border-slate-200'
                      } rounded-xl px-4 py-3 text-sm text-slate-900 font-mono font-bold tracking-wider focus:bg-white focus:ring-2 focus:ring-[#0D93AA] focus:border-transparent transition-all`}
                      required
                    />
                  </div>
                  {nrcError ? (
                    <p className="text-[11px] font-medium text-rose-600 flex items-center gap-1 mt-1">
                      <AlertCircle size={12} className="shrink-0" />
                      <span>{nrcError}</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Enter 9 digits. The NRC format will be applied automatically.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Date of Birth</label>
                  <input
                    type="date"
                    value={draft.ownerDateOfBirth}
                    onChange={(e) => setDraft({ ...draft, ownerDateOfBirth: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    Position / Role in Business <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={draft.ownerPosition}
                    onChange={(e) => setDraft({ ...draft, ownerPosition: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    Mandatory Activation Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={draft.ownerEmail}
                    onChange={(e) => setDraft({ ...draft, ownerEmail: e.target.value })}
                    placeholder="Required for activation passcode dispatch"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Residential Address</label>
                  <input
                    type="text"
                    value={draft.ownerResidentialAddress}
                    onChange={(e) => setDraft({ ...draft, ownerResidentialAddress: e.target.value })}
                    placeholder="e.g. Stand 891, Woodlands Extension, Lusaka"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: NRC and Document Capture (Tablet Camera) */}
          {currentStep === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#0D93AA] text-white text-xs flex items-center justify-center">
                    4
                  </span>
                  <span>Tablet Camera Document Capture</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Position documents flat under good light. Take clear captures of NRC Front, Reverse, and PACRA certificate.
                </p>
              </div>

              {/* Active Camera Preview Box */}
              {cameraActive && cameraActive !== 'photo' && (
                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-teal-300 uppercase tracking-wider">
                      Live Tablet Camera Stream •{' '}
                      {cameraActive.replace('_', ' ').toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-2.5 py-1 rounded-lg bg-white/20 text-xs font-semibold hover:bg-white/30 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  {cameraError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-amber-400/50 bg-amber-950/40 p-4 space-y-3"
                    >
                      <div className="flex items-start gap-2 text-amber-100 text-xs">
                        <AlertCircle size={16} className="shrink-0 mt-0.5" />
                        <span>{cameraError}</span>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        Previously saved evidence stays on file. Capture again
                        when the camera is available
                        {cameraActive === 'pacra' ||
                        cameraActive === 'nrc_front' ||
                        cameraActive === 'nrc_back'
                          ? ' (NRC / PACRA still use the tablet camera on this route).'
                          : '.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => void startCamera(cameraActive)}
                        disabled={cameraStarting}
                        className="px-4 py-2 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-xs disabled:opacity-50"
                      >
                        {cameraStarting ? 'Opening camera…' : 'Retry camera'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-h-[300px] flex items-center justify-center border border-slate-700">
                        {cameraStarting && (
                          <span className="absolute z-10 text-[11px] text-teal-200">
                            Starting camera…
                          </span>
                        )}
                        <video
                          ref={videoRef}
                          className="w-full h-full object-cover"
                          autoPlay
                          playsInline
                          muted
                        />
                        <div className="absolute inset-4 border-2 border-dashed border-teal-400/70 rounded-xl pointer-events-none flex items-center justify-center">
                          <span className="bg-slate-900/80 px-3 py-1 rounded-full text-[11px] text-teal-300 font-medium">
                            Align Document inside Border
                          </span>
                        </div>
                      </div>
                      <div className="flex justify-center pt-2">
                        <button
                          type="button"
                          onClick={() => capturePhoto(cameraActive)}
                          disabled={
                            cameraStarting ||
                            (liveExecutiveMode && !cameraStreamReady)
                          }
                          className="px-6 py-3 rounded-2xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-sm shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <Camera size={18} />
                          <span>Take Photo & Confirm</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Document Capture Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(
                  [
                    {
                      type: 'nrcFront' as const,
                      camera: 'nrc_front',
                      label: 'NRC Front Document',
                      alt: 'NRC Front',
                      localUrl: draft.nrcFrontImage,
                      hasSaved: hasSavedNrcFront,
                      captureLabel: hasSavedNrcFront
                        ? 'Retake NRC Front'
                        : 'Capture NRC Front',
                      icon: FileText,
                    },
                    {
                      type: 'nrcBack' as const,
                      camera: 'nrc_back',
                      label: 'NRC Reverse Side',
                      alt: 'NRC Back',
                      localUrl: draft.nrcBackImage,
                      hasSaved: hasSavedNrcBack,
                      captureLabel: hasSavedNrcBack
                        ? 'Retake NRC Back'
                        : 'Capture NRC Back',
                      icon: FileText,
                    },
                    {
                      type: 'pacraCertificate' as const,
                      camera: 'pacra',
                      label: 'PACRA Certificate',
                      alt: 'PACRA',
                      localUrl: draft.supportingBusinessDoc || draft.pacraDocument,
                      hasSaved: hasSavedPacra,
                      captureLabel: hasSavedPacra ? 'Retake PACRA' : 'Capture PACRA',
                      icon: Building2,
                    },
                  ] as const
                ).map((slot) => {
                  const displayUrl = resolveEvidenceDisplayUrl(
                    slot.localUrl,
                    slot.type
                  );
                  const receipt = receiptForEvidenceType(evidence, slot.type);
                  const previewErr = evidencePreviewErrors[slot.type];
                  const previewBusy = Boolean(evidencePreviewLoading[slot.type]);
                  const Icon = slot.icon;
                  return (
                    <div
                      key={slot.type}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-center"
                    >
                      <div className="font-bold text-slate-800 text-xs flex items-center justify-center gap-1.5">
                        <Icon size={14} className="text-[#0D93AA]" />
                        <span>{slot.label}</span>
                      </div>
                      <div
                        className="h-40 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center p-2"
                        role={
                          liveExecutiveMode && receipt && !displayUrl
                            ? 'button'
                            : undefined
                        }
                        tabIndex={
                          liveExecutiveMode && receipt && !displayUrl
                            ? 0
                            : undefined
                        }
                        onClick={() => {
                          if (liveExecutiveMode && receipt && !displayUrl) {
                            void openEvidencePreview(slot.type);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (
                            liveExecutiveMode &&
                            receipt &&
                            !displayUrl &&
                            (e.key === 'Enter' || e.key === ' ')
                          ) {
                            e.preventDefault();
                            void openEvidencePreview(slot.type);
                          }
                        }}
                      >
                        {displayUrl ? (
                          <img
                            src={displayUrl}
                            alt={slot.alt}
                            className="h-full object-contain"
                          />
                        ) : receipt ? (
                          <div className="text-teal-700 text-xs font-medium px-2 space-y-1">
                            <div>Saved on server</div>
                            <div className="text-[10px] text-slate-500">
                              {previewBusy
                                ? 'Loading preview…'
                                : 'Tap to open preview'}
                            </div>
                          </div>
                        ) : (
                          <div className="text-slate-400 text-xs italic">
                            No capture yet
                          </div>
                        )}
                      </div>
                      {previewErr && (
                        <div className="text-[10px] text-rose-600 flex items-center justify-center gap-1">
                          <span>{previewErr}</span>
                          <span
                            role="button"
                            tabIndex={0}
                            className="underline font-semibold cursor-pointer"
                            onClick={() => void openEvidencePreview(slot.type)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                void openEvidencePreview(slot.type);
                              }
                            }}
                          >
                            Retry
                          </span>
                        </div>
                      )}
                      {liveExecutiveMode && renderEvidenceWriteStatus(slot.type)}
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => startCamera(slot.camera)}
                          disabled={pendingWrites[slot.type]?.status === 'saving'}
                          className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                        >
                          <Camera size={14} />
                          <span>{slot.captureLabel}</span>
                        </button>
                      )}
                      {!isReadOnly &&
                        liveExecutiveMode &&
                        pendingWrites[slot.type] &&
                        pendingWrites[slot.type]?.status !== 'refresh_error' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => void saveEvidenceImage(slot.type)}
                              disabled={
                                pendingWrites[slot.type]?.status === 'saving'
                              }
                              className="flex-1 py-2 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-[11px] disabled:opacity-50"
                            >
                              {pendingWrites[slot.type]?.status === 'saving'
                                ? 'Saving…'
                                : pendingWrites[slot.type]?.status === 'error'
                                  ? 'Retry save'
                                  : 'Save to Firebase'}
                            </button>
                            <button
                              type="button"
                              onClick={() => discardUnsavedCapture(slot.type)}
                              disabled={
                                pendingWrites[slot.type]?.status === 'saving'
                              }
                              className="flex-1 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-[11px] disabled:opacity-50"
                            >
                              Discard
                            </button>
                          </div>
                        )}
                      {isReadOnly && receipt && !displayUrl && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => void openEvidencePreview(slot.type)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              void openEvidencePreview(slot.type);
                            }
                          }}
                          className="w-full py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Eye size={14} />
                          <span>
                            {previewBusy ? 'Loading…' : 'View saved preview'}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: Business Owner Live Photograph */}
          {currentStep === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#0D93AA] text-white text-xs flex items-center justify-center">
                    5
                  </span>
                  <span>Live Business Owner Photograph</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Capture a clear live facial portrait of {draft.ownerFullLegalName} using the tablet camera.
                </p>
              </div>

              {cameraActive === 'photo' ? (
                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-teal-300 uppercase tracking-wider">
                      Owner live camera
                    </span>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-2.5 py-1 rounded-lg bg-white/20 text-xs font-semibold hover:bg-white/30 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  {cameraError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-amber-400/50 bg-amber-950/40 p-4 space-y-3 max-w-md mx-auto"
                    >
                      <div className="flex items-start gap-2 text-amber-100 text-xs">
                        <AlertCircle size={16} className="shrink-0 mt-0.5" />
                        <span>{cameraError}</span>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        A fresh tablet camera capture is required for the Owner
                        live photo. Any previously saved live photo remains on
                        file until a new capture is saved.
                      </p>
                      <button
                        type="button"
                        onClick={() => void startCamera('photo')}
                        disabled={cameraStarting}
                        className="px-4 py-2 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-xs disabled:opacity-50"
                      >
                        {cameraStarting ? 'Opening camera…' : 'Retry camera'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="relative rounded-2xl overflow-hidden bg-black aspect-square max-w-sm mx-auto flex items-center justify-center border border-slate-700">
                        {cameraStarting && (
                          <span className="absolute z-10 text-[11px] text-teal-200">
                            Starting camera…
                          </span>
                        )}
                        <video
                          ref={videoRef}
                          className="w-full h-full object-cover"
                          autoPlay
                          playsInline
                          muted
                        />
                        <div className="absolute inset-8 border-2 border-teal-400 rounded-full pointer-events-none opacity-80" />
                      </div>
                      <div className="flex justify-center pt-2">
                        <button
                          type="button"
                          onClick={() => capturePhoto('photo')}
                          disabled={
                            cameraStarting ||
                            (liveExecutiveMode && !cameraStreamReady)
                          }
                          className="px-6 py-3 rounded-2xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-sm shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <Camera size={18} />
                          <span>Take Portrait Photo</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-4 w-full">
                  <div
                    className="w-48 h-48 rounded-2xl bg-white border-2 border-dashed border-slate-300 mx-auto overflow-hidden flex items-center justify-center p-2"
                    role={
                      liveExecutiveMode &&
                      evidence?.ownerLivePhoto &&
                      !resolveEvidenceDisplayUrl(
                        draft.ownerLivePhoto,
                        'ownerLivePhoto'
                      )
                        ? 'button'
                        : undefined
                    }
                    tabIndex={
                      liveExecutiveMode &&
                      evidence?.ownerLivePhoto &&
                      !resolveEvidenceDisplayUrl(
                        draft.ownerLivePhoto,
                        'ownerLivePhoto'
                      )
                        ? 0
                        : undefined
                    }
                    onClick={() => {
                      if (
                        liveExecutiveMode &&
                        evidence?.ownerLivePhoto &&
                        !resolveEvidenceDisplayUrl(
                          draft.ownerLivePhoto,
                          'ownerLivePhoto'
                        )
                      ) {
                        void openEvidencePreview('ownerLivePhoto');
                      }
                    }}
                    onKeyDown={(e) => {
                      if (
                        (e.key === 'Enter' || e.key === ' ') &&
                        liveExecutiveMode &&
                        evidence?.ownerLivePhoto &&
                        !resolveEvidenceDisplayUrl(
                          draft.ownerLivePhoto,
                          'ownerLivePhoto'
                        )
                      ) {
                        e.preventDefault();
                        void openEvidencePreview('ownerLivePhoto');
                      }
                    }}
                  >
                    {resolveEvidenceDisplayUrl(
                      draft.ownerLivePhoto,
                      'ownerLivePhoto'
                    ) ? (
                      <img
                        src={
                          resolveEvidenceDisplayUrl(
                            draft.ownerLivePhoto,
                            'ownerLivePhoto'
                          )!
                        }
                        alt="Live Portrait"
                        className="w-full h-full object-cover rounded-xl"
                      />
                    ) : evidence?.ownerLivePhoto ? (
                      <div className="text-teal-700 text-xs font-medium px-2 space-y-1">
                        <div>Saved on server</div>
                        <div className="text-[10px] text-slate-500">
                          {evidencePreviewLoading.ownerLivePhoto
                            ? 'Loading preview…'
                            : 'Tap to open preview'}
                        </div>
                      </div>
                    ) : (
                      <div className="text-slate-400 text-xs italic">
                        Live photo not captured yet
                      </div>
                    )}
                  </div>
                  {evidencePreviewErrors.ownerLivePhoto && (
                    <div className="text-[10px] text-rose-600">
                      {evidencePreviewErrors.ownerLivePhoto}{' '}
                      <span
                        role="button"
                        tabIndex={0}
                        className="underline font-semibold cursor-pointer"
                        onClick={() => void openEvidencePreview('ownerLivePhoto')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            void openEvidencePreview('ownerLivePhoto');
                          }
                        }}
                      >
                        Retry
                      </span>
                    </div>
                  )}
                  {liveExecutiveMode &&
                    renderEvidenceWriteStatus('ownerLivePhoto')}
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => startCamera('photo')}
                      disabled={
                        pendingWrites.ownerLivePhoto?.status === 'saving'
                      }
                      className="px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs flex items-center justify-center gap-2 mx-auto cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <Camera size={16} />
                      <span>
                        {hasSavedOwnerLivePhoto
                          ? 'Retake Live Portrait'
                          : 'Start Live Camera & Capture'}
                      </span>
                    </button>
                  )}
                  {!isReadOnly &&
                    liveExecutiveMode &&
                    pendingWrites.ownerLivePhoto &&
                    pendingWrites.ownerLivePhoto.status !== 'refresh_error' && (
                      <div className="flex gap-2 justify-center">
                        <button
                          type="button"
                          onClick={() => void saveEvidenceImage('ownerLivePhoto')}
                          disabled={
                            pendingWrites.ownerLivePhoto.status === 'saving'
                          }
                          className="px-4 py-2 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-[11px] disabled:opacity-50"
                        >
                          {pendingWrites.ownerLivePhoto.status === 'saving'
                            ? 'Saving…'
                            : pendingWrites.ownerLivePhoto.status === 'error'
                              ? 'Retry save'
                              : 'Save to Firebase'}
                        </button>
                        <button
                          type="button"
                          onClick={() => discardUnsavedCapture('ownerLivePhoto')}
                          disabled={
                            pendingWrites.ownerLivePhoto.status === 'saving'
                          }
                          className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-[11px] disabled:opacity-50"
                        >
                          Discard
                        </button>
                      </div>
                    )}
                  {isReadOnly &&
                    evidence?.ownerLivePhoto &&
                    !resolveEvidenceDisplayUrl(
                      draft.ownerLivePhoto,
                      'ownerLivePhoto'
                    ) && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => void openEvidencePreview('ownerLivePhoto')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            void openEvidencePreview('ownerLivePhoto');
                          }
                        }}
                        className="px-6 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-xs flex items-center justify-center gap-2 mx-auto cursor-pointer"
                      >
                        <Eye size={16} />
                        <span>
                          {evidencePreviewLoading.ownerLivePhoto
                            ? 'Loading…'
                            : 'View saved preview'}
                        </span>
                      </div>
                    )}
                </div>
              )}
            </div>
          )}

          {/* STEP 6: Account and Operational Setup */}
          {currentStep === 6 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#0D93AA] text-white text-xs flex items-center justify-center">
                    6
                  </span>
                  <span>Operational Structure & Account Setup</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <span className="text-slate-500 font-medium">Assigned Business ID:</span>
                  <div className="text-base font-mono font-bold text-[#0D93AA]">
                    {displayBusinessId}
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <span className="text-slate-500 font-medium">Assigned Business Owner ID:</span>
                  <div className="text-base font-mono font-bold text-[#0D93AA]">
                    {assignment?.businessOwnerId ||
                      application?.businessOwnerId ||
                      'TB-BOO-Pending'}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Proposed Stores Count</label>
                  <input
                    type="number"
                    value={draft.proposedStoresCount}
                    onChange={(e) => setDraft({ ...draft, proposedStoresCount: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-bold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">Proposed Booths Count</label>
                  <input
                    type="number"
                    value={draft.proposedBoothsCount}
                    onChange={(e) => setDraft({ ...draft, proposedBoothsCount: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-bold focus:bg-white focus:ring-2 focus:ring-[#0D93AA]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 7: Business Owner Terms & Conditions (Strictly NO Signature Pad here) */}
          {currentStep === 7 && (
            <div className="space-y-6 animate-in fade-in duration-150">
              {/* Step Header */}
              <div className="border-b border-slate-100 pb-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#0D93AA] text-white text-xs flex items-center justify-center">
                      7
                    </span>
                    <span>{ACTIVE_TERMS_CONFIG.title}</span>
                  </h2>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-bold">
                      Version {ACTIVE_TERMS_CONFIG.version}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium">
                      Effective Date: {ACTIVE_TERMS_CONFIG.effectiveDate}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Please review the complete Terms & Conditions with Business Owner <strong>{draft.ownerFullLegalName}</strong>. Manual acceptance is required before proceeding to the signature pad.
                </p>
              </div>

              {/* Complete, Unabridged Terms & Conditions Document Viewer */}
              <div className="border border-slate-200 rounded-2xl bg-slate-50/60 p-5 sm:p-7 max-h-[460px] overflow-y-auto space-y-6 text-slate-800 text-xs sm:text-[13px] leading-relaxed select-text shadow-inner">
                {/* Header Info */}
                <div className="border-b border-slate-200 pb-4">
                  <p className="text-sm sm:text-base font-black text-slate-900 uppercase tracking-wide">
                    {ACTIVE_TERMS_CONFIG.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-600 font-medium mt-1.5">
                    <div>
                      <strong>Effective Date:</strong> {ACTIVE_TERMS_CONFIG.effectiveDate}
                    </div>
                    <div>
                      <strong>Version:</strong> {ACTIVE_TERMS_CONFIG.version}
                    </div>
                  </div>
                  <p className="mt-3 text-slate-700 font-medium italic">
                    {ACTIVE_TERMS_CONFIG.intro}
                  </p>
                </div>

                {/* 13 Numbered Sections */}
                {ACTIVE_TERMS_CONFIG.sections.map((section) => (
                  <div key={section.id} className="space-y-2.5">
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 tracking-wide">
                      {section.title}
                    </h2>

                    {section.paragraphs?.map((p, idx) => (
                      <p key={idx} className="text-slate-700">
                        {p}
                      </p>
                    ))}

                    {section.bulletPoints && section.bulletPoints.length > 0 && (
                      <ul className="list-disc list-outside pl-5 space-y-1.5 text-slate-700">
                        {section.bulletPoints.map((bp, idx) => {
                          // Bold prefix if starts with term like "Setup Fee:", "Monthly Subscription:", etc.
                          const colonIdx = bp.indexOf(':');
                          if (colonIdx !== -1 && colonIdx < 30 && !bp.startsWith('Take good care')) {
                            const prefix = bp.slice(0, colonIdx + 1);
                            const rest = bp.slice(colonIdx + 1);
                            return (
                              <li key={idx}>
                                <strong className="text-slate-900">{prefix}</strong>
                                {rest}
                              </li>
                            );
                          }
                          return <li key={idx}>{bp}</li>;
                        })}
                      </ul>
                    )}

                    {section.subparagraphs?.map((sp, idx) => (
                      <p key={idx} className="text-slate-700">
                        {sp}
                      </p>
                    ))}
                  </div>
                ))}

                {/* Footer of Document */}
                <div className="border-t border-slate-200 pt-4 mt-6 text-slate-500 text-[11px] flex items-center justify-between">
                  <span className="font-semibold text-slate-700">{ACTIVE_TERMS_CONFIG.footerTitle}</span>
                  <span>Version: {ACTIVE_TERMS_CONFIG.footerVersion}</span>
                </div>
              </div>

              {/* Acceptance Section */}
              <div className="space-y-3 pt-2">
                <div className="bg-teal-50/80 border-2 border-teal-300/80 rounded-2xl p-4 sm:p-5">
                  <label className="flex items-start gap-3.5 cursor-pointer select-none">
                    <input
                      id="checkbox-accept-terms-v1"
                      type="checkbox"
                      checked={draft.acceptedOnboardingTerms}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const ts = new Date().toISOString();
                        const termsRecord = checked
                          ? createTermsAcceptanceRecord({
                              ownerFullName:
                                draft.ownerFullLegalName ||
                                assignment?.websiteData.ownerFullName ||
                                application?.websiteData.ownerFullName ||
                                '',
                              ownerId:
                                assignment?.businessOwnerId ||
                                application?.businessOwnerId ||
                                'TB-BOO-Pending',
                              businessName:
                                draft.legalBusinessName ||
                                assignment?.websiteData.businessName ||
                                application?.websiteData.businessName ||
                                '',
                              businessId:
                                assignment?.businessId ||
                                application?.businessId ||
                                'TB-BIZ-Pending',
                              onboardingReference:
                                assignment?.applicationId || application?.id || id || '',
                              executiveId,
                              executiveName,
                              timestamp: ts,
                            })
                          : undefined;

                        setDraft((prev) => ({
                          ...prev,
                          acceptedOnboardingTerms: checked,
                          termsVersionAccepted: checked ? ACTIVE_TERMS_CONFIG.version : undefined,
                          termsAcceptedTimestamp: checked ? ts : undefined,
                          termsAcceptanceRecord: termsRecord,
                        }));
                      }}
                      className="mt-0.5 w-5 h-5 rounded border-slate-300 text-[#0D93AA] focus:ring-[#0D93AA] cursor-pointer shrink-0"
                    />
                    <div className="space-y-1">
                      <span className="text-xs sm:text-[13px] text-slate-900 font-semibold leading-snug block">
                        {ACTIVE_TERMS_CONFIG.acceptanceStatement}
                      </span>
                      <p className="text-[11px] text-slate-500">
                        By checking this box, the acceptance record is stamped with Africa/Lusaka timestamp, Business Owner ID, and executive reference.
                      </p>
                    </div>
                  </label>
                </div>

                {draft.acceptedOnboardingTerms && draft.termsAcceptanceRecord && (
                  <div className="p-3 bg-white border border-teal-200 rounded-xl flex items-center justify-between text-[11px] text-teal-900">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={15} className="text-teal-600 shrink-0" />
                      <span>
                        Accepted Version <strong>{draft.termsAcceptanceRecord.version}</strong> on{' '}
                        <strong>{draft.termsAcceptanceRecord.acceptedAtFormattedLusaka}</strong>
                      </span>
                    </div>
                    <span className="font-mono text-[10.5px] text-teal-700">
                      Ref: {application?.id || id}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 8: Separate Full-Width Business Owner E-Signature Step */}
          {currentStep === 8 && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#0D93AA] text-white text-xs flex items-center justify-center">
                    8
                  </span>
                  <span>Business Owner E-Signature Capture</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Capture the handwritten stylus or touch signature of Business Owner <strong>{draft.ownerFullLegalName}</strong> on the tablet.
                </p>
              </div>

              {/* Verified Terms Acceptance Summary Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-2">
                    <FileCheck2 size={16} className="text-teal-600 shrink-0" />
                    <span className="font-bold text-slate-900">Verified Application & Terms Summary</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 font-bold text-[10.5px]">
                    Terms Version 1.0 Accepted
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-slate-700">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Business Name:</span>
                    <strong className="text-slate-900">{draft.legalBusinessName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Business ID:</span>
                    <strong className="font-mono text-[#0D93AA]">{displayBusinessId}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Business Owner:</span>
                    <strong className="text-slate-900">{draft.ownerFullLegalName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Business Owner ID:</span>
                    <strong className="font-mono text-[#0D93AA]">
                      {assignment?.businessOwnerId ||
                        application?.businessOwnerId ||
                        'TB-BOO-Pending'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">NRC Number:</span>
                    <strong className="font-mono">{draft.ownerNrcNumber}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Executive ID:</span>
                    <strong className="font-mono text-slate-700">{executiveId}</strong>
                  </div>
                </div>

                {draft.termsAcceptanceRecord && (
                  <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200 flex items-center justify-between">
                    <span>
                      Terms Acceptance Timestamp: <strong>{draft.termsAcceptanceRecord.acceptedAtFormattedLusaka}</strong>
                    </span>
                    <span className="font-mono">Timezone: Africa/Lusaka</span>
                  </div>
                )}
              </div>

              {/* Accuracy Confirmation Checkbox */}
              <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.confirmedAccuracy}
                  onChange={(e) =>
                    setDraft({ ...draft, confirmedAccuracy: e.target.checked })
                  }
                  disabled={isReadOnly || hasPersistedTerms}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0D93AA] focus:ring-[#0D93AA] cursor-pointer disabled:opacity-60"
                />
                <span className="text-xs text-slate-800 font-medium">
                  I confirm that all business details, NRC credentials, and
                  operating locations provided above are accurate and true.
                </span>
              </label>

              {liveExecutiveMode && !isReadOnly && (
                <div className="space-y-2">
                  {renderEvidenceWriteStatus('terms')}
                  {!hasPersistedTerms && (
                    <button
                      type="button"
                      onClick={() => void saveTermsAcceptance()}
                      disabled={
                        !draft.confirmedAccuracy ||
                        !draft.acceptedOnboardingTerms ||
                        pendingWrites.terms?.status === 'saving'
                      }
                      className="w-full py-2.5 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {pendingWrites.terms?.status === 'saving'
                        ? 'Saving terms…'
                        : pendingWrites.terms?.status === 'error'
                          ? 'Retry save terms acceptance'
                          : 'Save terms acceptance to Firebase'}
                    </button>
                  )}
                  <p className="text-[10px] text-slate-500">
                    Both confirmations are required. Terms must be saved before
                    the signature can be uploaded (version{' '}
                    {BUSINESS_ONBOARDING_TERMS_VERSION}).
                  </p>
                </div>
              )}

              {/* Full-Width Interactive Tablet Signature Pad */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 flex items-center gap-1.5 text-xs sm:text-sm">
                    <PenTool size={15} className="text-[#0D93AA]" />
                    <span>
                      Business Owner Handwritten Signature (Touch / Stylus){' '}
                      <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  {!isReadOnly && (
                    <div className="flex items-center gap-2">
                      {evidence?.signature && !forceSignaturePad && (
                        <button
                          type="button"
                          onClick={() => {
                            setForceSignaturePad(true);
                            setDraft((prev) => ({
                              ...prev,
                              eSignatureData: undefined,
                              eSignatureTimestamp: undefined,
                            }));
                            setHasSignature(false);
                          }}
                          className="px-3 py-1 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-100 font-medium cursor-pointer transition-colors"
                        >
                          Replace signature
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleClearSignature}
                        className="px-3 py-1 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-100 font-medium cursor-pointer transition-colors"
                      >
                        {pendingWrites.signature
                          ? 'Discard unsaved'
                          : 'Clear Signature'}
                      </button>
                    </div>
                  )}
                </div>

                {isReadOnly ||
                (Boolean(evidence?.signature) &&
                  !draft.eSignatureData &&
                  !forceSignaturePad &&
                  !pendingWrites.signature) ? (
                  <div className="border-2 border-slate-300 rounded-2xl bg-white overflow-hidden shadow-inner min-h-48 flex items-center justify-center p-3">
                    {resolveEvidenceDisplayUrl(
                      draft.eSignatureData,
                      'signature'
                    ) ? (
                      <img
                        src={
                          resolveEvidenceDisplayUrl(
                            draft.eSignatureData,
                            'signature'
                          )!
                        }
                        alt="Saved signature"
                        className="max-h-44 object-contain"
                      />
                    ) : evidence?.signature ? (
                      <div
                        role="button"
                        tabIndex={0}
                        className="text-center space-y-2 cursor-pointer"
                        onClick={() => void openEvidencePreview('signature')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            void openEvidencePreview('signature');
                          }
                        }}
                      >
                        <div className="text-teal-700 text-xs font-medium">
                          Signature saved on server
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {evidencePreviewLoading.signature
                            ? 'Loading preview…'
                            : 'Tap to open preview'}
                        </div>
                        {evidencePreviewErrors.signature && (
                          <div className="text-[10px] text-rose-600">
                            {evidencePreviewErrors.signature}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-slate-400 text-xs italic">
                        No signature on file
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="border-2 border-slate-300 rounded-2xl bg-white overflow-hidden shadow-inner touch-none">
                    <canvas
                      ref={canvasRef}
                      width={900}
                      height={220}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="w-full h-48 bg-white cursor-crosshair"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {isReadOnly
                      ? 'Read-only — authorized signature preview only.'
                      : 'Sign directly inside the signature box using your finger or stylus pen.'}
                  </span>
                  {hasSavedSignature && (
                    <span className="text-teal-600 font-semibold">
                      Signature captured ✓
                    </span>
                  )}
                </div>
                {liveExecutiveMode && renderEvidenceWriteStatus('signature')}
                {!isReadOnly &&
                  liveExecutiveMode &&
                  pendingWrites.signature &&
                  pendingWrites.signature.status !== 'refresh_error' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void saveEvidenceImage('signature')}
                        disabled={
                          pendingWrites.signature.status === 'saving' ||
                          !hasPersistedTerms
                        }
                        className="flex-1 py-2.5 rounded-xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-xs disabled:opacity-40"
                      >
                        {pendingWrites.signature.status === 'saving'
                          ? 'Saving signature…'
                          : pendingWrites.signature.status === 'error'
                            ? 'Retry save signature'
                            : 'Save signature to Firebase'}
                      </button>
                      <button
                        type="button"
                        onClick={() => discardUnsavedCapture('signature')}
                        disabled={
                          pendingWrites.signature.status === 'saving'
                        }
                        className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-xs disabled:opacity-50"
                      >
                        Discard
                      </button>
                    </div>
                  )}
                {!isReadOnly &&
                  liveExecutiveMode &&
                  pendingWrites.signature &&
                  !hasPersistedTerms && (
                    <p className="text-[10px] text-amber-700">
                      Save terms acceptance before uploading the signature.
                    </p>
                  )}
              </div>
            </div>
          )}
          </fieldset>

          {/* Bottom Tablet Navigation Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handlePrevStep}
                className="px-5 py-3 rounded-2xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft size={16} />
                <span>{currentStep === 8 ? 'Back to Terms' : 'Back'}</span>
              </button>
            ) : (
              <div />
            )}

            {currentStep < 7 && (
              <button
                type="button"
                onClick={handleNextStep}
                className="px-6 py-3 rounded-2xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-xs shadow-md transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span>
                  {isReadOnly
                    ? `Next step (${currentStep + 1})`
                    : `Continue to Step ${currentStep + 1}`}
                </span>
                <ArrowRight size={16} />
              </button>
            )}

            {currentStep === 7 && (
              <button
                id="btn-continue-to-signature"
                type="button"
                onClick={handleNextStep}
                disabled={!isReadOnly && !hasSavedTerms}
                className="px-6 py-3 rounded-2xl bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold text-xs shadow-md transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Continue to Signature</span>
                <ArrowRight size={16} />
              </button>
            )}

            {currentStep === 8 && !isReadOnly && (
              <button
                id="btn-lock-submit-activation"
                type="button"
                onClick={() => void handleSubmitForActivation()}
                disabled={
                  isSubmitting ||
                  hasBlockingPendingEvidence ||
                  (liveExecutiveMode
                    ? !hasPersistedTerms ||
                      !hasPersistedSignature ||
                      !hasPersistedNrcFront ||
                      !hasPersistedNrcBack ||
                      !hasPersistedOwnerLivePhoto
                    : !hasSavedTerms || !hasSavedSignature)
                }
                className="px-8 py-3.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-xl transition-all flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ShieldCheck size={18} />
                <span>
                  {isSubmitting
                    ? 'Submitting…'
                    : 'Lock & Submit for Activation'}
                </span>
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
