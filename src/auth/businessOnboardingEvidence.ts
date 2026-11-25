import type {
  AcceptBusinessOnboardingTermsResponse,
  BusinessOnboardingEvidenceError,
  BusinessOnboardingEvidenceErrorKind,
  BusinessOnboardingEvidenceImageType,
  BusinessOnboardingEvidenceReceipt,
  BusinessOnboardingImageUploadReceipt,
  BusinessOnboardingNrcSide,
  BusinessOnboardingTermsAcceptanceReceipt,
  GetBusinessOnboardingEvidenceImageResponse,
  GetBusinessOnboardingEvidenceResponse,
  SaveBusinessOnboardingSignatureResponse,
  UploadBusinessOnboardingNrcResponse,
  UploadBusinessOnboardingOwnerLivePhotoResponse,
  UploadBusinessOnboardingPacraDocumentResponse,
} from '../types/businessOnboardingEvidence';
import { BUSINESS_ONBOARDING_EVIDENCE_IMAGE_TYPES } from '../types/businessOnboardingEvidence';

/** Backend-aligned terms version for acceptBusinessOnboardingTerms receipts. */
export const BUSINESS_ONBOARDING_TERMS_VERSION = '1.0';

const ALLOWED_UPLOAD_DATA_URL =
  /^data:(image\/(?:jpeg|jpg|png|webp));base64,/i;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function businessOnboardingEvidenceErrorMessage(
  kind: BusinessOnboardingEvidenceErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a Firebase Executive before loading onboarding evidence.';
    case 'permission':
      return 'This account is not authorised to view evidence for this assignment.';
    case 'not_found':
      return 'Evidence was not found for this application.';
    case 'failed_precondition':
      return 'Evidence is unavailable for this application in its current state.';
    case 'invalid_argument':
      return 'Invalid evidence request.';
    case 'service_unavailable':
      return 'Evidence is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load evidence right now. Please try again.';
  }
}

export function mapBusinessOnboardingEvidenceError(
  err: unknown
): BusinessOnboardingEvidenceError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingEvidenceError).message === 'string'
  ) {
    return err as BusinessOnboardingEvidenceError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '');

  const kindMap: Record<string, BusinessOnboardingEvidenceErrorKind> = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
    unavailable: 'service_unavailable',
    internal: 'service_unavailable',
    'deadline-exceeded': 'service_unavailable',
    'resource-exhausted': 'service_unavailable',
  };

  const kind = kindMap[normalized] || 'unknown';
  return {
    kind,
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      businessOnboardingEvidenceErrorMessage(
        kind === 'unknown' ? 'unknown' : kind
      ),
  };
}

