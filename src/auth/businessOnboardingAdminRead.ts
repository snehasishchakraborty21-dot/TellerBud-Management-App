import type {
  BusinessOnboardingApplication,
  ExecutiveAssignment,
  OnboardingApplicationStatus,
  OnboardingAuditLog,
} from '../types/businessOnboarding';
import type {
  BusinessOnboardingAdminReadError,
  BusinessOnboardingApplicationDetail,
  BusinessOnboardingApplicationSummary,
  BusinessOnboardingAuditLogEntry,
  BusinessOnboardingPasscodeSetupDeliverySummary,
  BusinessOnboardingStatusHistoryEntry,
  BusinessOnboardingWebsiteSummary,
  GetBusinessOnboardingApplicationResponse,
  ListBusinessOnboardingApplicationsResponse,
} from '../types/businessOnboardingAdminRead';
import {
  DEFAULT_ONBOARDING_APPLICATIONS_PAGE_SIZE,
  MAX_ONBOARDING_APPLICATIONS_PAGE_SIZE,
} from '../types/businessOnboardingAdminRead';

const KNOWN_STATUSES = new Set<string>([
  'Pending Review',
  'Under Review',
  'More Information Required',
  'Rejected',
  'Approved – Onboarding Pending',
  'Onboarding in Progress',
  'Submitted for Activation',
  'Returned for Correction',
  'Active',
  'Withdrawn',
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function asStringRecord(value: unknown): Record<string, string> {
  const root = asRecord(value);
  if (!root) return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(root)) {
    if (typeof raw === 'string' && raw.trim()) {
      out[key] = raw.trim();
    }
  }
  return out;
}

function asNullableInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.trunc(value);
}

function parseWebsite(
  value: unknown
): BusinessOnboardingWebsiteSummary {
  const root = asRecord(value);
  if (!root) {
    return {
      ownerFullName: null,
      businessName: null,
      email: null,
      phone: null,
      operatingCities: [],
      cityLocations: {},
      numberOfAgents: null,
      selectedProviders: [],
      submittedAt: null,
      additionalInformation: null,
    };
  }
  return {
    ownerFullName: asTrimmedString(root.ownerFullName),
    businessName: asTrimmedString(root.businessName),
    email: asTrimmedString(root.email),
    phone: asTrimmedString(root.phone),
    operatingCities: asStringArray(root.operatingCities),
    cityLocations: asStringRecord(root.cityLocations),
    numberOfAgents: asNullableInt(root.numberOfAgents),
    selectedProviders: asStringArray(root.selectedProviders),
    submittedAt: asTrimmedString(root.submittedAt),
    additionalInformation: asTrimmedString(root.additionalInformation),
  };
}

function parseDelivery(
  value: unknown
): BusinessOnboardingPasscodeSetupDeliverySummary | null {
  if (value === null || value === undefined) return null;
  const root = asRecord(value);
  if (!root) return null;
  const delivery: BusinessOnboardingPasscodeSetupDeliverySummary = {
    deliveryStatus: asTrimmedString(root.deliveryStatus),
    recipientEmail: asTrimmedString(root.recipientEmail),
    deliverySentAt: asTrimmedString(root.deliverySentAt),
    deliveryFailedAt: asTrimmedString(root.deliveryFailedAt),
    deliveryUncertainAt: asTrimmedString(root.deliveryUncertainAt),
    tokenExpiresAt: asTrimmedString(root.tokenExpiresAt),
  };
  if (
    !delivery.deliveryStatus &&
    !delivery.recipientEmail &&
    !delivery.deliverySentAt &&
    !delivery.deliveryFailedAt &&
    !delivery.deliveryUncertainAt &&
    !delivery.tokenExpiresAt
  ) {
    return null;
  }
  return delivery;
}

function parseExecutive(value: unknown) {
  const root = asRecord(value);
  if (!root) return null;
  const executiveId = asTrimmedString(root.executiveId);
  const executiveName = asTrimmedString(root.executiveName);
  const status = asTrimmedString(root.status);
  if (!executiveId || !executiveName || !status) return null;
  return {
    executiveId,
    executiveName,
    assignedAt: asTrimmedString(root.assignedAt),
    scheduledOnboardingDate: asTrimmedString(root.scheduledOnboardingDate),
    appointmentNotes: asTrimmedString(root.appointmentNotes),
    status,
  };
}

