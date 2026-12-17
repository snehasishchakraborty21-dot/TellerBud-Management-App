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

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash declarations require a live Business Admin session.',
    } satisfies EndOfDayDeclarationError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to review cash declarations.',
      code: 'unauthenticated',
    } satisfies EndOfDayDeclarationError;
  }
}

/** Business Admin list. us-central1 via getFirebaseFunctions. */
export async function listBusinessAdminEndOfDayDeclarationsPage(
  input: ListEndOfDayDeclarationsInput
): Promise<ListEndOfDayDeclarationsResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload = buildListEndOfDayDeclarationsPayload(input);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminEndOfDayDeclarations'
    );
    const result = await callable(payload);
    return parseListEndOfDayDeclarationsResponse(result.data);
  } catch (err) {
    throw mapEndOfDayDeclarationError(err);
  }
}

/** Business Admin detail by shiftId only. */
export async function getBusinessAdminEndOfDayDeclaration(
  shiftId: string
): Promise<GetEndOfDayDeclarationResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload = buildGetEndOfDayDeclarationPayload(shiftId);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminEndOfDayDeclaration'
    );
    const result = await callable(payload);
    return parseGetEndOfDayDeclarationResponse(result.data);
  } catch (err) {
    throw mapEndOfDayDeclarationError(err);
  }
}

/** Business Admin acknowledge or flag. Sends the frozen request unchanged. */
export async function reviewBusinessAdminEndOfDayDeclaration(
  request: EndOfDayReviewRequest
): Promise<ReviewEndOfDayDeclarationResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload = buildReviewEndOfDayDeclarationPayload(request);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'reviewBusinessAdminEndOfDayDeclaration'
    );
    const result = await callable(payload);
    return parseReviewEndOfDayDeclarationResponse(result.data);
  } catch (err) {
    throw mapEndOfDayDeclarationError(err);
  }
}