export function parseEvidenceReceipt(
  value: unknown
): BusinessOnboardingEvidenceReceipt | null {
  if (value === null || value === undefined) return null;
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Evidence response contained an invalid receipt.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  const contentType = asTrimmedString(root.contentType);
  const contentSha256 = asTrimmedString(root.contentSha256);
  const byteSize =
    typeof root.byteSize === 'number' && Number.isFinite(root.byteSize)
      ? root.byteSize
      : NaN;
  if (!contentType || !contentSha256 || !Number.isSafeInteger(byteSize) || byteSize <= 0) {
    throw {
      kind: 'service_unavailable',
      message: 'Evidence receipt was missing required fields.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  const savedAtRaw = root.savedAt;
  const savedAt =
    savedAtRaw === null || savedAtRaw === undefined
      ? null
      : asTrimmedString(savedAtRaw) || null;
  return { contentType, byteSize, contentSha256, savedAt };
}

export function parseTermsAcceptance(
  value: unknown
): BusinessOnboardingTermsAcceptanceReceipt | null {
  if (value === null || value === undefined) return null;
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Evidence response contained invalid terms acceptance.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  const termsVersionAccepted = asTrimmedString(root.termsVersionAccepted);
  const acceptedByExecutiveId = asTrimmedString(root.acceptedByExecutiveId);
  const acceptedAt = asTrimmedString(root.acceptedAt);
  if (!termsVersionAccepted || !acceptedByExecutiveId || !acceptedAt) {
    throw {
      kind: 'service_unavailable',
      message: 'Terms acceptance receipt was incomplete.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  return { termsVersionAccepted, acceptedByExecutiveId, acceptedAt };
}

export function parseGetBusinessOnboardingEvidenceResponse(
  data: unknown
): GetBusinessOnboardingEvidenceResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty evidence response from onboarding service.',
    } satisfies BusinessOnboardingEvidenceError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  if (!applicationId || !status) {
    throw {
      kind: 'service_unavailable',
      message: 'Evidence response was missing applicationId or status.',
    } satisfies BusinessOnboardingEvidenceError;
  }

  const readOnly =
    typeof root.readOnly === 'boolean'
      ? root.readOnly
      : String(root.readOnly).toLowerCase() === 'true';

  return {
    applicationId,
    status,
    readOnly,
    nrcFront: parseEvidenceReceipt(root.nrcFront),
    nrcBack: parseEvidenceReceipt(root.nrcBack),
    pacraCertificate: parseEvidenceReceipt(root.pacraCertificate),
    ownerLivePhoto: parseEvidenceReceipt(root.ownerLivePhoto),
    signature: parseEvidenceReceipt(root.signature),
    termsAcceptance: parseTermsAcceptance(root.termsAcceptance),
  };
}

export function isEvidenceImageType(
  value: string
): value is BusinessOnboardingEvidenceImageType {
  return (BUSINESS_ONBOARDING_EVIDENCE_IMAGE_TYPES as readonly string[]).includes(
    value
  );
}

export function parseGetBusinessOnboardingEvidenceImageResponse(
  data: unknown
): GetBusinessOnboardingEvidenceImageResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty evidence image response from onboarding service.',
    } satisfies BusinessOnboardingEvidenceError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const evidenceTypeRaw = asTrimmedString(root.evidenceType);
  const contentType = asTrimmedString(root.contentType);
  const imageBase64 = asTrimmedString(root.imageBase64);
  const sourceContentSha256 = asTrimmedString(root.sourceContentSha256);

  if (
    !applicationId ||
    !isEvidenceImageType(evidenceTypeRaw) ||
    contentType !== 'image/jpeg' ||
    !imageBase64 ||
    !sourceContentSha256
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Evidence image response was missing required fields.',
    } satisfies BusinessOnboardingEvidenceError;
  }

  return {
    applicationId,
    evidenceType: evidenceTypeRaw,
    contentType: 'image/jpeg',
    imageBase64,
    sourceContentSha256,
  };
}

/** Map tablet camera targets to allowlisted evidence image types. */
export function cameraTargetToEvidenceType(
  target: string
): BusinessOnboardingEvidenceImageType | null {
  switch (target) {
    case 'nrc_front':
      return 'nrcFront';
    case 'nrc_back':
      return 'nrcBack';
    case 'pacra':
      return 'pacraCertificate';
    case 'photo':
      return 'ownerLivePhoto';
    case 'signature':
      return 'signature';
    default:
      return null;
  }
}

/** Receipt bag shared by Executive and Super Admin evidence responses. */
type EvidenceReceiptBag = {
  nrcFront: BusinessOnboardingEvidenceReceipt | null;
  nrcBack: BusinessOnboardingEvidenceReceipt | null;
  pacraCertificate: BusinessOnboardingEvidenceReceipt | null;
  ownerLivePhoto: BusinessOnboardingEvidenceReceipt | null;
  signature: BusinessOnboardingEvidenceReceipt | null;
};

export function receiptForEvidenceType(
  evidence: EvidenceReceiptBag | null,
  evidenceType: BusinessOnboardingEvidenceImageType
): BusinessOnboardingEvidenceReceipt | null {
  if (!evidence) return null;
  switch (evidenceType) {
    case 'nrcFront':
      return evidence.nrcFront;
    case 'nrcBack':
      return evidence.nrcBack;
    case 'pacraCertificate':
      return evidence.pacraCertificate;
    case 'ownerLivePhoto':
      return evidence.ownerLivePhoto;
    case 'signature':
      return evidence.signature;
    default:
      return null;
  }
}

/**
 * Strips a data-URL prefix when present. Callable accepts data URLs or raw base64.
 * Rejects SVG / non-image captures that the backend cannot store.
 */