function parseSummary(
  value: unknown
): BusinessOnboardingApplicationSummary | null {
  const root = asRecord(value);
  if (!root) return null;
  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  if (!applicationId || !status) return null;
  return {
    applicationId,
    status,
    businessId: asTrimmedString(root.businessId),
    businessOwnerId: asTrimmedString(root.businessOwnerId),
    websiteData: parseWebsite(root.websiteData),
    executiveAssignment: parseExecutive(root.executiveAssignment),
    adminReviewNotes: asTrimmedString(root.adminReviewNotes),
    moreInfoRequestReason: asTrimmedString(root.moreInfoRequestReason),
    rejectionReason: asTrimmedString(root.rejectionReason),
    approvedAt: asTrimmedString(root.approvedAt),
    approvedByAdminId: asTrimmedString(root.approvedByAdminId),
    withdrawalReason: asTrimmedString(root.withdrawalReason),
    withdrawnAt: asTrimmedString(root.withdrawnAt),
    withdrawnByAdminId: asTrimmedString(root.withdrawnByAdminId),
    correctionNotes: asTrimmedString(root.correctionNotes),
    returnedAt: asTrimmedString(root.returnedAt),
    returnedByAdminId: asTrimmedString(root.returnedByAdminId),
    submittedAtIso: asTrimmedString(root.submittedAtIso),
    submittedByExecutiveId: asTrimmedString(root.submittedByExecutiveId),
    activatedAt: asTrimmedString(root.activatedAt),
    activatedByAdminId: asTrimmedString(root.activatedByAdminId),
    activationEmailRecipient: asTrimmedString(root.activationEmailRecipient),
    updatedAt: asTrimmedString(root.updatedAt),
    passcodeSetupDelivery: parseDelivery(root.passcodeSetupDelivery),
  };
}

function parseStatusHistory(
  value: unknown
): BusinessOnboardingStatusHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      const root = asRecord(entry);
      if (!root) return null;
      const status = asTrimmedString(root.status);
      if (!status) return null;
      return {
        status,
        timestamp: asTrimmedString(root.timestamp),
        changedBy: asTrimmedString(root.changedBy),
        reason: asTrimmedString(root.reason),
      };
    })
    .filter((entry): entry is BusinessOnboardingStatusHistoryEntry =>
      Boolean(entry)
    );
}

function parseAuditLogs(value: unknown): BusinessOnboardingAuditLogEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      const root = asRecord(entry);
      if (!root) return null;
      return {
        id: asTrimmedString(root.id),
        action: asTrimmedString(root.action),
        previousStatus: asTrimmedString(root.previousStatus),
        newStatus: asTrimmedString(root.newStatus),
        actorId: asTrimmedString(root.actorId),
        timestamp: asTrimmedString(root.timestamp),
        notes: asTrimmedString(root.notes),
      };
    })
    .filter((entry): entry is BusinessOnboardingAuditLogEntry =>
      Boolean(entry)
    );
}

export function parseListBusinessOnboardingApplicationsResponse(
  data: unknown
): ListBusinessOnboardingApplicationsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.applications)) {
    throw {
      kind: 'service_unavailable',
      message: 'Onboarding list response was incomplete.',
    } satisfies BusinessOnboardingAdminReadError;
  }

  const applications = root.applications
    .map((item) => parseSummary(item))
    .filter((item): item is BusinessOnboardingApplicationSummary =>
      Boolean(item)
    );

  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken);

  return { applications, nextPageToken };
}

export function parseGetBusinessOnboardingApplicationResponse(
  data: unknown
): GetBusinessOnboardingApplicationResponse {
  const root = asRecord(data);
  const summary = parseSummary(root?.application);
  if (!summary) {
    throw {
      kind: 'service_unavailable',
      message: 'Onboarding detail response was incomplete.',
    } satisfies BusinessOnboardingAdminReadError;
  }
  const detailRoot = asRecord(root?.application) ?? {};
  const application: BusinessOnboardingApplicationDetail = {
    ...summary,
    statusHistory: parseStatusHistory(detailRoot.statusHistory),
    auditLogs: parseAuditLogs(detailRoot.auditLogs),
  };
  return { application };
}

function toUiStatus(status: string): OnboardingApplicationStatus {
  if (KNOWN_STATUSES.has(status)) {
    return status as OnboardingApplicationStatus;
  }
  // Preserve unknown server values without crashing the approved UI.
  return status as OnboardingApplicationStatus;
}

function toUiExecutive(
  value: BusinessOnboardingApplicationSummary['executiveAssignment']
): ExecutiveAssignment | undefined {
  if (!value) return undefined;
  const status = value.status as ExecutiveAssignment['status'];
  return {
    executiveId: value.executiveId,
    executiveName: value.executiveName,
    assignedAt: value.assignedAt || '',
    scheduledOnboardingDate: value.scheduledOnboardingDate || '',
    appointmentNotes: value.appointmentNotes || undefined,
    status:
      status === 'Scheduled' ||
      status === 'In Progress' ||
      status === 'Completed' ||
      status === 'Pending Reschedule'
        ? status
        : 'Scheduled',
  };
}

function toUiAuditLogs(
  entries: BusinessOnboardingAuditLogEntry[]
): OnboardingAuditLog[] {
  return entries.map((entry, index) => ({
    id: entry.id || `aud_${index}`,
    action: entry.action || 'Update',
    previousStatus: (entry.previousStatus as OnboardingApplicationStatus) || 'None',
    newStatus: toUiStatus(entry.newStatus || 'Pending Review'),
    actorId: entry.actorId || 'SYSTEM',
    actorName: entry.actorId || 'SYSTEM',
    timestamp: entry.timestamp || '',
    notes: entry.notes || undefined,
  }));
}

