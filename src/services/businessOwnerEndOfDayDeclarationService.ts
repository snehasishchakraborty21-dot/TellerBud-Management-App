import { httpsCallable } from 'firebase/functions';
import {
  mapEndOfDayDeclarationError,
  parseGetEndOfDayDeclarationResponse,
  parseListEndOfDayDeclarationsResponse,
  parseReviewEndOfDayDeclarationResponse,
} from '../auth/endOfDayDeclaration';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  EndOfDayDeclarationError,
  EndOfDayReviewRequest,
  GetEndOfDayDeclarationResponse,
  ListEndOfDayDeclarationsInput,
  ListEndOfDayDeclarationsResponse,
  ReviewEndOfDayDeclarationResponse,
} from '../types/endOfDayDeclaration';
import {
  buildGetEndOfDayDeclarationPayload,
  buildListEndOfDayDeclarationsPayload,
  buildReviewEndOfDayDeclarationPayload,
} from './endOfDayDeclarationRequest';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash declarations require a live Business Owner session.',
    } satisfies EndOfDayDeclarationError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to review cash declarations.',
      code: 'unauthenticated',
    } satisfies EndOfDayDeclarationError;
  }
}

/** Business Owner list. us-central1 via getFirebaseFunctions. */
export async function listBusinessOwnerEndOfDayDeclarationsPage(
  input: ListEndOfDayDeclarationsInput
): Promise<ListEndOfDayDeclarationsResponse> {
  try {
    await assertSignedInOwnerSession();
    const payload = buildListEndOfDayDeclarationsPayload(input);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOwnerEndOfDayDeclarations'
    );
    const result = await callable(payload);
    return parseListEndOfDayDeclarationsResponse(result.data);
  } catch (err) {
    throw mapEndOfDayDeclarationError(err);
  }
}

/** Business Owner detail by shiftId only. */
export async function getBusinessOwnerEndOfDayDeclaration(
  shiftId: string
): Promise<GetEndOfDayDeclarationResponse> {
  try {
    await assertSignedInOwnerSession();
    const payload = buildGetEndOfDayDeclarationPayload(shiftId);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerEndOfDayDeclaration'
    );
    const result = await callable(payload);
    return parseGetEndOfDayDeclarationResponse(result.data);
  } catch (err) {
    throw mapEndOfDayDeclarationError(err);
  }
}

/** Business Owner acknowledge or flag. Sends the frozen request unchanged. */
export async function reviewBusinessOwnerEndOfDayDeclaration(
  request: EndOfDayReviewRequest
): Promise<ReviewEndOfDayDeclarationResponse> {
  try {
    await assertSignedInOwnerSession();
    const payload = buildReviewEndOfDayDeclarationPayload(request);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'reviewBusinessOwnerEndOfDayDeclaration'
    );
    const result = await callable(payload);
    return parseReviewEndOfDayDeclarationResponse(result.data);
  } catch (err) {
    throw mapEndOfDayDeclarationError(err);
  }
}
