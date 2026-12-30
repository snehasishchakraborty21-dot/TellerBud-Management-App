import {
  BOOTH_ID_PATTERN,
  BUSINESS_ID_PATTERN,
  STORE_ID_PATTERN,
  type BoothReceivingAccountDetail,
  type BoothReceivingAccountListItem,
  type SubmitBoothReceivingAccountResult,
} from '../types/boothReceivingAccounts';
import {
  CASH_PICKUP_VENDOR_CODES,
  findPhase1Provider,
} from '../types/cashPickupPhase1';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function asSafeInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : null;
}

export function parseBoothReceivingAccountListItem(
  value: unknown
): BoothReceivingAccountListItem | null {
  const raw = asRecord(value);
  if (!raw) return null;
  const businessId = asString(raw.businessId);
  const storeId = asString(raw.storeId);
  const boothId = asString(raw.boothId);
  const vendorCode = asString(raw.vendorCode);
  if (
    !businessId ||
    !storeId ||
    !boothId ||
    !vendorCode ||
    !BUSINESS_ID_PATTERN.test(businessId) ||
    !STORE_ID_PATTERN.test(storeId) ||
    !BOOTH_ID_PATTERN.test(boothId) ||
    !CASH_PICKUP_VENDOR_CODES.includes(vendorCode)
  ) {
    return null;
  }
  return {
    businessId,
    storeId,
    boothId,
    vendorCode,
    vendorName: asString(raw.vendorName) ?? vendorCode,
    displayName: asString(raw.displayName),
    version: asSafeInt(raw.version) ?? 0,
    verifiedVersion: asSafeInt(raw.verifiedVersion),
    submissionStatus: asString(raw.submissionStatus) ?? '',
    verificationStatus: asString(raw.verificationStatus) ?? '',
    suspensionStatus: asString(raw.suspensionStatus) ?? 'active',
    destinationType: asString(raw.destinationType),
    maskedDestination: asString(raw.maskedDestination),
    submittedAtIso: asString(raw.submittedAtIso),
    verifiedAtIso: asString(raw.verifiedAtIso),
    rejectionReason: asString(raw.rejectionReason),
    businessName: asString(raw.businessName),
    storeName: asString(raw.storeName),
    boothName: asString(raw.boothName),
    vendorType: asString(raw.vendorType),
  };
}

export function parseOwnerReceivingAccountList(
  value: unknown
): BoothReceivingAccountListItem[] | null {
  const root = asRecord(value);
  if (!root || !Array.isArray(root.accounts)) return null;
  const accounts: BoothReceivingAccountListItem[] = [];
  for (const entry of root.accounts) {
    const parsed = parseBoothReceivingAccountListItem(entry);
    if (!parsed) return null;
    accounts.push(parsed);
  }
  return accounts;
}

export function parseAdminReceivingAccountList(
  value: unknown
): BoothReceivingAccountListItem[] | null {
  return parseOwnerReceivingAccountList(value);
}

export function parseReceivingAccountDetail(
  value: unknown,
  options?: { requireAdminOwnershipFlag?: boolean }
): BoothReceivingAccountDetail | null {
  const item = parseBoothReceivingAccountListItem(value);
  const raw = asRecord(value);
  if (!item || !raw) return null;
  if (options?.requireAdminOwnershipFlag && raw.ownershipIndependentlyVerified !== false) {
    return null;
  }
  const history = Array.isArray(raw.history)
    ? raw.history
        .map((entry) => asRecord(entry))
        .filter((entry): entry is Record<string, unknown> => entry !== null)
        .map((entry) => ({
          version: asSafeInt(entry.version),
          action: asString(entry.action),
          atIso: asString(entry.atIso),
          actorUid: asString(entry.actorUid),
        }))
    : [];
  return {
    ...item,
    destinationValue: asString(raw.destinationValue),
    verifiedDestinationValue: asString(raw.verifiedDestinationValue),
    pendingDestinationValue: asString(raw.pendingDestinationValue),
    history,
    ownershipIndependentlyVerified: false,
  };
}

