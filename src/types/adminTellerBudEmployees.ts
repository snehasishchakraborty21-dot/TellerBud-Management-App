/**
 * Super Admin TellerBud employee management contracts.
 * Callables live on business_onboarding in us-central1.
 * Request payloads never include role, Auth uid, or business id.
 */

export const ADMIN_TELLERBUD_EMPLOYEE_ID_PATTERN = /^TB-EMP-\d{6}$/;

export const ADMIN_TELLERBUD_EMPLOYEE_PHONE_PATTERN = /^\+260\d{9}$/;

export const ADMIN_TELLERBUD_EMPLOYEE_IDEMPOTENCY_KEY_PATTERN =
  /^[A-Za-z0-9_-]{8,128}$/;

export const DEFAULT_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE = 20;
export const MAX_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE = 50;

export const MAX_ADMIN_TELLERBUD_EMPLOYEE_NAME_LENGTH = 120;
export const MAX_ADMIN_TELLERBUD_EMPLOYEE_JOB_TITLE_LENGTH = 80;
export const MAX_ADMIN_TELLERBUD_EMPLOYEE_HISTORY_PAGE_TOKEN_LENGTH = 400;

export const ADMIN_TELLERBUD_EMPLOYEE_STATUSES = [
  'active',
  'inactive',
  'provisioning',
] as const;

export type AdminTellerBudEmployeeStatus =
  (typeof ADMIN_TELLERBUD_EMPLOYEE_STATUSES)[number];

export const ADMIN_TELLERBUD_EMPLOYEE_HISTORY_ACTIONS = [
  'employee_created',
  'employee_deactivated',
  'employee_reactivated',
] as const;

export type AdminTellerBudEmployeeHistoryAction =
  (typeof ADMIN_TELLERBUD_EMPLOYEE_HISTORY_ACTIONS)[number];

export const ADMIN_TELLERBUD_EMPLOYEE_CALLABLES = {
  list: 'listAdminTellerBudEmployees',
  get: 'getAdminTellerBudEmployee',
  history: 'listAdminTellerBudEmployeeHistory',
  create: 'createAdminTellerBudEmployee',
  deactivate: 'deactivateAdminTellerBudEmployee',
  reactivate: 'reactivateAdminTellerBudEmployee',
} as const;

/** Allowlisted Super Admin employee view. Auth uid, claims, and tokens are omitted. */
export interface AdminTellerBudEmployeeView {
  executiveId: string;
  name: string;
  jobTitle: string | null;
  status: AdminTellerBudEmployeeStatus;
  phoneE164: string | null;
  authLinked: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ListAdminTellerBudEmployeesRequest {
  pageSize?: number;
  pageToken?: string | null;
  status?: AdminTellerBudEmployeeStatus;
}

export interface ListAdminTellerBudEmployeesResponse {
  employees: AdminTellerBudEmployeeView[];
  nextPageToken: string | null;
}

export interface GetAdminTellerBudEmployeeResponse {
  employee: AdminTellerBudEmployeeView;
}

export interface ListAdminTellerBudEmployeeHistoryRequest {
  executiveId: string;
  pageSize?: number;
  pageToken?: string | null;
}

export interface AdminTellerBudEmployeeHistoryEvent {
  eventId: string;
  action: string;
  actorUid: string;
  occurredAt: string;
  previousStatus: string | null;
  newStatus: string | null;
}

export interface ListAdminTellerBudEmployeeHistoryResponse {
  events: AdminTellerBudEmployeeHistoryEvent[];
  nextPageToken: string | null;
}

export interface CreateAdminTellerBudEmployeeRequest {
  name: string;
  phoneE164: string;
  jobTitle?: string | null;
  /** Reuse the same key when retrying the same create. Generated when omitted. */
  idempotencyKey?: string;
}

export interface CreateAdminTellerBudEmployeeResponse {
  employee: AdminTellerBudEmployeeView;
  created: boolean;
}

export interface MutateAdminTellerBudEmployeeStatusResponse {
  employee: AdminTellerBudEmployeeView;
  changed: boolean;
}

export type AdminTellerBudEmployeesErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'already_exists'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'aborted'
  | 'ambiguous'
  | 'service_unavailable'
  | 'unknown';

export interface AdminTellerBudEmployeesError {
  kind: AdminTellerBudEmployeesErrorKind;
  message: string;
  code?: string;
  /** Present on unresolved create outcomes so a later retry can reuse the same key. */
  idempotencyKey?: string;
  needsRefresh?: boolean;
}

export type AdminTellerBudEmployeeMutationResult<T> =
  | {
      ok: true;
      result: T;
      /** True when an ambiguous outcome was confirmed by a later read. */
      reconciled?: boolean;
    }
  | {
      ok: false;
      error: AdminTellerBudEmployeesError;
      needsRefresh?: boolean;
      idempotencyKey?: string;
    };
