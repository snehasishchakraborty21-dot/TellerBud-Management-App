import type {
  AdminCustomerListItem,
  AdminCustomersError,
  AdminCustomersErrorKind,
  CustomerRegistrationStatus,
  GetAdminCustomerResponse,
  ListAdminCustomersResponse,
} from '../types/adminCustomers';
import { CUSTOMER_REGISTRATION_STATUSES } from '../types/adminCustomers';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

function readRequiredBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Customer field: ${field}.`,
    } satisfies AdminCustomersError;
  }
  return value;
}

function readRegistrationStatus(value: unknown): CustomerRegistrationStatus {
  const raw = asTrimmedString(value);
  if (
    !(CUSTOMER_REGISTRATION_STATUSES as readonly string[]).includes(raw)
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Customer registrationStatus.',
    } satisfies AdminCustomersError;
  }
  return raw as CustomerRegistrationStatus;
}

function deriveCustomerName(
  firstName: string | null,
  lastName: string | null
): string | null {
  const parts = [firstName, lastName].filter(
    (part): part is string => typeof part === 'string' && part !== ''
  );
  return parts.length === 0 ? null : parts.join(' ');
}

function deriveAvatarInitials(
  firstName: string | null,
  lastName: string | null
): string {
  const a = (firstName?.[0] || '').toUpperCase();
  const b = (lastName?.[0] || '').toUpperCase();
  const both = `${a}${b}`;
  if (both) return both;
  return 'CU';
}

export function adminCustomersErrorMessage(
  kind: AdminCustomersErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view Customers.';
    case 'permission':
      return 'This account is not authorised to view the Customer directory.';
    case 'not_found':
      return 'Customer not found.';
    case 'invalid_argument':
      return 'Invalid Customer directory request.';
    case 'failed_precondition':
      return 'Customer directory cannot be loaded in the current state.';
    case 'service_unavailable':
      return 'Customer directory is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Customers right now.';
  }
}

export function mapAdminCustomersError(err: unknown): AdminCustomersError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminCustomersError).message === 'string'
  ) {
    return err as AdminCustomersError;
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

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: adminCustomersErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminCustomersErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: adminCustomersErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminCustomersErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: adminCustomersErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|unavailable/i.test(messageFromServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: adminCustomersErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminCustomersErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

/**
 * Strict 22S allowlist parser. Drops unknown keys; requires verified phone
 * and known registrationStatus. Never invents wallet/NRC/activity fields.
 */
export function parseAdminCustomerListItem(
  value: unknown
): AdminCustomerListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Customer payload.',
    } satisfies AdminCustomersError;
  }

  const customerId = asTrimmedString(root.customerId);
  if (!customerId) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Customer customerId.',
    } satisfies AdminCustomersError;
  }

  const phoneE164 = readNullableString(root.phoneE164);
  const phoneVerified = root.phoneVerified === true;
  if (!phoneE164 || !phoneVerified) {
    throw {
      kind: 'invalid_argument',
      message: 'Admin Customer requires a verified phoneE164.',
    } satisfies AdminCustomersError;
  }

  const registrationStatus = readRegistrationStatus(root.registrationStatus);
  const registrationComplete = readRequiredBoolean(
    root.registrationComplete,
    'registrationComplete'
  );

  const firstName = readNullableString(root.firstName);
  const lastName = readNullableString(root.lastName);
  const customerName =
    readNullableString(root.customerName) ||
    deriveCustomerName(firstName, lastName);

  const avatarInitials =
    asTrimmedString(root.avatarInitials) ||
    deriveAvatarInitials(firstName, lastName);

  return {
    customerId,
    firstName,
    lastName,
    customerName,
    phoneE164,
    phoneVerified: true,
    phoneVerifiedAt: readNullableString(root.phoneVerifiedAt),
    registrationStatus,
    registrationComplete,
    registrationCompletedAt: readNullableString(root.registrationCompletedAt),
    country: readNullableString(root.country),
    nrcSubmitted: root.nrcSubmitted === true,
    selfieSubmitted: root.selfieSubmitted === true,
    passcodeSaved: root.passcodeSaved === true,
    securityQuestionsSaved: root.securityQuestionsSaved === true,
    termsAcceptedVersion: readNullableString(root.termsAcceptedVersion),
    privacyAcceptedVersion: readNullableString(root.privacyAcceptedVersion),
    policiesAcceptedAt: readNullableString(root.policiesAcceptedAt),
    profileUpdatedAt: readNullableString(root.profileUpdatedAt),
    avatarInitials: avatarInitials.slice(0, 2).toUpperCase() || 'CU',
  };
}

export function parseListAdminCustomersResponse(
  data: unknown
): ListAdminCustomersResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.customers)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listAdminCustomers response.',
    } satisfies AdminCustomersError;
  }
  const nextRaw = root.nextPageToken;
  const nextPageToken =
    nextRaw === null || nextRaw === undefined
      ? null
      : typeof nextRaw === 'string' && nextRaw.trim() !== ''
        ? nextRaw.trim()
        : null;

  return {
    customers: root.customers.map((row) => parseAdminCustomerListItem(row)),
    nextPageToken,
  };
}

export function parseGetAdminCustomerResponse(
  data: unknown
): GetAdminCustomerResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminCustomer response.',
    } satisfies AdminCustomersError;
  }
  return { customer: parseAdminCustomerListItem(root.customer) };
}

/** Incomplete registration is never presented as an active account. */
export function adminCustomerRegistrationLabel(
  customer: Pick<
    AdminCustomerListItem,
    'registrationStatus' | 'registrationComplete'
  >
): string {
  if (
    customer.registrationStatus === 'active' &&
    customer.registrationComplete
  ) {
    return 'Active registration';
  }
  if (customer.registrationStatus === 'active') {
    return 'Active registration (completion timestamp pending)';
  }
  return 'Incomplete registration';
}

export function formatAdminCustomerTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function adminCustomerDisplayName(
  customer: Pick<AdminCustomerListItem, 'customerName' | 'customerId'>
): string {
  return customer.customerName?.trim() || customer.customerId;
}