export function toUploadImageBase64(dataUrlOrBase64: string): string {
  const trimmed = dataUrlOrBase64.trim();
  if (!trimmed) {
    throw {
      kind: 'invalid_argument',
      message: 'Capture image data is required before saving.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  if (trimmed.startsWith('data:')) {
    if (!ALLOWED_UPLOAD_DATA_URL.test(trimmed)) {
      throw {
        kind: 'invalid_argument',
        message:
          'Saved evidence must be a JPEG, PNG, or WebP capture from the tablet camera or signature pad.',
      } satisfies BusinessOnboardingEvidenceError;
    }
  }
  return trimmed;
}

function parseImageUploadReceipt(
  data: unknown,
  label: string
): BusinessOnboardingImageUploadReceipt {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: `Empty ${label} upload response from onboarding service.`,
    } satisfies BusinessOnboardingEvidenceError;
  }
  const applicationId = asTrimmedString(root.applicationId);
  const contentType = asTrimmedString(root.contentType);
  const contentSha256 = asTrimmedString(root.contentSha256);
  const storagePath = asTrimmedString(root.storagePath);
  const byteSize =
    typeof root.byteSize === 'number' && Number.isFinite(root.byteSize)
      ? root.byteSize
      : NaN;
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (
    !applicationId ||
    !contentType ||
    !contentSha256 ||
    !storagePath ||
    !Number.isSafeInteger(byteSize) ||
    byteSize <= 0
  ) {
    throw {
      kind: 'service_unavailable',
      message: `${label} upload response was missing required fields.`,
    } satisfies BusinessOnboardingEvidenceError;
  }

  return {
    applicationId,
    contentType,
    byteSize,
    contentSha256,
    storagePath,
    created,
  };
}

export function parseUploadBusinessOnboardingNrcResponse(
  data: unknown
): UploadBusinessOnboardingNrcResponse {
  const base = parseImageUploadReceipt(data, 'NRC');
  const root = asRecord(data)!;
  const side = asTrimmedString(root.side);
  if (side !== 'front' && side !== 'back') {
    throw {
      kind: 'service_unavailable',
      message: 'NRC upload response was missing a valid side.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  return { ...base, side: side as BusinessOnboardingNrcSide };
}

export function parseUploadBusinessOnboardingPacraDocumentResponse(
  data: unknown
): UploadBusinessOnboardingPacraDocumentResponse {
  return parseImageUploadReceipt(data, 'PACRA');
}

export function parseUploadBusinessOnboardingOwnerLivePhotoResponse(
  data: unknown
): UploadBusinessOnboardingOwnerLivePhotoResponse {
  return parseImageUploadReceipt(data, 'owner live photo');
}

export function parseAcceptBusinessOnboardingTermsResponse(
  data: unknown
): AcceptBusinessOnboardingTermsResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty terms acceptance response from onboarding service.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  const applicationId = asTrimmedString(root.applicationId);
  const termsVersionAccepted = asTrimmedString(root.termsVersionAccepted);
  const acceptedByExecutiveId = asTrimmedString(root.acceptedByExecutiveId);
  const acceptedAt = asTrimmedString(root.acceptedAt);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (
    !applicationId ||
    root.confirmedAccuracy !== true ||
    root.acceptedOnboardingTerms !== true ||
    !termsVersionAccepted ||
    !acceptedByExecutiveId ||
    !acceptedAt
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Terms acceptance response was missing required fields.',
    } satisfies BusinessOnboardingEvidenceError;
  }

  return {
    applicationId,
    confirmedAccuracy: true,
    acceptedOnboardingTerms: true,
    termsVersionAccepted,
    acceptedByExecutiveId,
    acceptedAt,
    created,
  };
}

export function parseSaveBusinessOnboardingSignatureResponse(
  data: unknown
): SaveBusinessOnboardingSignatureResponse {
  const base = parseImageUploadReceipt(data, 'signature');
  const root = asRecord(data)!;
  const recordedByExecutiveId = asTrimmedString(root.recordedByExecutiveId);
  const recordedAt = asTrimmedString(root.recordedAt);
  if (!recordedByExecutiveId || !recordedAt) {
    throw {
      kind: 'service_unavailable',
      message: 'Signature save response was missing recorded metadata.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  return { ...base, recordedByExecutiveId, recordedAt };
}

/** Map an image-upload receipt into the tablet evidence receipt shape. */
export function evidenceReceiptFromUpload(input: {
  contentType: string;
  byteSize: number;
  contentSha256: string;
  savedAt: string | null;
}): BusinessOnboardingEvidenceReceipt {
  return {
    contentType: input.contentType,
    byteSize: input.byteSize,
    contentSha256: input.contentSha256,
    savedAt: input.savedAt,
  };
}

export function nrcSideForEvidenceType(
  evidenceType: BusinessOnboardingEvidenceImageType
): BusinessOnboardingNrcSide | null {
  if (evidenceType === 'nrcFront') return 'front';
  if (evidenceType === 'nrcBack') return 'back';
  return null;
}
