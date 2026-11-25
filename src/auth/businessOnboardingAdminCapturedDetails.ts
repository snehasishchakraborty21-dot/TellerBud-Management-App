import { mapBusinessOnboardingEvidenceError } from './businessOnboardingEvidence';
import type { BusinessOnboardingEvidenceError } from '../types/businessOnboardingEvidence';
import type {
  BusinessOnboardingAdminCapturedDetails,
  GetBusinessOnboardingAdminCapturedDetailsResponse,
} from '../types/businessOnboardingAdminCapturedDetails';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function readNullableStep(value: unknown): number | null {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > 8
  ) {
    return null;
  }
  return value;
}

function readNullableNonNegativeInt(value: unknown): number | null {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return null;
  }
  return value;
}

export { mapBusinessOnboardingEvidenceError as mapBusinessOnboardingAdminCapturedDetailsError };

export function parseAdminCapturedDetails(
  value: unknown
): BusinessOnboardingAdminCapturedDetails | null {
  if (value === null || value === undefined) return null;
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Admin captured-details payload was malformed.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  return {
    currentStep: readNullableStep(root.currentStep),
    legalBusinessName: readNullableString(root.legalBusinessName),
    tradingName: readNullableString(root.tradingName),
    pacraRegistrationNumber: readNullableString(root.pacraRegistrationNumber),
    businessType: readNullableString(root.businessType),
    ownerFullLegalName: readNullableString(root.ownerFullLegalName),
    ownerNrcNumber: readNullableString(root.ownerNrcNumber),
    ownerEmail: readNullableString(root.ownerEmail),
    ownerPhone: readNullableString(root.ownerPhone),
    proposedStoresCount: readNullableNonNegativeInt(root.proposedStoresCount),
    proposedBoothsCount: readNullableNonNegativeInt(root.proposedBoothsCount),
  };
}

export function parseGetBusinessOnboardingAdminCapturedDetailsResponse(
  data: unknown
): GetBusinessOnboardingAdminCapturedDetailsResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty admin captured-details response from onboarding service.',
    } satisfies BusinessOnboardingEvidenceError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  if (!applicationId || !status) {
    throw {
      kind: 'service_unavailable',
      message:
        'Admin captured-details response was missing applicationId or status.',
    } satisfies BusinessOnboardingEvidenceError;
  }

  const reviewReady =
    typeof root.reviewReady === 'boolean'
      ? root.reviewReady
      : String(root.reviewReady).toLowerCase() === 'true';

  const draftRevision =
    typeof root.draftRevision === 'number' &&
    Number.isSafeInteger(root.draftRevision) &&
    root.draftRevision >= 0
      ? root.draftRevision
      : null;

  const draftSavedAt = readNullableString(root.draftSavedAt);

  return {
    applicationId,
    status,
    reviewReady,
    capturedDetails: parseAdminCapturedDetails(root.capturedDetails),
    draftRevision,
    draftSavedAt,
  };
}
