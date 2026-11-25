import { httpsCallable } from 'firebase/functions';
import {
  clampOnboardingPageSize,
  mapBusinessOnboardingAdminReadError,
  mapLiveOnboardingSummaryToUiApplication,
  parseGetBusinessOnboardingApplicationResponse,
  parseListBusinessOnboardingApplicationsResponse,
} from '../auth/businessOnboardingAdminRead';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type { BusinessOnboardingApplication } from '../types/businessOnboarding';
import type {
  BusinessOnboardingAdminReadError,
  GetBusinessOnboardingApplicationResponse,
  ListBusinessOnboardingApplicationsRequest,
  ListBusinessOnboardingApplicationsResponse,
} from '../types/businessOnboardingAdminRead';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Onboarding requires a live Super Admin session.',
    } satisfies BusinessOnboardingAdminReadError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to load onboarding applications.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingAdminReadError;
  }
}

/**
 * Super Admin list: `listBusinessOnboardingApplications`
 * Request: { pageSize?, pageToken?, status? }
 * Response: { applications, nextPageToken }
 */
export async function listBusinessOnboardingApplications(
  input: ListBusinessOnboardingApplicationsRequest = {}
): Promise<ListBusinessOnboardingApplicationsResponse> {
  const pageSize = clampOnboardingPageSize(input.pageSize);
  const payload: Record<string, unknown> = { pageSize };

  if (input.pageToken && input.pageToken.trim()) {
    payload.pageToken = input.pageToken.trim();
  }

  if (input.status !== undefined && input.status !== null) {
    const status = String(input.status).trim();
    if (status) {
      // Backend accepts ALL (→ unfiltered) or an exact status string.
      payload.status = status;
    }
  }

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOnboardingApplications'
    );
    const result = await callable(payload);
    return parseListBusinessOnboardingApplicationsResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingAdminReadError(err);
  }
}

/**
 * Super Admin detail: `getBusinessOnboardingApplication`
 * Request: { applicationId }
 * Response: { application }
 */
export async function getBusinessOnboardingApplication(
  applicationId: string
): Promise<GetBusinessOnboardingApplicationResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingAdminReadError;
  }

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOnboardingApplication'
    );
    const result = await callable({ applicationId: id });
    return parseGetBusinessOnboardingApplicationResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingAdminReadError(err);
  }
}

/** List page helper: live rows mapped into the approved UI model. */
export async function fetchOnboardingApplicationsPage(input: {
  pageSize?: number;
  pageToken?: string | null;
  status: 'ALL' | string;
}): Promise<{
  applications: BusinessOnboardingApplication[];
  nextPageToken: string | null;
}> {
  const response = await listBusinessOnboardingApplications({
    pageSize: input.pageSize,
    pageToken: input.pageToken || undefined,
    status: input.status,
  });
  return {
    applications: response.applications.map((row) =>
      mapLiveOnboardingSummaryToUiApplication(row)
    ),
    nextPageToken: response.nextPageToken,
  };
}

/** Detail page helper: live application mapped into the approved UI model. */
export async function fetchOnboardingApplicationDetail(
  applicationId: string
): Promise<BusinessOnboardingApplication> {
  const response = await getBusinessOnboardingApplication(applicationId);
  return mapLiveOnboardingSummaryToUiApplication(response.application, {
    statusHistory: response.application.statusHistory,
    auditLogs: response.application.auditLogs,
  });
}
