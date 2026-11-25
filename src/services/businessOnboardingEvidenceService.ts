import { httpsCallable } from 'firebase/functions';
import { isExecutiveRoleClaim } from '../auth/businessOnboardingExecutive';
import {
  mapBusinessOnboardingEvidenceError,
  parseAcceptBusinessOnboardingTermsResponse,
  parseGetBusinessOnboardingEvidenceImageResponse,
  parseGetBusinessOnboardingEvidenceResponse,
  parseSaveBusinessOnboardingSignatureResponse,
  parseUploadBusinessOnboardingNrcResponse,
  parseUploadBusinessOnboardingOwnerLivePhotoResponse,
  parseUploadBusinessOnboardingPacraDocumentResponse,
  toUploadImageBase64,
} from '../auth/businessOnboardingEvidence';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AcceptBusinessOnboardingTermsResponse,
  BusinessOnboardingEvidenceError,
  BusinessOnboardingEvidenceImageType,
  BusinessOnboardingNrcSide,
  GetBusinessOnboardingEvidenceImageResponse,
  GetBusinessOnboardingEvidenceResponse,
  SaveBusinessOnboardingSignatureResponse,
  UploadBusinessOnboardingNrcResponse,
  UploadBusinessOnboardingOwnerLivePhotoResponse,
  UploadBusinessOnboardingPacraDocumentResponse,
} from '../types/businessOnboardingEvidence';

async function assertSignedInExecutiveSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Evidence APIs require a live Executive session.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a Firebase Executive before loading onboarding evidence.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingEvidenceError;
  }
  const token = await user.getIdTokenResult(true);
  if (!isExecutiveRoleClaim(token.claims as Record<string, unknown>)) {
    throw {
      kind: 'permission',
      message:
        'Executive sign-in is required (tellerbudRole: executive) for evidence APIs.',
      code: 'permission-denied',
    } satisfies BusinessOnboardingEvidenceError;
  }
}

/**
 * Executive: `getBusinessOnboardingEvidence` — { applicationId }.
 * Null receipts mean the item is missing (not a load failure).
 */
export async function getBusinessOnboardingEvidence(
  applicationId: string
): Promise<GetBusinessOnboardingEvidenceResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    };
  }
  try {
    await assertSignedInExecutiveSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOnboardingEvidence'
    );
    const result = await callable({ applicationId: id });
    return parseGetBusinessOnboardingEvidenceResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingEvidenceError(err);
  }
}

/**
 * Executive: `getBusinessOnboardingEvidenceImage` — { applicationId, evidenceType }.
 * Returns a JPEG thumbnail (base64) for in-memory preview only.
 */
export async function getBusinessOnboardingEvidenceImage(input: {
  applicationId: string;
  evidenceType: BusinessOnboardingEvidenceImageType;
}): Promise<GetBusinessOnboardingEvidenceImageResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    };
  }
  try {
    await assertSignedInExecutiveSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOnboardingEvidenceImage'
    );
    const result = await callable({
      applicationId,
      evidenceType: input.evidenceType,
    });
    return parseGetBusinessOnboardingEvidenceImageResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingEvidenceError(err);
  }
}

/**
 * Executive: `uploadBusinessOnboardingNrc` — { applicationId, side, imageBase64 }.
 */
export async function uploadBusinessOnboardingNrc(input: {
  applicationId: string;
  side: BusinessOnboardingNrcSide;
  imageDataUrlOrBase64: string;
}): Promise<UploadBusinessOnboardingNrcResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  try {
    await assertSignedInExecutiveSession();
    const imageBase64 = toUploadImageBase64(input.imageDataUrlOrBase64);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'uploadBusinessOnboardingNrc'
    );
    const result = await callable({
      applicationId,
      side: input.side,
      imageBase64,
    });
    return parseUploadBusinessOnboardingNrcResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingEvidenceError(err);
  }
}

/**
 * Executive: `uploadBusinessOnboardingPacraDocument` — { applicationId, imageBase64 }.
 */
export async function uploadBusinessOnboardingPacraDocument(input: {
  applicationId: string;
  imageDataUrlOrBase64: string;
}): Promise<UploadBusinessOnboardingPacraDocumentResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  try {
    await assertSignedInExecutiveSession();
    const imageBase64 = toUploadImageBase64(input.imageDataUrlOrBase64);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'uploadBusinessOnboardingPacraDocument'
    );
    const result = await callable({ applicationId, imageBase64 });
    return parseUploadBusinessOnboardingPacraDocumentResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingEvidenceError(err);
  }
}

/**
 * Executive: `uploadBusinessOnboardingOwnerLivePhoto` — { applicationId, imageBase64 }.
 */
export async function uploadBusinessOnboardingOwnerLivePhoto(input: {
  applicationId: string;
  imageDataUrlOrBase64: string;
}): Promise<UploadBusinessOnboardingOwnerLivePhotoResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  try {
    await assertSignedInExecutiveSession();
    const imageBase64 = toUploadImageBase64(input.imageDataUrlOrBase64);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'uploadBusinessOnboardingOwnerLivePhoto'
    );
    const result = await callable({ applicationId, imageBase64 });
    return parseUploadBusinessOnboardingOwnerLivePhotoResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingEvidenceError(err);
  }
}

/**
 * Executive: `acceptBusinessOnboardingTerms` —
 * { applicationId, confirmedAccuracy: true, acceptedOnboardingTerms: true }.
 */
export async function acceptBusinessOnboardingTerms(
  applicationId: string
): Promise<AcceptBusinessOnboardingTermsResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  try {
    await assertSignedInExecutiveSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'acceptBusinessOnboardingTerms'
    );
    const result = await callable({
      applicationId: id,
      confirmedAccuracy: true,
      acceptedOnboardingTerms: true,
    });
    return parseAcceptBusinessOnboardingTermsResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingEvidenceError(err);
  }
}

/**
 * Executive: `saveBusinessOnboardingSignature` — { applicationId, imageBase64 }.
 * Requires a prior terms acceptance receipt on the server.
 */
export async function saveBusinessOnboardingSignature(input: {
  applicationId: string;
  imageDataUrlOrBase64: string;
}): Promise<SaveBusinessOnboardingSignatureResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingEvidenceError;
  }
  try {
    await assertSignedInExecutiveSession();
    const imageBase64 = toUploadImageBase64(input.imageDataUrlOrBase64);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'saveBusinessOnboardingSignature'
    );
    const result = await callable({ applicationId, imageBase64 });
    return parseSaveBusinessOnboardingSignatureResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingEvidenceError(err);
  }
}