export function parseSubmitReceivingAccountResult(
  value: unknown
): SubmitBoothReceivingAccountResult | null {
  const raw = asRecord(value);
  if (!raw) return null;
  const businessId = asString(raw.businessId);
  const storeId = asString(raw.storeId);
  const boothId = asString(raw.boothId);
  const vendorCode = asString(raw.vendorCode);
  const version = asSafeInt(raw.version);
  const verificationStatus = asString(raw.verificationStatus);
  const maskedDestination = asString(raw.maskedDestination);
  if (
    !businessId ||
    !storeId ||
    !boothId ||
    !vendorCode ||
    version === null ||
    !verificationStatus ||
    !maskedDestination
  ) {
    return null;
  }
  return {
    businessId,
    storeId,
    boothId,
    vendorCode,
    version,
    verificationStatus,
    maskedDestination,
  };
}

export function parseReviewReceivingAccountResult(value: unknown): {
  businessId: string;
  storeId: string;
  boothId: string;
  vendorCode: string;
  version: number;
  verificationStatus: string;
  ownershipIndependentlyVerified: false;
} | null {
  const raw = asRecord(value);
  if (!raw) return null;
  const businessId = asString(raw.businessId);
  const storeId = asString(raw.storeId);
  const boothId = asString(raw.boothId);
  const vendorCode = asString(raw.vendorCode);
  const version = asSafeInt(raw.version);
  const verificationStatus = asString(raw.verificationStatus);
  if (
    !businessId ||
    !storeId ||
    !boothId ||
    !vendorCode ||
    version === null ||
    !verificationStatus ||
    raw.ownershipIndependentlyVerified !== false
  ) {
    return null;
  }
  return {
    businessId,
    storeId,
    boothId,
    vendorCode,
    version,
    verificationStatus,
    ownershipIndependentlyVerified: false,
  };
}

export function canApproveReceivingDestination(input: {
  destinationType: string | null;
  destinationValue: string | null;
}): boolean {
  if (
    input.destinationType === 'msisdn' &&
    typeof input.destinationValue === 'string' &&
    /^\+260[1-9]\d{8}$/.test(input.destinationValue)
  ) {
    return true;
  }
  return (
    input.destinationType === 'agent_code' &&
    typeof input.destinationValue === 'string' &&
    input.destinationValue.trim() !== '' &&
    !/^TB-[A-Z]{3}-\d{6}$/i.test(input.destinationValue.trim())
  );
}

export function isHistoricalReceivingIdentifier(
  destinationType: string | null
): boolean {
  return destinationType === 'bank_account' || destinationType === 'merchant_id';
}

export interface BusinessOwnerApprovedProvider {
  vendorType: 'mno' | 'bank';
  vendorName: string;
  vendorCode: string;
}

export interface BusinessOwnerCashPickupProviderApprovals {
  businessId: string;
  providers: BusinessOwnerApprovedProvider[];
}

export function parseBusinessOwnerCashPickupProviderApprovals(
  value: unknown
): BusinessOwnerCashPickupProviderApprovals | null {
  const raw = asRecord(value);
  if (!raw) return null;
  const businessId = asString(raw.businessId);
  if (!businessId || !BUSINESS_ID_PATTERN.test(businessId) || !Array.isArray(raw.providers)) {
    return null;
  }
  const providers: BusinessOwnerApprovedProvider[] = [];
  for (const entry of raw.providers) {
    const item = asRecord(entry);
    if (!item) return null;
    const vendorCode = asString(item.vendorCode);
    const vendorName = asString(item.vendorName);
    const vendorType = asString(item.vendorType);
    const catalog = vendorCode ? findPhase1Provider(vendorCode) : undefined;
    if (
      !vendorCode ||
      !vendorName ||
      (vendorType !== 'mno' && vendorType !== 'bank') ||
      !catalog ||
      catalog.vendorType !== vendorType
    ) {
      return null;
    }
    providers.push({ vendorType, vendorName, vendorCode });
  }
  return { businessId, providers };
}
