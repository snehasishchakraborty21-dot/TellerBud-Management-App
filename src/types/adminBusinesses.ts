/** Super Admin Business Directory (us-central1 listAdminBusinesses). */

export const ADMIN_BUSINESS_ID_PATTERN = /^TB-BIZ-\d{6}$/;

export const DEFAULT_ADMIN_BUSINESSES_PAGE_SIZE = 20;
export const MAX_ADMIN_BUSINESSES_PAGE_SIZE = 50;

/** Stored Business statuses the list API accepts as a filter. */
export const ADMIN_BUSINESS_LIST_STATUSES = ['Active', 'Suspended'] as const;

export type AdminBusinessListStatus =
  (typeof ADMIN_BUSINESS_LIST_STATUSES)[number];

/** Statuses Super Admin may set via updateAdminBusinessStatus. */
export const ADMIN_MUTABLE_BUSINESS_STATUSES = ['Active', 'Suspended'] as const;

export type AdminMutableBusinessStatus =
  (typeof ADMIN_MUTABLE_BUSINESS_STATUSES)[number];

export const MAX_ADMIN_BUSINESS_STATUS_REASON_LENGTH = 500;

/**
 * Allowlisted row from businesses/{TB-BIZ}.
 * Directory columns without a live source are omitted by the API.
 */
