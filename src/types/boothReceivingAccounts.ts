export type ReceivingVerificationStatus =
  | 'unverified'
  | 'verified'
  | 'rejected'
  | 'pending_reverification'
  | 'suspended';

export type ReceivingReviewAction = 'approve' | 'reject' | 'suspend';

export interface BoothReceivingAccountListItem {
  businessId: string;
  storeId: string;
  boothId: string;
  vendorCode: string;
  vendorName: string;
  displayName: string | null;
  version: number;
  verifiedVersion: number | null;
  submissionStatus: string;
  verificationStatus: string;
  suspensionStatus: string;
  destinationType: string | null;
  maskedDestination: string | null;
  submittedAtIso: string | null;
  verifiedAtIso: string | null;
  rejectionReason: string | null;
  businessName?: string | null;
  storeName?: string | null;
  boothName?: string | null;
  vendorType?: string | null;
}

export interface BoothReceivingAccountDetail extends BoothReceivingAccountListItem {
  destinationValue: string | null;
  verifiedDestinationValue: string | null;
  pendingDestinationValue: string | null;
  history: Array<{
    version: number | null;
    action: string | null;
    atIso: string | null;
    actorUid?: string | null;
  }>;
  ownershipIndependentlyVerified: false;
}

export interface SubmitBoothReceivingAccountInput {
  storeId: string;
  boothId: string;
  vendorCode: string;
  destinationType: 'msisdn' | 'agent_code';
  destinationValue: string;
  displayName?: string | null;
  expectedVersion: number;
}

export interface SubmitBoothReceivingAccountResult {
  businessId: string;
  storeId: string;
  boothId: string;
  vendorCode: string;
  version: number;
  verificationStatus: string;
  maskedDestination: string;
}

export interface ReviewBoothReceivingAccountInput {
  businessId: string;
  storeId: string;
  boothId: string;
  vendorCode: string;
  expectedVersion: number;
  action: ReceivingReviewAction;
  reason?: string;
}

export const BUSINESS_ID_PATTERN = /^TB-BIZ-\d{6}$/;
export const STORE_ID_PATTERN = /^TB-STR-\d{6}$/;
export const BOOTH_ID_PATTERN = /^TB-BTH-\d{6}$/;
