import { httpsCallable } from 'firebase/functions';
import {
  buildBusinessWalletStatementPayload,
  isCanonicalBusinessWalletStatementBusinessId,
  mapBusinessWalletStatementError,
  parseBusinessWalletStatementResponse,
} from '../auth/businessWalletStatement';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessWalletStatementError,
  BusinessWalletStatementRequest,
  BusinessWalletStatementRole,
  BusinessWalletStatementSuccess,
} from '../types/businessWalletStatement';

async function assertSignedInStatementSession(
  role: BusinessWalletStatementRole
): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'network',
      message: 'Firebase is not configured. Statements require a live session.',
    } satisfies BusinessWalletStatementError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'authentication_failure',
      message:
        role === 'super_admin'
          ? 'Sign in as Super Admin to download a statement.'
          : role === 'business_owner'
            ? 'Sign in as an active Business Owner to download a statement.'
            : 'Sign in as an active Business Admin to download a statement.',
      code: 'unauthenticated',
    } satisfies BusinessWalletStatementError;
  }
}

async function callStatement(
  callableName:
    | 'getAdminBusinessWalletStatement'
    | 'getBusinessOwnerWalletStatement'
    | 'getBusinessAdminWalletStatement',
  role: BusinessWalletStatementRole,
  payload: Record<string, unknown>,
  expectedBusinessId: string,
  request: BusinessWalletStatementRequest
): Promise<BusinessWalletStatementSuccess> {
  try {
    await assertSignedInStatementSession(role);
    const callable = httpsCallable(getFirebaseFunctions(), callableName);
    const result = await callable(payload);
    return parseBusinessWalletStatementResponse(result.data, {
      expectedBusinessId,
      expectedFromDate: request.fromDate,
      expectedToDate: request.toDate,
      expectedFormat: request.format,
      role,
    });
  } catch (err) {
    throw mapBusinessWalletStatementError(err);
  }
}

export async function getAdminBusinessWalletStatement(
  businessId: string,
  request: BusinessWalletStatementRequest
): Promise<BusinessWalletStatementSuccess> {
  if (!isCanonicalBusinessWalletStatementBusinessId(businessId)) {
    throw {
      kind: 'invalid_request',
      message: 'businessId must be a canonical TB-BIZ-###### id.',
    } satisfies BusinessWalletStatementError;
  }
  const trimmed = businessId.trim();
  return callStatement(
    'getAdminBusinessWalletStatement',
    'super_admin',
    buildBusinessWalletStatementPayload(request, trimmed),
    trimmed,
    request
  );
}

export async function getBusinessOwnerWalletStatement(
  sessionBusinessId: string,
  request: BusinessWalletStatementRequest
): Promise<BusinessWalletStatementSuccess> {
  if (!isCanonicalBusinessWalletStatementBusinessId(sessionBusinessId)) {
    throw {
      kind: 'permission_denied',
      message: 'This account is not authorised to download this statement.',
    } satisfies BusinessWalletStatementError;
  }
  return callStatement(
    'getBusinessOwnerWalletStatement',
    'business_owner',
    buildBusinessWalletStatementPayload(request),
    sessionBusinessId.trim(),
    request
  );
}

export async function getBusinessAdminWalletStatement(
  sessionBusinessId: string,
  request: BusinessWalletStatementRequest
): Promise<BusinessWalletStatementSuccess> {
  if (!isCanonicalBusinessWalletStatementBusinessId(sessionBusinessId)) {
    throw {
      kind: 'permission_denied',
      message: 'This account is not authorised to download this statement.',
    } satisfies BusinessWalletStatementError;
  }
  return callStatement(
    'getBusinessAdminWalletStatement',
    'business_admin',
    buildBusinessWalletStatementPayload(request),
    sessionBusinessId.trim(),
    request
  );
}

export async function getBusinessWalletStatementForRole(
  role: BusinessWalletStatementRole,
  businessId: string,
  request: BusinessWalletStatementRequest
): Promise<BusinessWalletStatementSuccess> {
  if (role === 'super_admin') {
    return getAdminBusinessWalletStatement(businessId, request);
  }
  if (role === 'business_owner') {
    return getBusinessOwnerWalletStatement(businessId, request);
  }
  return getBusinessAdminWalletStatement(businessId, request);
}