/** Maps a live list/detail summary into the existing UI application model. */
export function mapLiveOnboardingSummaryToUiApplication(
  summary: BusinessOnboardingApplicationSummary,
  detail?: Pick<
    BusinessOnboardingApplicationDetail,
    'statusHistory' | 'auditLogs'
  >
): BusinessOnboardingApplication {
  const submittedAt =
    summary.websiteData.submittedAt ||
    summary.submittedAtIso ||
    summary.updatedAt ||
    '';

  return {
    id: summary.applicationId,
    websiteData: {
      ownerFullName: summary.websiteData.ownerFullName || '—',
      businessName: summary.websiteData.businessName || '—',
      email: summary.websiteData.email || '',
      phone: summary.websiteData.phone || '—',
      operatingCities: summary.websiteData.operatingCities || [],
      cityLocations: summary.websiteData.cityLocations || {},
      numberOfAgents: summary.websiteData.numberOfAgents ?? 0,
      selectedProviders: summary.websiteData.selectedProviders || [],
      additionalInformation:
        summary.websiteData.additionalInformation || undefined,
      submittedAt,
    },
    status: toUiStatus(summary.status),
    statusHistory: (detail?.statusHistory || []).map((entry) => ({
      status: toUiStatus(entry.status),
      timestamp: entry.timestamp || '',
      changedBy: entry.changedBy || 'SYSTEM',
      reason: entry.reason || undefined,
    })),
    businessId: summary.businessId,
    businessOwnerId: summary.businessOwnerId,
    adminReviewNotes: summary.adminReviewNotes || undefined,
    moreInfoRequestReason: summary.moreInfoRequestReason || undefined,
    rejectionReason: summary.rejectionReason || undefined,
    approvedAt: summary.approvedAt || undefined,
    approvedByAdminId: summary.approvedByAdminId || undefined,
    withdrawalReason: summary.withdrawalReason || undefined,
    withdrawnAt: summary.withdrawnAt || undefined,
    withdrawnByAdminId: summary.withdrawnByAdminId || undefined,
    executiveAssignment: toUiExecutive(summary.executiveAssignment),
    correctionNotes: summary.correctionNotes || undefined,
    returnedAt: summary.returnedAt || undefined,
    returnedByAdminId: summary.returnedByAdminId || undefined,
    activatedAt: summary.activatedAt || undefined,
    activatedByAdminId: summary.activatedByAdminId || undefined,
    activationEmailRecipient: summary.activationEmailRecipient || undefined,
    securePasscodeLinkExpiresAt:
      summary.passcodeSetupDelivery?.tokenExpiresAt || undefined,
    passcodeSetupDelivery: summary.passcodeSetupDelivery,
    auditLogs: toUiAuditLogs(detail?.auditLogs || []),
    documentAccessLogs: [],
  };
}

/** Human copy for the saved read-API delivery record (null-safe). */
export function savedPasscodeSetupDeliveryMessage(
  delivery: BusinessOnboardingPasscodeSetupDeliverySummary | null | undefined
): string {
  if (!delivery) {
    return 'No passcode setup email delivery record is saved yet.';
  }
  const status = delivery.deliveryStatus || 'unknown';
  const recipient = delivery.recipientEmail
    ? ` to ${delivery.recipientEmail}`
    : '';
  if (delivery.deliverySentAt) {
    return `Passcode setup email delivery status: ${status}${recipient} (sent ${delivery.deliverySentAt}).`;
  }
  if (delivery.deliveryFailedAt) {
    return `Passcode setup email delivery status: ${status}${recipient} (failed ${delivery.deliveryFailedAt}).`;
  }
  if (delivery.deliveryUncertainAt) {
    return `Passcode setup email delivery status: ${status}${recipient} (uncertain ${delivery.deliveryUncertainAt}).`;
  }
  return `Passcode setup email delivery status: ${status}${recipient}.`;
}

export function clampOnboardingPageSize(pageSize?: number): number {
  if (
    typeof pageSize !== 'number' ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1
  ) {
    return DEFAULT_ONBOARDING_APPLICATIONS_PAGE_SIZE;
  }
  return Math.min(pageSize, MAX_ONBOARDING_APPLICATIONS_PAGE_SIZE);
}

export function mapBusinessOnboardingAdminReadError(
  err: unknown
): BusinessOnboardingAdminReadError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingAdminReadError).message === 'string'
  ) {
    return err as BusinessOnboardingAdminReadError;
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

  if (normalized === 'unauthenticated') {
    return {
      kind: 'unauthenticated',
      code: normalized,
      message:
        'Sign in as a verified Firebase Super Admin to load onboarding applications.',
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: 'This account is not authorised to view onboarding applications.',
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message: messageFromServer || 'Onboarding application not found.',
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message: messageFromServer || 'Invalid onboarding request.',
    };
  }
  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      'Unable to load onboarding applications right now. Please try again.',
  };
}