export interface AdminBusinessListItem {
  businessId: string;
  name: string;
  status: string;
  ownerPublicId: string | null;
  ownerName: string | null;
  ownerEmail: string | null;
  onboardingApplicationId: string | null;
  logoInitials: string;
  activatedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ListAdminBusinessesResponse {
  businesses: AdminBusinessListItem[];
  nextPageToken: string | null;
}

/**
 * Super Admin Business Details allowlist from getAdminBusiness.
 * Shared directory fields plus verified onboarding display fields.
 */
export interface AdminBusinessDetails extends AdminBusinessListItem {
  registrationNumber: string | null;
  businessType: string | null;
  tradingName: string | null;
  legalBusinessName: string | null;
  ownerPhone: string | null;
  streetAddress: string | null;
  city: string | null;
  operatingCities: string[];
  cityLocations: Record<string, string>;
  /** Onboarding proposed agent count — not live roster metrics. */
  proposedAgentsCount: number | null;
  selectedProviders: string[];
  onboardingStatus: string | null;
}

export interface GetAdminBusinessResponse {
  business: AdminBusinessDetails;
}

export interface UpdateAdminBusinessStatusResponse {
  business: AdminBusinessListItem;
  previousStatus: string;
  /** False when an identical retry found the Business already at the target. */
  updated: boolean;
}

export const DEFAULT_ADMIN_BUSINESS_STATUS_HISTORY_PAGE_SIZE = 20;
export const MAX_ADMIN_BUSINESS_STATUS_HISTORY_PAGE_SIZE = 50;
/** Matches backend MAX_BUSINESS_STATUS_AUDIT_LOGS on the Business doc. */
export const MAX_ADMIN_BUSINESS_STATUS_AUDIT_LOGS = 100;

/** Allowlisted Suspend / Reactivate history row. */
export interface AdminBusinessStatusHistoryEntry {
  entryId: string;
  previousStatus: string;
  newStatus: string;
  timestamp: string;
  reason: string;
  /** Super Admin uid recorded on the audit entry (actorId). */
  adminId: string;
}

export interface ListAdminBusinessStatusHistoryResponse {
  entries: AdminBusinessStatusHistoryEntry[];
  nextPageToken: string | null;
}

export const ADMIN_OWNER_SIGN_IN_ID_PATTERN = /^TB-BOO-\d{6}$/;

/**
 * How far Owner Auth details could be resolved for Account & Access.
 * - not_provisioned: Owner not linked / Auth not provisioned
 * - loaded: linked Auth user read successfully
 * - unavailable: Owner link failed verification or Auth metadata unreadable
 */
export type AdminBusinessOwnerAccountLoadState =
  | 'not_provisioned'
  | 'loaded'
  | 'unavailable';

export interface AdminBusinessOwnerAccount {
  ownerPublicId: string | null;
  /** Portal sign-in identifier (canonical TB-BOO-######). */
  signInIdentifier: string | null;
  /** Owner membership status (not Business status). */
  ownerAccountStatus: string | null;
  /** ISO last sign-in from linked Auth metadata when available. */
  lastSignInAt: string | null;
  accountLoadState: AdminBusinessOwnerAccountLoadState;
}

export interface GetAdminBusinessOwnerAccountResponse {
  businessId: string;
  ownerAccount: AdminBusinessOwnerAccount;
}

export const ADMIN_AGENT_ID_PATTERN = /^TB-AGT-\d{6}$/;

export const DEFAULT_ADMIN_BUSINESS_AGENTS_PAGE_SIZE = 20;
export const MAX_ADMIN_BUSINESS_AGENTS_PAGE_SIZE = 50;

/**
 * Super Admin agent-roster row from listAdminBusinessAgents.
 * No credentials / Auth metadata.
 */
export interface AdminBusinessAgentListItem {
  agentId: string;
  displayName: string;
  /** Recorded staff status (not Business status). */
  status: string;
  storeId: string | null;
  boothId: string | null;
}

export interface ListAdminBusinessAgentsResponse {
  agents: AdminBusinessAgentListItem[];
  nextPageToken: string | null;
}

/**
 * Super Admin View Agent Info payload from getAdminBusinessAgent.
 * Availability / last activity are omitted — no verified API sources.
 */
export interface AdminBusinessAgentDetails extends AdminBusinessAgentListItem {
  storeName: string | null;
  boothName: string | null;
  /** Masked +260 mobile when verified; raw phone is never returned. */
  phoneMasked: string | null;
}

export interface GetAdminBusinessAgentResponse {
  agent: AdminBusinessAgentDetails;
}

/**
 * Wallet doc presence for the Shared Wallet tab.
 * Separate from Business account status (Active / Suspended).
 */
export type AdminBusinessWalletProvisioningState =
  | 'not_provisioned'
  | 'provisioned'
  | 'unavailable';

/** Allowlisted provisioned wallet summary (integer ngwee). */
export interface AdminBusinessWalletSummary {
  currency: 'ZMW';
  settledBalanceNgwee: number;
  heldBalanceNgwee: number;
  /** Derived at read time: settled − held. */
  availableBalanceNgwee: number;
  createdAt: string | null;
  updatedAt: string | null;
  /** Null until a financial operation records activity. */
  lastWalletActivityAt: string | null;
}

export interface GetAdminBusinessWalletSummaryResponse {
  businessId: string;
  /** Business account status; not wallet provisioning state. */
  businessStatus: string | null;
  walletProvisioningState: AdminBusinessWalletProvisioningState;
  /** Null when not_provisioned or unavailable. */
  wallet: AdminBusinessWalletSummary | null;
}

export type AdminBusinessesErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'aborted'
  | 'ambiguous'
  | 'service_unavailable'
  | 'unknown';

export interface AdminBusinessesError {
  kind: AdminBusinessesErrorKind;
  message: string;
  code?: string;
  details?: {
    reason?: string;
    businessId?: string;
    expectedStatus?: string;
    currentStatus?: string;
    status?: string;
  };
}

/** Result returned to Suspend / Reactivate UI handlers. */
export type AdminBusinessStatusActionResult =
  | {
      ok: true;
      updated: boolean;
      business: AdminBusinessListItem;
      /** Write succeeded but a follow-up list/details refresh failed. */
      refreshFailed?: boolean;
      /** Ambiguous network outcome reconciled by reread (status already at target). */
      reconciled?: boolean;
    }
  | {
      ok: false;
      error: AdminBusinessesError;
      /** aborted + stale_business_status — caller reloaded; need fresh confirm. */
      stale?: boolean;
      /**
       * failed_precondition already_at_target_status (different reason) or
       * ambiguous outcome still unresolved after reread — refresh before retry.
       */
      needsRefresh?: boolean;
    };
