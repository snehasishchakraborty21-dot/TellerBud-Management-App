import {
  OperationalMetrics,
  RequiresAttentionItem,
  PickupRequest,
  AgentAvailabilitySummary,
  FinancialActivityRecord,
  AdminNotification,
  AdminUserProfile,
  CustomerWithdrawal,
  WithdrawalFilters,
  WithdrawalStatusSummary,
  WithdrawalSortField,
  WithdrawalSortDirection,
} from '../types/admin';

export interface IAdminService {
  getOperationalMetrics(
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<OperationalMetrics>;
  getRequiresAttentionItems(
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<RequiresAttentionItem[]>;
  getLivePickupOperations(
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<PickupRequest[]>;
  getLiveRequests(params: {
    businessId: string;
    status?: string;
    transactionType?: string;
    search?: string;
    page?: number;
    pageSize?: number;
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null;
  }): Promise<{
    items: PickupRequest[];
    total: number;
    summary: {
      totalLive: number;
      findingAgent: number;
      agentConfirmed: number;
      activeService: number;
      pendingConfirmation: number;
    };
  }>;
  getLiveRequestById(
    requestId: string,
    authenticatedBusinessId: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ success: boolean; data?: PickupRequest; error?: 'unauthorized' | 'not_found' }>;
  getCustomerRequests(
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<PickupRequest[]>;
  getCustomerRequestByReference(
    reference: string,
    authenticatedBusinessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<PickupRequest | null>;
  getAgentAvailability(
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<AgentAvailabilitySummary>;
  getRecentFinancialActivity(
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<FinancialActivityRecord[]>;
  getNotifications(
    businessName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<AdminNotification[]>;
  getUserProfile(): Promise<AdminUserProfile>;
  markNotificationAsRead(
    id: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<void>;
  markAllNotificationsAsRead(
    businessName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<void>;
  getCustomerWithdrawals(
    filters?: Partial<WithdrawalFilters>,
    sort?: { field: WithdrawalSortField; direction: WithdrawalSortDirection },
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ items: CustomerWithdrawal[]; total: number; summary: WithdrawalStatusSummary }>;
  getCustomerWithdrawalByReference(
    reference: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<CustomerWithdrawal | null>;
  getWithdrawalStatusSummary(
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<WithdrawalStatusSummary>;
  getWithdrawalWalletPosition(
    reference: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').CustomerWalletPosition | null>;
  updateWithdrawalStatus(
    reference: string,
    newStatus: import('../types/admin').WithdrawalStatus,
    actor: string,
    expectedCurrentStatus?: import('../types/admin').WithdrawalStatus,
    reason?: string,
    session?: { authSource?: import('../types/auth').AuthSource } | null
  ): Promise<{ success: boolean; withdrawal: CustomerWithdrawal; error?: string }>;
  getCashFloatRequests(
    filters?: Partial<import('../types/admin').CashFloatFilters>,
    sort?: { field: import('../types/admin').CashFloatSortField; direction: import('../types/admin').CashFloatSortDirection },
    businessName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ items: import('../types/admin').CashFloatRequest[]; total: number; summary: import('../types/admin').CashFloatStatusSummary }>;
  getCashFloatRequestByReference(
    reference: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').CashFloatRequest | null>;
  getCashFloatStatusSummary(
    businessName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').CashFloatStatusSummary>;
  updateCashFloatStatus(
    reference: string,
    newStatus: import('../types/admin').CashFloatStatus,
    actor: string,
    payload?: {
      reason?: string;
      manualReference?: string;
      internalNote?: string;
    },
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ success: boolean; request: import('../types/admin').CashFloatRequest; error?: string }>;
  getAgentLiquidityRequests(
    filters?: Partial<import('../types/admin').AgentToAgentFilters>,
    sort?: { field: import('../types/admin').AgentToAgentSortField; direction: import('../types/admin').AgentToAgentSortDirection },
    businessName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ items: import('../types/admin').AgentToAgentRequest[]; total: number; summary: import('../types/admin').AgentToAgentStatusSummary }>;
  getAgentLiquidityRequestByReference(
    reference: string,
    businessScope?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').AgentToAgentRequest | null>;
  getAgentLiquidityStatusSummary(
    businessName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').AgentToAgentStatusSummary>;
  getWalkInTransactions(
    filters?: Partial<import('../types/admin').WalkInFilters>,
    sort?: { field: import('../types/admin').WalkInSortField; direction: import('../types/admin').WalkInSortDirection },
    businessIdOrName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ items: import('../types/admin').WalkInTransaction[]; total: number; summary: import('../types/admin').WalkInStatusSummary }>;
  getWalkInTransactionByReference(
    reference: string,
    businessScope?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').WalkInTransaction | null>;
  getWalkInStatusSummary(
    businessIdOrName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').WalkInStatusSummary>;
  getMobileMoneyTransactions(
    filters?: Partial<import('../types/mobileMoney').MobileMoneyFilters>,
    sort?: { field: import('../types/mobileMoney').MobileMoneySortField; direction: import('../types/mobileMoney').MobileMoneySortDirection },
    businessScope?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ items: import('../types/mobileMoney').MobileMoneyTransaction[]; total: number; summary: import('../types/mobileMoney').MobileMoneySummary }>;
  getMobileMoneyKPIs(
    businessScope?: string,
    targetDate?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/mobileMoney').MobileMoneyKPIPeriods>;
  getMobileMoneyTransactionByReference(
    reference: string,
    businessScope?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/mobileMoney').MobileMoneyTransaction | null>;
  getAgents(
    filters?: Partial<import('../types/admin').AgentFilters>,
    sort?: { field: import('../types/admin').AgentSortField; direction: import('../types/admin').AgentSortDirection },
    businessIdOrName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ items: import('../types/admin').AgentRecord[]; total: number; summary: import('../types/admin').AgentStatusSummary }>;
  getAgentById(
    id: string,
    businessIdOrName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').AgentRecord | null>;
  getAgentStatusSummary(
    businessIdOrName?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').AgentStatusSummary>;
  getAttendanceRecords(
    filters?: Partial<import('../types/attendance').AttendanceFilters>,
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ items: import('../types/attendance').AttendanceRecord[]; total: number; metrics: import('../types/attendance').AttendanceMetrics }>;
  getAttendanceRecordById(
    id: string,
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/attendance').AttendanceRecord | null>;
  getAttendanceMetrics(
    businessId?: string,
    dateFrom?: string,
    dateTo?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/attendance').AttendanceMetrics>;
  checkInAgent(
    agentId: string,
    checkInTime?: string,
    session?: Pick<
      import('../types/auth').AuthenticatedUser,
      'role' | 'authSource'
    > | null
  ): Promise<{
    success: boolean;
    record?: import('../types/attendance').AttendanceRecord;
    error?: string;
  }>;
  getEndOfDayRecords(
    filters?: Partial<import('../types/attendance').EndOfDayFilters>,
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ items: import('../types/attendance').EndOfDayRecord[]; total: number; metrics: import('../types/attendance').EndOfDayMetrics }>;
  getEndOfDayRecordByReference(
    reference: string,
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/attendance').EndOfDayRecord | null>;
  getEndOfDayMetrics(
    businessId?: string,
    dateFrom?: string,
    dateTo?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/attendance').EndOfDayMetrics>;
  getBusinessProfile(
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/businessProfile').BusinessProfile | null>;
  updateBusinessProfile(
    businessId: string,
    updates: import('../types/businessProfile').EditableBusinessProfileFields,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{ success: boolean; profile?: import('../types/businessProfile').BusinessProfile; error?: string }>;
  getBusinessWallet(
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').BusinessWallet | null>;
  getBusinessWalletLedger(
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').BusinessWalletLedgerEntry[]>;
  getGlobalWalletLedgerRecords(
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').GlobalWalletLedgerRecord[]>;
  getGlobalWalletActivities(
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').GlobalWalletActivity[]>;
  getGlobalWalletActivityById(
    idOrRef: string,
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').GlobalWalletActivity | null>;
  addFundsToGlobalWallet(params: {
    provider: 'MTN Mobile Money' | 'Airtel Money';
    phoneNumber: string;
    amount: number;
    reference: string;
    actorName?: string;
    businessId?: string;
    session?: { authSource?: import('../types/auth').AuthSource } | null;
  }): Promise<{ success: boolean; error?: string; wallet?: import('../types/admin').BusinessWallet; activity?: import('../types/admin').GlobalWalletActivity }>;
  submitGlobalWalletFunding(params: {
    provider: 'MTN Mobile Money' | 'Airtel Money';
    phoneNumber: string;
    amount: number;
    actorName?: string;
    businessId?: string;
    session?: { authSource?: import('../types/auth').AuthSource } | null;
  }): Promise<{ success: boolean; error?: string; activity?: import('../types/admin').GlobalWalletActivity }>;
  verifyFundingWebhook(
    reference: string,
    session?: { authSource?: import('../types/auth').AuthSource } | null
  ): Promise<{ success: boolean; error?: string; wallet?: import('../types/admin').BusinessWallet; activity?: import('../types/admin').GlobalWalletActivity }>;
  requestGlobalWalletWithdrawal(params: {
    provider: 'MTN Mobile Money' | 'Airtel Money';
    destinationNumber: string;
    amount: number;
    actorName?: string;
    businessId?: string;
    session?: { authSource?: import('../types/auth').AuthSource } | null;
  }): Promise<{ success: boolean; error?: string; withdrawalReference?: string }>;
  submitGlobalWalletWithdrawal(params: {
    provider: 'MTN Mobile Money' | 'Airtel Money';
    destinationNumber: string;
    amount: number;
    actorName?: string;
    businessId?: string;
    session?: { authSource?: import('../types/auth').AuthSource } | null;
  }): Promise<{ success: boolean; error?: string; activity?: import('../types/admin').GlobalWalletActivity }>;
  markWithdrawalAsPaid(
    reference: string,
    session?: { authSource?: import('../types/auth').AuthSource } | null
  ): Promise<{ success: boolean; error?: string; wallet?: import('../types/admin').BusinessWallet; activity?: import('../types/admin').GlobalWalletActivity }>;
  getAuthorisedAgentsCount(businessId?: string): Promise<number>;
  getBusinessTransactions(
    filters?: Partial<import('../types/admin').BusinessTransactionFilters>,
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{
    items: import('../types/admin').BusinessTransactionRecord[];
    total: number;
    summary: import('../types/admin').BusinessTransactionStatusCounts;
    totalValue: number;
  }>;
  getBusinessTransactionByReference(
    reference: string,
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/admin').BusinessTransactionRecord | null>;
  getChargesAndCommissions(
    filters?: Partial<import('../types/chargesCommissions').ChargeCommissionFilters>,
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<{
    items: import('../types/chargesCommissions').ChargeCommissionRecord[];
    total: number;
    summary: import('../types/chargesCommissions').ChargeCommissionSummary;
    tabCounts: import('../types/chargesCommissions').ChargeCommissionTabCounts;
  }>;
  getChargeOrCommissionByReference(
    reference: string,
    businessId?: string,
    session?: Pick<import('../types/auth').AuthenticatedUser, 'role' | 'authSource'> | null
  ): Promise<import('../types/chargesCommissions').ChargeCommissionRecord | null>;
  subscribe(listener: () => void): () => void;
}

export { adminService } from './mockAdminService';

