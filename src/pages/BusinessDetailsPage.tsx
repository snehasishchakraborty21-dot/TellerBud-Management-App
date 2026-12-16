import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Users,
  Wallet,
  Clock,
  CheckCircle2,
  AlertCircle,
  Shield,
  KeyRound,
  MoreVertical,
  Activity,
  FileText,
  User,
  MapPin,
  Globe,
  ExternalLink,
  Lock,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  X,
  Send,
  AlertTriangle,
  RefreshCw,
  Eye,
  Loader2,
} from 'lucide-react';
import { businessService } from '../services/businessService';
import {
  getAdminBusiness,
  getAdminBusinessAgent,
  getAdminBusinessOwnerAccount,
  getAdminBusinessWalletSummary,
  listAdminBusinessAgents,
  listAdminBusinessStatusHistory,
  updateAdminBusinessStatusWithReconcile,
} from '../services/adminBusinessesService';
import {
  ADMIN_BUSINESS_SUSPEND_CONFIRMATION,
  applyAdminBusinessListItemToUi,
  formatAdminBusinessAgentAssignment,
  formatAdminBusinessAgentAssignmentDetails,
  formatAdminBusinessStatusHistoryTimestamp,
  formatAdminBusinessWalletLastActivityAt,
  formatAdminBusinessWalletNgweeAsZmw,
  formatAdminOwnerLastSignInAt,
  isStaleBusinessStatusError,
  isValidAdminBusinessStatusReason,
  labelAdminBusinessStatusChange,
  labelAdminOwnerAccountStatus,
  mapAdminBusinessDetailsToUi,
  mapAdminBusinessesError,
  mergeAdminBusinessAgentsById,
  mergeAdminBusinessStatusHistoryById,
} from '../auth/adminBusinesses';
import {
  releaseStatusActionInFlight,
  tryBeginStatusActionInFlight,
} from '../auth/adminBusinessStatusActionGate';
import { useAuth } from '../context/AuthContext';
import { formatZmwListingAmount } from '../utils/formatters';
import {
  BusinessRecord,
  BusinessAccountStatus,
  ContextualAgent,
  WalletTopUpItem,
  WalletLedgerEntry,
  BusinessActivityLog,
} from '../types/business';
import type {
  AdminBusinessAgentDetails,
  AdminBusinessAgentListItem,
  AdminBusinessesError,
  AdminBusinessOwnerAccount,
  AdminBusinessStatusHistoryEntry,
  GetAdminBusinessWalletSummaryResponse,
} from '../types/adminBusinesses';
import { MAX_ADMIN_BUSINESS_STATUS_AUDIT_LOGS } from '../types/adminBusinesses';

function liveDisplayText(
  value: string | null | undefined,
  live: boolean
): string {
  if (value && String(value).trim()) return String(value).trim();
  return live ? 'Unavailable' : value || '';
}

function liveDisplayMetric(
  value: number | string | null | undefined,
  live: boolean
): string {
  if (live) return 'Unavailable';
  if (value === null || value === undefined || value === '') return '';
  return String(value);
}

type TabKey =
  | 'overview'
  | 'agents'
  | 'wallet'
  | 'topups'
  | 'activity'
  | 'account';

function formatZMW(amount: number): string {
  return `ZMW ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const BusinessDetailsPage: React.FC = () => {
  const { id, businessId } = useParams<{ id?: string; businessId?: string }>();
  const activeId = id || businessId || '';
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, isCheckingAuth } = useAuth();

  const liveDetails =
    currentUser?.role === 'super_admin' &&
    currentUser.authSource === 'firebase';
  const sessionKey = `${currentUser?.uid || ''}|${liveDetails ? 'sa' : 'local'}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  const [business, setBusiness] = useState<BusinessRecord | undefined>(
    undefined
  );
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<AdminBusinessesError | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const requestSeqRef = useRef(0);

  // Modals & Action States
  const [selectedAgent, setSelectedAgent] = useState<ContextualAgent | null>(null);
  const [selectedLiveAgent, setSelectedLiveAgent] =
    useState<AdminBusinessAgentListItem | null>(null);
  const [liveAgentDetails, setLiveAgentDetails] =
    useState<AdminBusinessAgentDetails | null>(null);
  const [liveAgentDetailsLoading, setLiveAgentDetailsLoading] = useState(false);
  const [liveAgentDetailsError, setLiveAgentDetailsError] =
    useState<AdminBusinessesError | null>(null);
  const liveAgentDetailsSeqRef = useRef(0);
  const [selectedTopUp, setSelectedTopUp] = useState<WalletTopUpItem | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<BusinessActivityLog | null>(null);

  const clearLiveAgentDetails = useCallback(() => {
    liveAgentDetailsSeqRef.current += 1;
    setSelectedLiveAgent(null);
    setLiveAgentDetails(null);
    setLiveAgentDetailsLoading(false);
    setLiveAgentDetailsError(null);
  }, []);

  const openLiveAgentInfo = useCallback((row: AdminBusinessAgentListItem) => {
    setSelectedAgent(null);
    setSelectedLiveAgent(row);
  }, []);

  const closeAgentInfo = useCallback(() => {
    setSelectedAgent(null);
    clearLiveAgentDetails();
  }, [clearLiveAgentDetails]);

  const loadLiveAgentDetails = useCallback(
    async (businessIdToLoad: string, agentId: string) => {
      const seq = ++liveAgentDetailsSeqRef.current;
      setLiveAgentDetails(null);
      setLiveAgentDetailsLoading(true);
      setLiveAgentDetailsError(null);
      try {
        const result = await getAdminBusinessAgent({
          businessId: businessIdToLoad,
          agentId,
        });
        if (seq !== liveAgentDetailsSeqRef.current) return false;
        if (result.agent.agentId !== agentId) {
          setLiveAgentDetails(null);
          setLiveAgentDetailsError({
            kind: 'service_unavailable',
            message: 'Agent details did not match the selected roster row.',
          });
          return false;
        }
        setLiveAgentDetails(result.agent);
        setLiveAgentDetailsError(null);
        return true;
      } catch (err) {
        if (seq !== liveAgentDetailsSeqRef.current) return false;
        setLiveAgentDetails(null);
        setLiveAgentDetailsError(mapAdminBusinessesError(err));
        return false;
      } finally {
        if (seq === liveAgentDetailsSeqRef.current) {
          setLiveAgentDetailsLoading(false);
        }
      }
    },
    []
  );

  // Administrative Action Dialog
  const [adminActionType, setAdminActionType] = useState<
    'suspend' | 'activate' | 'reset-password' | null
  >(null);
  const [adminReason, setAdminReason] = useState<string>('');
  const [expectedStatusForAction, setExpectedStatusForAction] = useState<
    'Active' | 'Suspended' | null
  >(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);
  const [actionErrorMsg, setActionErrorMsg] = useState<string | null>(null);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState<boolean>(false);
  const [isStatusActionPending, setIsStatusActionPending] = useState(false);
  /** Synchronous guard — React state alone cannot block double-clicks in one tick. */
  const statusActionInFlightRef = useRef(false);
  const [refreshFailedAfterWrite, setRefreshFailedAfterWrite] = useState(false);
  const [isRetryRefreshing, setIsRetryRefreshing] = useState(false);

  useEffect(() => {
    releaseStatusActionInFlight(statusActionInFlightRef);
    setAdminActionType(null);
    setAdminReason('');
    setExpectedStatusForAction(null);
    setActionErrorMsg(null);
    setIsStatusActionPending(false);
    setIsActionsMenuOpen(false);
  }, [sessionKey]);

  // Live Status History (Account & Access)
  const [statusHistory, setStatusHistory] = useState<
    AdminBusinessStatusHistoryEntry[]
  >([]);
  const [statusHistoryNextToken, setStatusHistoryNextToken] = useState<
    string | null
  >(null);
  const [statusHistoryLoading, setStatusHistoryLoading] = useState(false);
  const [statusHistoryLoadingMore, setStatusHistoryLoadingMore] =
    useState(false);
  const [statusHistoryError, setStatusHistoryError] = useState<string | null>(
    null
  );
  const [statusHistoryRefreshFailed, setStatusHistoryRefreshFailed] =
    useState(false);
  const [statusHistoryRetryingRefresh, setStatusHistoryRetryingRefresh] =
    useState(false);
  const statusHistorySeqRef = useRef(0);
  const statusHistoryLoadedForRef = useRef<string | null>(null);

  // Live Owner Account (Account & Access) — independent of details / history
  const [ownerAccount, setOwnerAccount] =
    useState<AdminBusinessOwnerAccount | null>(null);
  const [ownerAccountLoading, setOwnerAccountLoading] = useState(false);
  const [ownerAccountError, setOwnerAccountError] = useState<string | null>(
    null
  );
  const ownerAccountSeqRef = useRef(0);
  const ownerAccountLoadedForRef = useRef<string | null>(null);

  const clearStatusHistory = useCallback(() => {
    statusHistorySeqRef.current += 1;
    statusHistoryLoadedForRef.current = null;
    setStatusHistory([]);
    setStatusHistoryNextToken(null);
    setStatusHistoryLoading(false);
    setStatusHistoryLoadingMore(false);
    setStatusHistoryError(null);
    setStatusHistoryRefreshFailed(false);
    setStatusHistoryRetryingRefresh(false);
  }, []);

  const clearOwnerAccount = useCallback(() => {
    ownerAccountSeqRef.current += 1;
    ownerAccountLoadedForRef.current = null;
    setOwnerAccount(null);
    setOwnerAccountLoading(false);
    setOwnerAccountError(null);
  }, []);

  // Live Agent roster (Associated Agents) — independent of details / history
  const [agentsRoster, setAgentsRoster] = useState<
    AdminBusinessAgentListItem[]
  >([]);
  const [agentsNextToken, setAgentsNextToken] = useState<string | null>(null);
  const [agentsLoading, setAgentsLoading] = useState(false);
  const [agentsLoadingMore, setAgentsLoadingMore] = useState(false);
  const [agentsError, setAgentsError] = useState<string | null>(null);
  const agentsSeqRef = useRef(0);
  const agentsLoadedForRef = useRef<string | null>(null);

  const clearAgentsRoster = useCallback(() => {
    agentsSeqRef.current += 1;
    agentsLoadedForRef.current = null;
    setAgentsRoster([]);
    setAgentsNextToken(null);
    setAgentsLoading(false);
    setAgentsLoadingMore(false);
    setAgentsError(null);
  }, []);

  // Live Shared Wallet summary — independent of details / other tabs
  const [walletSummary, setWalletSummary] =
    useState<GetAdminBusinessWalletSummaryResponse | null>(null);
  const [walletSummaryLoading, setWalletSummaryLoading] = useState(false);
  const [walletSummaryError, setWalletSummaryError] = useState<string | null>(
    null
  );
  const walletSummarySeqRef = useRef(0);
  const walletSummaryLoadedForRef = useRef<string | null>(null);

  const clearWalletSummary = useCallback(() => {
    walletSummarySeqRef.current += 1;
    walletSummaryLoadedForRef.current = null;
    setWalletSummary(null);
    setWalletSummaryLoading(false);
    setWalletSummaryError(null);
  }, []);

  const loadWalletSummary = useCallback(async (businessIdToLoad: string) => {
    const seq = ++walletSummarySeqRef.current;
    walletSummaryLoadedForRef.current = businessIdToLoad;
    setWalletSummaryLoading(true);
    setWalletSummaryError(null);
    try {
      const result = await getAdminBusinessWalletSummary(businessIdToLoad);
      if (seq !== walletSummarySeqRef.current) return false;
      setWalletSummary(result);
      setWalletSummaryError(null);
      return true;
    } catch (err) {
      if (seq !== walletSummarySeqRef.current) return false;
      setWalletSummary(null);
      setWalletSummaryError(mapAdminBusinessesError(err).message);
      return false;
    } finally {
      if (seq === walletSummarySeqRef.current) {
        setWalletSummaryLoading(false);
      }
    }
  }, []);

  const loadOwnerAccount = useCallback(async (businessIdToLoad: string) => {
    const seq = ++ownerAccountSeqRef.current;
    // Mark attempted so the open-tab effect does not retry in a loop on error.
    ownerAccountLoadedForRef.current = businessIdToLoad;
    setOwnerAccountLoading(true);
    setOwnerAccountError(null);
    try {
      const result = await getAdminBusinessOwnerAccount(businessIdToLoad);
      if (seq !== ownerAccountSeqRef.current) return false;
      setOwnerAccount(result.ownerAccount);
      setOwnerAccountError(null);
      return true;
    } catch (err) {
      if (seq !== ownerAccountSeqRef.current) return false;
      const mapped = mapAdminBusinessesError(err);
      setOwnerAccount(null);
      setOwnerAccountError(mapped.message);
      return false;
    } finally {
      if (seq === ownerAccountSeqRef.current) {
        setOwnerAccountLoading(false);
      }
    }
  }, []);

  const loadAgentsFirstPage = useCallback(async (businessIdToLoad: string) => {
    const seq = ++agentsSeqRef.current;
    // Mark attempted so the open-tab effect does not retry in a loop on error.
    agentsLoadedForRef.current = businessIdToLoad;
    setAgentsLoading(true);
    setAgentsError(null);
    try {
      const page = await listAdminBusinessAgents({
        businessId: businessIdToLoad,
      });
      if (seq !== agentsSeqRef.current) return false;
      setAgentsRoster(page.agents);
      setAgentsNextToken(page.nextPageToken);
      setAgentsError(null);
      return true;
    } catch (err) {
      if (seq !== agentsSeqRef.current) return false;
      setAgentsError(mapAdminBusinessesError(err).message);
      return false;
    } finally {
      if (seq === agentsSeqRef.current) {
        setAgentsLoading(false);
      }
    }
  }, []);

  const loadAgentsMore = useCallback(async () => {
    if (!activeId || !agentsNextToken || agentsLoadingMore || agentsLoading) {
      return;
    }
    const seq = agentsSeqRef.current;
    setAgentsLoadingMore(true);
    setAgentsError(null);
    try {
      const page = await listAdminBusinessAgents({
        businessId: activeId,
        pageToken: agentsNextToken,
      });
      if (seq !== agentsSeqRef.current) return;
      setAgentsRoster((prev) =>
        mergeAdminBusinessAgentsById(prev, page.agents)
      );
      setAgentsNextToken(page.nextPageToken);
    } catch (err) {
      if (seq !== agentsSeqRef.current) return;
      // Keep existing rows visible when Load more fails.
      setAgentsError(mapAdminBusinessesError(err).message);
    } finally {
      if (seq === agentsSeqRef.current) {
        setAgentsLoadingMore(false);
      }
    }
  }, [activeId, agentsNextToken, agentsLoadingMore, agentsLoading]);

  const loadStatusHistoryFirstPage = useCallback(
    async (businessIdToLoad: string, opts?: { quiet?: boolean }) => {
      const quiet = opts?.quiet === true;
      const seq = ++statusHistorySeqRef.current;
      // Mark attempted so the open-tab effect does not retry in a loop on error.
      statusHistoryLoadedForRef.current = businessIdToLoad;
      if (!quiet) {
        setStatusHistoryLoading(true);
        setStatusHistoryError(null);
      }
      try {
        const page = await listAdminBusinessStatusHistory({
          businessId: businessIdToLoad,
        });
        if (seq !== statusHistorySeqRef.current) return false;
        setStatusHistory(page.entries);
        setStatusHistoryNextToken(page.nextPageToken);
        setStatusHistoryError(null);
        setStatusHistoryRefreshFailed(false);
        return true;
      } catch (err) {
        if (seq !== statusHistorySeqRef.current) return false;
        if (!quiet) {
          setStatusHistoryError(mapAdminBusinessesError(err).message);
        }
        return false;
      } finally {
        if (!quiet && seq === statusHistorySeqRef.current) {
          setStatusHistoryLoading(false);
        }
      }
    },
    []
  );

  const loadStatusHistoryMore = useCallback(async () => {
    if (
      !activeId ||
      !statusHistoryNextToken ||
      statusHistoryLoadingMore ||
      statusHistoryLoading
    ) {
      return;
    }
    const seq = statusHistorySeqRef.current;
    setStatusHistoryLoadingMore(true);
    setStatusHistoryError(null);
    try {
      const page = await listAdminBusinessStatusHistory({
        businessId: activeId,
        pageToken: statusHistoryNextToken,
      });
      if (seq !== statusHistorySeqRef.current) return;
      setStatusHistory((prev) =>
        mergeAdminBusinessStatusHistoryById(prev, page.entries)
      );
      setStatusHistoryNextToken(page.nextPageToken);
    } catch (err) {
      if (seq !== statusHistorySeqRef.current) return;
      // Keep existing entries visible when Load more fails.
      setStatusHistoryError(mapAdminBusinessesError(err).message);
    } finally {
      if (seq === statusHistorySeqRef.current) {
        setStatusHistoryLoadingMore(false);
      }
    }
  }, [
    activeId,
    statusHistoryNextToken,
    statusHistoryLoadingMore,
    statusHistoryLoading,
  ]);

  const loadLiveBusiness = useCallback(
    async (
      businessIdToLoad: string,
      opts?: { quiet?: boolean; clearFirst?: boolean }
    ) => {
      const quiet = opts?.quiet === true;
      const clearFirst = opts?.clearFirst !== false && !quiet;
      const seq = ++requestSeqRef.current;
      if (clearFirst) {
        setBusiness(undefined);
      }
      if (!quiet) {
        setLoadError(null);
        setIsLoading(true);
      }
      try {
        const result = await getAdminBusiness(businessIdToLoad);
        if (seq !== requestSeqRef.current) return false;
        setBusiness(mapAdminBusinessDetailsToUi(result.business));
        setLoadError(null);
        setRefreshFailedAfterWrite(false);
        return true;
      } catch (err) {
        if (seq !== requestSeqRef.current) return false;
        if (!quiet) {
          setBusiness(undefined);
          setLoadError(mapAdminBusinessesError(err));
        }
        return false;
      } finally {
        if (!quiet && seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    // Clear displayed record whenever the route id or session mode changes.
    setBusiness(undefined);
    setLoadError(null);
    setActiveTab('overview');
    setAdminActionType(null);
    setAdminReason('');
    setIsActionsMenuOpen(false);
    setSelectedAgent(null);
    setSelectedTopUp(null);
    setSelectedActivity(null);
    clearLiveAgentDetails();
    clearStatusHistory();
    clearOwnerAccount();
    clearAgentsRoster();
    clearWalletSummary();

    if (isCheckingAuth) {
      setIsLoading(true);
      return;
    }

    if (!activeId) {
      setIsLoading(false);
      return;
    }

    if (liveDetails) {
      void loadLiveBusiness(activeId);
      return;
    }

    setIsLoading(false);
    const update = () => {
      setBusiness(businessService.getBusinessById(activeId));
    };
    update();
    const unsub = businessService.subscribe(update);
    return () => {
      requestSeqRef.current += 1;
      statusHistorySeqRef.current += 1;
      ownerAccountSeqRef.current += 1;
      agentsSeqRef.current += 1;
      liveAgentDetailsSeqRef.current += 1;
      walletSummarySeqRef.current += 1;
      unsub();
    };
  }, [
    activeId,
    liveDetails,
    loadLiveBusiness,
    currentUser?.uid,
    isCheckingAuth,
    clearStatusHistory,
    clearOwnerAccount,
    clearAgentsRoster,
    clearLiveAgentDetails,
    clearWalletSummary,
  ]);

  // Load Status History when Account & Access opens for a live Super Admin session.
  useEffect(() => {
    if (!liveDetails || activeTab !== 'account' || !activeId || !business) {
      return;
    }
    if (statusHistoryLoadedForRef.current === activeId) {
      return;
    }
    void loadStatusHistoryFirstPage(activeId);
  }, [
    liveDetails,
    activeTab,
    activeId,
    business,
    loadStatusHistoryFirstPage,
  ]);

  // Load Owner Account independently when Account & Access opens (route TB-BIZ id).
  useEffect(() => {
    if (!liveDetails || activeTab !== 'account' || !activeId) {
      return;
    }
    if (ownerAccountLoadedForRef.current === activeId) {
      return;
    }
    void loadOwnerAccount(activeId);
  }, [liveDetails, activeTab, activeId, loadOwnerAccount]);

  // Load Agent roster when Associated Agents opens for a live Super Admin session.
  useEffect(() => {
    if (!liveDetails || activeTab !== 'agents' || !activeId) {
      return;
    }
    if (agentsLoadedForRef.current === activeId) {
      return;
    }
    void loadAgentsFirstPage(activeId);
  }, [liveDetails, activeTab, activeId, loadAgentsFirstPage]);

  // Load Shared Wallet summary when Wallet opens (route TB-BIZ id).
  useEffect(() => {
    if (!liveDetails || activeTab !== 'wallet' || !activeId) {
      return;
    }
    if (walletSummaryLoadedForRef.current === activeId) {
      return;
    }
    void loadWalletSummary(activeId);
  }, [liveDetails, activeTab, activeId, loadWalletSummary]);

  // Fetch View Agent Info details only when the live modal opens / selection changes.
  useEffect(() => {
    if (!liveDetails || !selectedLiveAgent || !activeId) {
      return;
    }
    void loadLiveAgentDetails(activeId, selectedLiveAgent.agentId);
  }, [
    liveDetails,
    selectedLiveAgent,
    activeId,
    loadLiveAgentDetails,
  ]);

  const handleBack = () => {
    // Preserve any state passed in from the list view (filters, sorting, pagination)
    if (location.state && (location.state as any).from) {
      navigate((location.state as any).from, { state: location.state });
    } else {
      navigate('/super-admin/people/businesses', { state: location.state });
    }
  };

  const openStatusAction = (type: 'suspend' | 'activate') => {
    if (!business) return;
    if (business.status !== 'Active' && business.status !== 'Suspended') return;
    setAdminActionType(type);
    setExpectedStatusForAction(business.status);
    setAdminReason('');
    setActionErrorMsg(null);
    setIsActionsMenuOpen(false);
  };

  const handleExecuteAdminAction = async () => {
    if (!business || !adminActionType || isStatusActionPending) return;

    if (adminActionType === 'reset-password') {
      if (liveDetails) return;
      businessService.resetOwnerPassword(business.id, adminReason);
      setActionSuccessMsg(
        'Temporary password flag set. Business Owner must reset credentials on next sign-in.'
      );
      setAdminActionType(null);
      setAdminReason('');
      setIsActionsMenuOpen(false);
      setTimeout(() => setActionSuccessMsg(null), 5000);
      return;
    }

    if (!isValidAdminBusinessStatusReason(adminReason)) {
      setActionErrorMsg('Enter a reason between 1 and 500 characters.');
      return;
    }

    if (!liveDetails) {
      if (adminActionType === 'suspend') {
        businessService.updateBusinessStatus(
          business.id,
          'Suspended',
          adminReason
        );
        setActionSuccessMsg('Business account has been suspended.');
      } else {
        businessService.updateBusinessStatus(business.id, 'Active', adminReason);
        setActionSuccessMsg('Business account has been activated.');
      }
      setBusiness(businessService.getBusinessById(business.id));
      setAdminActionType(null);
      setAdminReason('');
      setExpectedStatusForAction(null);
      setIsActionsMenuOpen(false);
      setTimeout(() => setActionSuccessMsg(null), 5000);
      return;
    }

    const expectedStatus = expectedStatusForAction;
    if (!expectedStatus) {
      setActionErrorMsg('Business status must be Active or Suspended.');
      return;
    }

    const targetStatus =
      adminActionType === 'suspend' ? ('Suspended' as const) : ('Active' as const);

    if (!tryBeginStatusActionInFlight(statusActionInFlightRef)) return;

    const keyAtStart = sessionKeyRef.current;
    setIsStatusActionPending(true);
    setActionErrorMsg(null);
    try {
      const result = await updateAdminBusinessStatusWithReconcile({
        businessId: business.id,
        status: targetStatus,
        expectedStatus,
        reason: adminReason,
      });
      if (keyAtStart !== sessionKeyRef.current) return;

      if (result.ok === false) {
        const failed = result;
        if (isStaleBusinessStatusError(failed.error) || failed.needsRefresh) {
          await loadLiveBusiness(business.id, {
            quiet: true,
            clearFirst: false,
          });
          if (keyAtStart !== sessionKeyRef.current) return;
          setAdminActionType(null);
          setAdminReason('');
          setExpectedStatusForAction(null);
          setActionErrorMsg(null);
          setActionSuccessMsg(
            isStaleBusinessStatusError(failed.error)
              ? 'Business status changed. Details were refreshed — open the action again to confirm with the current status.'
              : failed.error.message ||
                'Details were refreshed — review status before retrying.'
          );
          setTimeout(() => setActionSuccessMsg(null), 7000);
        } else {
          setActionErrorMsg(failed.error.message);
        }
        return;
      }

      setBusiness((prev) =>
        applyAdminBusinessListItemToUi(prev, result.business)
      );
      const refreshed = await loadLiveBusiness(business.id, {
        quiet: true,
        clearFirst: false,
      });
      if (keyAtStart !== sessionKeyRef.current) return;
      if (activeTab === 'account') {
        const historyOk = await loadStatusHistoryFirstPage(business.id, {
          quiet: true,
        });
        if (keyAtStart !== sessionKeyRef.current) return;
        if (!historyOk) {
          setStatusHistoryRefreshFailed(true);
        }
      } else {
        // Force reload when Account & Access is opened next.
        statusHistoryLoadedForRef.current = null;
      }
      setAdminActionType(null);
      setAdminReason('');
      setExpectedStatusForAction(null);
      setIsActionsMenuOpen(false);
      if (!refreshed) {
        setRefreshFailedAfterWrite(true);
        setActionSuccessMsg(
          result.updated
            ? 'Status updated. Details refresh failed — use Retry refresh.'
            : 'Status already applied. Details refresh failed — use Retry refresh.'
        );
      } else {
        setActionSuccessMsg(
          targetStatus === 'Suspended'
            ? result.updated
              ? 'Business account has been suspended.'
              : result.reconciled
                ? 'Status change confirmed after refresh — business was already suspended.'
                : 'Business was already suspended (retry accepted).'
            : result.updated
              ? 'Business account has been reactivated.'
              : result.reconciled
                ? 'Status change confirmed after refresh — business was already active.'
                : 'Business was already active (retry accepted).'
        );
      }
      setTimeout(() => setActionSuccessMsg(null), 6000);
    } finally {
      releaseStatusActionInFlight(statusActionInFlightRef);
      if (keyAtStart === sessionKeyRef.current) {
        setIsStatusActionPending(false);
      }
    }
  };

  const handleRetryRefreshAfterWrite = async () => {
    if (!business) return;
    setIsRetryRefreshing(true);
    try {
      const ok = await loadLiveBusiness(business.id, {
        quiet: true,
        clearFirst: false,
      });
      if (ok) setRefreshFailedAfterWrite(false);
    } finally {
      setIsRetryRefreshing(false);
    }
  };

  if (isCheckingAuth || (liveDetails && isLoading) || (isLoading && !business && !loadError)) {
    return (
      <div className="w-full min-h-[600px] flex flex-col items-center justify-center p-8 bg-[#F8FAFC]">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center shadow-sm">
          <Loader2
            size={28}
            className="mx-auto mb-4 text-[#0D93AA] animate-spin"
          />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Loading business</h2>
          <p className="text-sm text-gray-600">
            {isCheckingAuth
              ? 'Confirming Super Admin session…'
              : (
                <>
                  Fetching details for{' '}
                  <span className="font-mono font-semibold text-gray-800">
                    {activeId}
                  </span>
                  …
                </>
              )}
          </p>
        </div>
      </div>
    );
  }

  if (liveDetails && loadError && loadError.kind !== 'not_found') {
    return (
      <div className="w-full min-h-[600px] flex flex-col items-center justify-center p-8 bg-[#F8FAFC]">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center shadow-sm">
          <div className="w-14 h-14 bg-amber-50 text-amber-700 rounded-full flex items-center justify-center mx-auto mb-4 border border-amber-100">
            <AlertTriangle size={28} />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Unable to load business</h2>
          <p className="text-sm text-gray-600 mb-6">{loadError.message}</p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void loadLiveBusiness(activeId)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0D93AA] text-white text-sm font-semibold rounded-xl hover:bg-[#0B7D91] transition-colors cursor-pointer w-full"
            >
              <RefreshCw size={16} />
              Retry
            </button>
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white text-slate-700 border border-slate-200 text-sm font-semibold rounded-xl hover:bg-slate-50 transition-colors cursor-pointer w-full"
            >
              <ArrowLeft size={16} />
              Back to Businesses
            </button>
          </div>
        </div>
      </div>
    );
  }

  // If business is not found
  if (!business) {
    return (
      <div className="w-full min-h-[600px] flex flex-col items-center justify-center p-8 bg-[#F8FAFC]">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center shadow-sm">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-rose-100">
            <Building2 size={28} />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Business Not Found</h2>
          <p className="text-sm text-gray-600 mb-6">
            The business with ID{' '}
            <span className="font-mono font-semibold text-gray-800">{activeId}</span>{' '}
            could not be located in the system records.
            {liveDetails && loadError?.kind === 'not_found'
              ? ` ${loadError.message}`
              : ''}
          </p>
          <div className="flex flex-col gap-2">
            {liveDetails ? (
              <button
                type="button"
                onClick={() => void loadLiveBusiness(activeId)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0D93AA] text-white text-sm font-semibold rounded-xl hover:bg-[#0B7D91] transition-colors cursor-pointer w-full"
              >
                <RefreshCw size={16} />
                Retry
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleBack}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl transition-colors cursor-pointer w-full ${
                liveDetails
                  ? 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                  : 'bg-[#0D93AA] text-white hover:bg-[#0B7D91]'
              }`}
            >
              <ArrowLeft size={16} />
              Back to Businesses
            </button>
          </div>
        </div>
      </div>
    );
  }

  const statusBadgeColor =
    business.status === 'Active'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : business.status === 'Pending'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-rose-50 text-rose-700 border-rose-200';

  return (
    <div className="w-full min-h-screen bg-[#F8FAFC] pb-16">
      {/* Toast Alert */}
      {actionSuccessMsg && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium border border-emerald-700 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 size={18} className="text-emerald-300" />
          <span>{actionSuccessMsg}</span>
          <button
            onClick={() => setActionSuccessMsg(null)}
            className="ml-2 text-emerald-300 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Main Page Container: Full Available Width */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6">
        
        {/* Navigation Bar: Back button */}
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#0D93AA] transition-colors cursor-pointer py-1.5 px-2 -ml-2 rounded-lg hover:bg-slate-100"
          >
            <ArrowLeft size={16} />
            <span>Back to Businesses</span>
          </button>
        </div>

        {/* Business Header Banner Card */}
        <div className="bg-white border border-gray-200/90 rounded-2xl p-5 sm:p-6 shadow-sm mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            
            {/* Left: Identity & Badges */}
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#0D93AA]/10 text-[#0D93AA] font-bold text-xl flex items-center justify-center shrink-0 border border-[#0D93AA]/25 shadow-inner">
                {business.logoInitials}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#102025] tracking-tight">
                    {business.name}
                  </h1>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 text-xs font-bold rounded-full border ${statusBadgeColor}`}
                  >
                    {business.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs sm:text-sm text-slate-500 mt-1">
                  <span className="font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-semibold text-xs">
                    {business.id}
                  </span>
                  <span>•</span>
                  <span>
                    PACRA:{' '}
                    {liveDisplayText(business.registrationNumber, liveDetails)}
                  </span>
                  <span>•</span>
                  <span>Registered: {business.registeredDate}</span>
                </div>
              </div>
            </div>

            {/* Right: Account Actions — Suspend/Reactivate on live; password reset demo-only */}
            <div className="relative self-start md:self-center shrink-0 flex items-center gap-2">
              {refreshFailedAfterWrite ? (
                <button
                  type="button"
                  onClick={() => void handleRetryRefreshAfterWrite()}
                  disabled={isRetryRefreshing}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                >
                  {isRetryRefreshing ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <RefreshCw size={13} />
                  )}
                  Retry refresh
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setIsActionsMenuOpen((prev) => !prev)}
                disabled={isStatusActionPending}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
              >
                <span>Account Actions</span>
                <MoreVertical size={16} className="text-slate-500" />
              </button>

              {isActionsMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setIsActionsMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-xl z-30 py-1.5 text-xs sm:text-sm divide-y divide-slate-100">
                    {!liveDetails ? (
                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsActionsMenuOpen(false);
                            setAdminActionType('reset-password');
                            setAdminReason('');
                            setActionErrorMsg(null);
                          }}
                          className="w-full text-left px-4 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <KeyRound size={15} className="text-amber-600" />
                          <span>Reset Owner Password</span>
                        </button>
                      </div>
                    ) : null}
                    <div className="py-1">
                      {business.status === 'Active' ? (
                        <button
                          type="button"
                          onClick={() => openStatusAction('suspend')}
                          className="w-full text-left px-4 py-2 text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer font-medium"
                        >
                          <AlertTriangle size={15} className="text-rose-600" />
                          <span>Suspend Business</span>
                        </button>
                      ) : business.status === 'Suspended' ? (
                        <button
                          type="button"
                          onClick={() => openStatusAction('activate')}
                          className="w-full text-left px-4 py-2 text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer font-medium"
                        >
                          <CheckCircle2 size={15} className="text-emerald-600" />
                          <span>Reactivate Business</span>
                        </button>
                      ) : (
                        <div className="px-4 py-2 text-slate-400 flex items-center gap-2">
                          <Lock size={15} />
                          <span>Status actions unavailable</span>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Full-width Horizontal Tabs */}
          <div className="mt-6 pt-2 border-t border-slate-100 flex items-center gap-1 sm:gap-2 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-[#0D93AA] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Overview
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('agents')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'agents'
                  ? 'bg-[#0D93AA] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <span>Associated Agents</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  activeTab === 'agents'
                    ? 'bg-white/25 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {liveDetails ? '—' : business.associatedAgents}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'wallet'
                  ? 'bg-[#0D93AA] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Shared Wallet
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('topups')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'topups'
                  ? 'bg-[#0D93AA] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <span>Wallet Top-Ups</span>
              {business.pendingTopUps > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-amber-500 text-white">
                  {business.pendingTopUps}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('activity')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'activity'
                  ? 'bg-[#0D93AA] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Activity
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'account'
                  ? 'bg-[#0D93AA] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Account & Access
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* TAB 1: OVERVIEW TAB                                       */}
        {/* ========================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Top Compact KPI Cards (Exact Values Matching List) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Associated Agents
                </div>
                <div className="text-xl font-extrabold text-slate-900">
                  {liveDisplayMetric(business.associatedAgents, liveDetails)}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Agents Online
                </div>
                <div className="text-xl font-extrabold text-emerald-600">
                  {liveDisplayMetric(business.agentsOnline, liveDetails)}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Shared Wallet
                </div>
                <div className="text-base sm:text-lg font-mono font-extrabold text-slate-900 truncate">
                  {liveDetails
                    ? 'Unavailable'
                    : formatZMW(business.sharedWalletBalance)}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Available Balance
                </div>
                <div className="text-base sm:text-lg font-mono font-extrabold text-emerald-700 truncate">
                  {liveDetails
                    ? 'Unavailable'
                    : formatZMW(business.availableBalance)}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Reserved Funds
                </div>
                <div className="text-base sm:text-lg font-mono font-extrabold text-amber-700 truncate">
                  {liveDetails
                    ? 'Unavailable'
                    : formatZMW(business.reservedFunds)}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Pending Top-Ups
                </div>
                <div className="text-xl font-extrabold text-amber-600">
                  {liveDisplayMetric(business.pendingTopUps, liveDetails)}
                </div>
              </div>
            </div>

            {/* Responsive Main Information Cards (Two-Column Layout) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Business Information Card */}
              <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm">
                <div className="flex items-center gap-2.5 pb-4 border-b border-gray-100 mb-4">
                  <Building2 size={18} className="text-[#0D93AA]" />
                  <h3 className="font-bold text-base text-gray-900">Business Information</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">Business Name</span>
                    <span className="font-semibold text-gray-900">{business.name}</span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">Business ID</span>
                    <span className="font-mono font-semibold text-gray-900">{business.id}</span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">Business Type</span>
                    <span className="font-semibold text-gray-900">
                      {liveDisplayText(business.businessType, liveDetails)}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">PACRA Registration</span>
                    <span className="font-mono font-semibold text-gray-900">
                      {liveDisplayText(business.registrationNumber, liveDetails)}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">Registration Date</span>
                    <span className="font-semibold text-gray-900">{business.registeredDate}</span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">Account Status</span>
                    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-bold rounded ${statusBadgeColor}`}>
                      {business.status}
                    </span>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="text-slate-500 block text-xs mb-0.5">Street Address</span>
                    <span className="font-semibold text-gray-900">
                      {liveDisplayText(business.streetAddress, liveDetails)}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">City</span>
                    <span className="font-semibold text-gray-900">
                      {liveDisplayText(business.city, liveDetails)}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">Province</span>
                    <span className="font-semibold text-gray-900">
                      {liveDisplayText(business.province, liveDetails)}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">Country</span>
                    <span className="font-semibold text-gray-900">{business.country}</span>
                  </div>

                  <div>
                    <span className="text-slate-500 block text-xs mb-0.5">Operating Currency</span>
                    <span className="font-semibold text-gray-900">{business.operatingCurrency}</span>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="text-slate-500 block text-xs mb-0.5">Time Zone</span>
                    <span className="font-semibold text-gray-900">{business.timeZone}</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Business Owner & Operational Summary */}
              <div className="space-y-6">
                
                {/* Business Owner Card */}
                <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm">
                  <div className="flex items-center gap-2.5 pb-4 border-b border-gray-100 mb-4">
                    <User size={18} className="text-[#0D93AA]" />
                    <h3 className="font-bold text-base text-gray-900">Business Owner</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                    <div>
                      <span className="text-slate-500 block text-xs mb-0.5">Owner Full Name</span>
                      <span className="font-semibold text-gray-900">
                        {liveDisplayText(
                          business.ownerName === 'Unavailable'
                            ? ''
                            : business.ownerName,
                          liveDetails
                        )}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-xs mb-0.5">Business Owner ID</span>
                      <span className="font-mono font-semibold text-gray-900">
                        {liveDisplayText(business.ownerId, liveDetails)}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-xs mb-0.5">Mobile Number (Protected)</span>
                      <span className="font-mono font-semibold text-gray-900">
                        {liveDisplayText(business.ownerPhoneMasked, liveDetails)}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-xs mb-0.5">Username</span>
                      <span className="font-mono font-semibold text-gray-900">
                        {liveDisplayText(business.ownerUsername, liveDetails)}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-xs mb-0.5">Owner Account Status</span>
                      {liveDetails ? (
                        <span className="font-semibold text-gray-900">Unavailable</span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {business.ownerAccountStatus}
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="text-slate-500 block text-xs mb-0.5">Last Successful Sign-In</span>
                      <span className="font-semibold text-gray-900">
                        {liveDisplayText(business.lastSignIn, liveDetails)}
                      </span>
                    </div>

                    <div className="sm:col-span-2">
                      <span className="text-slate-500 block text-xs mb-0.5">First-Login Password Status</span>
                      <span className="font-semibold text-gray-800">
                        {liveDisplayText(
                          business.firstLoginPasswordChangeStatus,
                          liveDetails
                        )}
                      </span>
                    </div>
                    {liveDetails && business.ownerEmail ? (
                      <div className="sm:col-span-2">
                        <span className="text-slate-500 block text-xs mb-0.5">Owner Email</span>
                        <span className="font-semibold text-gray-900">{business.ownerEmail}</span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Operational Summary Card */}
                <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm">
                  <div className="flex items-center gap-2.5 pb-4 border-b border-gray-100 mb-4">
                    <Activity size={18} className="text-[#0D93AA]" />
                    <h3 className="font-bold text-base text-gray-900">Operational Summary</h3>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-500 block text-[11px] font-bold uppercase">Total Agents</span>
                      <span className="text-base font-bold text-gray-900">
                        {liveDisplayMetric(business.associatedAgents, liveDetails)}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-500 block text-[11px] font-bold uppercase">Online</span>
                      <span className="text-base font-bold text-emerald-600">
                        {liveDisplayMetric(business.agentsOnline, liveDetails)}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-500 block text-[11px] font-bold uppercase">Offline</span>
                      <span className="text-base font-bold text-slate-600">
                        {liveDisplayMetric(business.agentsOffline, liveDetails)}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-500 block text-[11px] font-bold uppercase">Assigned</span>
                      <span className="text-base font-bold text-blue-600">
                        {liveDisplayMetric(business.agentsAssigned, liveDetails)}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-500 block text-[11px] font-bold uppercase">Available</span>
                      <span className="text-base font-bold text-emerald-600">
                        {liveDisplayMetric(business.agentsAvailable, liveDetails)}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-500 block text-[11px] font-bold uppercase">Last Activity</span>
                      <span className="text-xs font-semibold text-gray-900 truncate block mt-0.5">
                        {liveDisplayText(business.lastActivity, liveDetails)}
                      </span>
                    </div>
                  </div>
                  {liveDetails && business.proposedAgentsCount != null ? (
                    <p className="text-[11px] text-slate-500 mt-3">
                      Onboarding proposed agents:{' '}
                      <span className="font-semibold text-slate-700">
                        {business.proposedAgentsCount}
                      </span>{' '}
                      (not a live roster count).
                    </p>
                  ) : null}
                </div>

              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: ASSOCIATED AGENTS TAB                              */}
        {/* ========================================================= */}
        {activeTab === 'agents' && (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-base text-gray-900">
                  Associated Agents
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {liveDetails
                    ? `Agent roster for ${business.name}. Staff status is separate from Business status.`
                    : `Contextual agency workforce operating under ${business.name}.`}
                </p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
                {liveDetails
                  ? `Agents loaded: ${agentsRoster.length}`
                  : `${business.associatedAgents} Registered`}
              </span>
            </div>

            {liveDetails ? (
              agentsLoading ? (
                <div className="p-12 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
                  <Loader2
                    size={22}
                    className="animate-spin text-[#0D93AA]"
                  />
                  Loading agent roster…
                </div>
              ) : agentsError && agentsRoster.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-red-700">{agentsError}</p>
                  <button
                    type="button"
                    onClick={() => void loadAgentsFirstPage(activeId)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0D93AA] hover:bg-[#0B7D91] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <RefreshCw size={13} />
                    Retry
                  </button>
                </div>
              ) : agentsRoster.length === 0 ? (
                <div className="p-12 text-center text-slate-500 text-sm">
                  No agents currently associated with this business account.
                </div>
              ) : (
                <div className="space-y-0">
                  {agentsError ? (
                    <div className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-2.5 py-2">
                      <span>{agentsError}</span>
                      <button
                        type="button"
                        onClick={() =>
                          agentsNextToken
                            ? void loadAgentsMore()
                            : void loadAgentsFirstPage(activeId)
                        }
                        className="font-semibold underline cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  ) : null}

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-slate-50/80 text-slate-600 border-b border-gray-100 font-semibold text-[11px] uppercase tracking-wider">
                        <tr>
                          <th className="py-3 px-4">Agent</th>
                          <th className="py-3 px-4">Agent ID</th>
                          <th className="py-3 px-4">Staff Status</th>
                          <th className="py-3 px-4">Store / Booth</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {agentsRoster.map((agt) => {
                          const statusColor =
                            agt.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : agt.status === 'Suspended'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200';
                          const initials = agt.displayName
                            .split(' ')
                            .filter(Boolean)
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2);
                          return (
                            <tr
                              key={agt.agentId}
                              className="hover:bg-slate-50/70 transition-colors"
                            >
                              <td className="py-3.5 px-4 font-semibold text-gray-900">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center">
                                    {initials || '?'}
                                  </div>
                                  <span>{agt.displayName}</span>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-slate-600 font-medium">
                                {agt.agentId}
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 text-xs font-bold rounded-full border ${statusColor}`}
                                >
                                  {agt.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-slate-700 text-xs">
                                {formatAdminBusinessAgentAssignment(
                                  agt.storeId,
                                  agt.boothId
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => openLiveAgentInfo(agt)}
                                  className="px-3 py-1.5 text-xs font-semibold text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA]/20 rounded-lg transition-colors cursor-pointer"
                                >
                                  View Agent Info
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {agentsNextToken ? (
                    <div className="p-4 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => void loadAgentsMore()}
                        disabled={agentsLoadingMore}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0D93AA] border border-[#0D93AA]/30 bg-white rounded-lg hover:bg-[#0D93AA]/5 disabled:opacity-50 cursor-pointer"
                      >
                        {agentsLoadingMore ? (
                          <>
                            <Loader2 size={13} className="animate-spin" />
                            Loading…
                          </>
                        ) : (
                          'Load more'
                        )}
                      </button>
                    </div>
                  ) : null}
                </div>
              )
            ) : business.contextualAgents.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm">
                No agents currently associated with this business account.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50/80 text-slate-600 border-b border-gray-100 font-semibold text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Agent</th>
                      <th className="py-3 px-4">Agent ID</th>
                      <th className="py-3 px-4">Masked Mobile</th>
                      <th className="py-3 px-4">Availability</th>
                      <th className="py-3 px-4">Assignment State</th>
                      <th className="py-3 px-4">Last Activity</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {business.contextualAgents.map((agt) => {
                      const availColor =
                        agt.availability === 'Available'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : agt.availability === 'Assigned'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200';

                      return (
                        <tr
                          key={agt.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-semibold text-gray-900">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center">
                                {agt.name
                                  .split(' ')
                                  .map((n) => n[0])
                                  .join('')}
                              </div>
                              <span>{agt.name}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-600 font-medium">
                            {agt.id}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-600">
                            {agt.phoneMasked}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 text-xs font-bold rounded-full border ${availColor}`}
                            >
                              {agt.availability}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-700">
                            {agt.assignment || 'Unassigned'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 text-xs">
                            {agt.lastActivity}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedAgent(agt)}
                              className="px-3 py-1.5 text-xs font-semibold text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA]/20 rounded-lg transition-colors cursor-pointer"
                            >
                              View Agent Info
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: SHARED WALLET TAB                                  */}
        {/* ========================================================= */}
        {activeTab === 'wallet' && (
          <div className="space-y-6">
            {liveDetails ? (
              <>
                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h3 className="font-bold text-base text-gray-900">
                        Shared Wallet Summary
                      </h3>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                        Business Status
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full border ${statusBadgeColor}`}
                      >
                        {walletSummary?.businessStatus || business.status}
                      </span>
                    </div>
                  </div>

                  {walletSummaryLoading ? (
                    <div className="py-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
                      <Loader2
                        size={22}
                        className="animate-spin text-[#0D93AA]"
                      />
                      Loading wallet summary…
                    </div>
                  ) : walletSummaryError ||
                    walletSummary?.walletProvisioningState ===
                      'unavailable' ? (
                    <div className="py-8 text-center space-y-3">
                      <p className="text-sm text-red-700">
                        {walletSummaryError ||
                          'Wallet summary is unavailable for this Business.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadWalletSummary(activeId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0D93AA] hover:bg-[#0B7D91] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <RefreshCw size={13} />
                        Retry wallet summary
                      </button>
                    </div>
                  ) : walletSummary?.walletProvisioningState ===
                    'not_provisioned' ? (
                    <div className="py-8 px-4 rounded-xl border border-slate-200 bg-slate-50 text-center">
                      <p className="text-sm font-semibold text-gray-900">
                        Wallet not provisioned
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        No shared wallet balances are available for this
                        Business yet.
                      </p>
                    </div>
                  ) : walletSummary?.walletProvisioningState ===
                      'provisioned' &&
                    walletSummary.wallet ? (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                            Shared Wallet Balance
                          </span>
                          <Wallet size={18} className="text-[#0D93AA]" />
                        </div>
                        <div className="text-2xl font-mono font-extrabold text-slate-900">
                          {formatAdminBusinessWalletNgweeAsZmw(
                            walletSummary.wallet.settledBalanceNgwee
                          )}
                        </div>
                      </div>

                      <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                            Available Balance
                          </span>
                          <ArrowDownLeft
                            size={18}
                            className="text-emerald-600"
                          />
                        </div>
                        <div className="text-2xl font-mono font-extrabold text-emerald-700">
                          {formatAdminBusinessWalletNgweeAsZmw(
                            walletSummary.wallet.availableBalanceNgwee
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-2">
                          <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400 block mb-0.5">
                            Last Wallet Activity
                          </span>
                          <span className="font-medium text-slate-700">
                            {formatAdminBusinessWalletLastActivityAt(
                              walletSummary.wallet.lastWalletActivityAt
                            ) || 'No wallet activity recorded'}
                          </span>
                        </div>
                      </div>

                      <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                            Reserved Funds
                          </span>
                          <Lock size={18} className="text-amber-600" />
                        </div>
                        <div className="text-2xl font-mono font-extrabold text-amber-700">
                          {formatAdminBusinessWalletNgweeAsZmw(
                            walletSummary.wallet.heldBalanceNgwee
                          )}
                        </div>
                        <div className="text-xs text-slate-400 mt-2 font-mono text-[11px]">
                          Available + Reserved = Shared
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {walletSummary?.walletProvisioningState === 'provisioned' &&
                walletSummary.wallet &&
                walletSummary.businessStatus === 'Active' ? (
                  <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-base text-gray-900">
                        Manual business wallet credit
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Available when the secure credit service is activated.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled
                      title="Manual business wallet credit is not yet available"
                      className="px-4 py-2 rounded-lg bg-slate-100 text-slate-500 text-sm font-semibold cursor-not-allowed"
                    >
                      Credit wallet
                    </button>
                  </div>
                ) : null}

                <div className="bg-white border border-amber-100 rounded-2xl p-5 text-sm text-amber-900 bg-amber-50/60">
                  Recent ledger entries are not available from
                  getAdminBusinessWalletSummary yet.
                </div>
              </>
            ) : (
              <>
                {/* Top Balance Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Shared Wallet Balance
                      </span>
                      <Wallet size={18} className="text-[#0D93AA]" />
                    </div>
                    <div className="text-2xl font-mono font-extrabold text-slate-900">
                      {formatZMW(business.sharedWalletBalance)}
                    </div>
                    <div className="text-xs text-slate-400 mt-2 flex items-center justify-between">
                      <span>Status:</span>
                      <span className="font-semibold text-emerald-600">
                        {business.walletState}
                      </span>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Available Balance
                      </span>
                      <ArrowDownLeft size={18} className="text-emerald-600" />
                    </div>
                    <div className="text-2xl font-mono font-extrabold text-emerald-700">
                      {formatZMW(business.availableBalance)}
                    </div>
                    <div className="text-xs text-slate-400 mt-2 flex items-center justify-between">
                      <span>Last Wallet Activity:</span>
                      <span className="font-medium text-slate-600">
                        {business.lastWalletActivity}
                      </span>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Reserved Funds
                      </span>
                      <Lock size={18} className="text-amber-600" />
                    </div>
                    <div className="text-2xl font-mono font-extrabold text-amber-700">
                      {formatZMW(business.reservedFunds)}
                    </div>
                    <div className="text-xs text-slate-400 mt-2 flex items-center justify-between">
                      <span>Formula verified:</span>
                      <span className="font-mono text-[11px] text-slate-600">
                        Available + Reserved = Total
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recent Ledger Entries */}
                <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-base text-gray-900">
                        Recent Ledger Entries
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Immutable financial transaction ledger for{' '}
                        {business.name}.
                      </p>
                    </div>
                  </div>

                  {business.recentLedgerEntries.length === 0 ? (
                    <div className="p-12 text-center text-slate-500 text-sm">
                      No ledger entries recorded for this wallet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-slate-50/80 text-slate-600 border-b border-gray-100 font-semibold text-[11px] uppercase tracking-wider">
                          <tr>
                            <th className="py-3 px-4">Date & Time</th>
                            <th className="py-3 px-4">Reference</th>
                            <th className="py-3 px-4">Transaction Type</th>
                            <th className="py-3 px-4 text-left amount-heading">
                              Amount (ZMW)
                            </th>
                            <th className="py-3 px-4 text-left amount-heading">
                              Running Balance (ZMW)
                            </th>
                            <th className="py-3 px-4 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {business.recentLedgerEntries.map((led) => {
                            const isPositive = led.amount > 0;
                            return (
                              <tr
                                key={led.id}
                                className="hover:bg-slate-50/70 transition-colors"
                              >
                                <td className="py-3.5 px-4 font-medium text-slate-600">
                                  {led.timestamp}
                                </td>
                                <td className="py-3.5 px-4 font-mono font-semibold text-slate-800">
                                  {led.reference}
                                </td>
                                <td className="py-3.5 px-4 font-semibold text-gray-900">
                                  {led.transactionType}
                                </td>
                                <td
                                  className={`py-3.5 px-4 text-left font-mono font-bold amount-cell ${
                                    isPositive
                                      ? 'text-emerald-600'
                                      : 'text-slate-800'
                                  }`}
                                >
                                  {isPositive
                                    ? `+${formatZmwListingAmount(led.amount)}`
                                    : formatZmwListingAmount(led.amount)}
                                </td>
                                <td className="py-3.5 px-4 text-left font-mono font-semibold text-slate-800 amount-cell">
                                  {formatZmwListingAmount(led.runningBalance)}
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {led.status}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: WALLET TOP-UPS TAB                                 */}
        {/* ========================================================= */}
        {activeTab === 'topups' && (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-gray-900">Agent Wallet Top-Up Requests</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Top-up requests submitted by registered agents for this business.
                </p>
              </div>
              <div className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                {liveDetails
                  ? 'Unavailable'
                  : `${business.pendingTopUps} Pending Review`}
              </div>
            </div>

            {liveDetails ? (
              <div className="p-8 text-sm text-amber-900 bg-amber-50/60 border-t border-amber-100">
                Agent wallet top-up requests are not available from the live
                Business APIs yet.
              </div>
            ) : (business.walletTopUpsList ?? []).length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm">
                No wallet top-up requests on record.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50/80 text-slate-600 border-b border-gray-100 font-semibold text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">Requesting Agent</th>
                      <th className="py-3 px-4">Submitted</th>
                      <th className="py-3 px-4">Updated</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {(business.walletTopUpsList ?? []).map((top) => {
                      const isPending = top.status === 'Pending Review';
                      return (
                        <tr key={top.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                            {top.reference}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-gray-900">{top.agentName}</div>
                            <div className="text-[11px] font-mono text-slate-400">{top.agentId}</div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 text-xs">
                            {top.submittedAt}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 text-xs">
                            {top.updatedAt}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 text-xs font-bold rounded-full border ${
                                isPending
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {top.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedTopUp(top)}
                              className="px-3 py-1.5 text-xs font-semibold text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA]/20 rounded-lg transition-colors cursor-pointer"
                            >
                              {isPending ? 'Review Request' : 'View Request'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: ACTIVITY TAB                                       */}
        {/* ========================================================= */}
        {activeTab === 'activity' && (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-gray-900">Activity Log</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Audited events and operational actions recorded for {business.name}.
                </p>
              </div>
            </div>

            {liveDetails ? (
              <div className="p-8 text-sm text-amber-900 bg-amber-50/60 border-t border-amber-100 space-y-2">
                <p>
                  A general activity log is not available from the live Business
                  Directory APIs yet.
                </p>
                <p className="text-xs text-amber-800/90">
                  Suspend and Reactivate history is on the Account &amp; Access
                  tab (Status History).
                </p>
              </div>
            ) : (business.activityLogs ?? []).length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm">
                No activity records available for this business.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50/80 text-slate-600 border-b border-gray-100 font-semibold text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Activity Reference</th>
                      <th className="py-3 px-4">Activity Type</th>
                      <th className="py-3 px-4">Acting Actor</th>
                      <th className="py-3 px-4">Date & Time</th>
                      <th className="py-3 px-4">Result</th>
                      <th className="py-3 px-4">Related Record</th>
                      <th className="py-3 px-4 text-right">View Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {(business.activityLogs ?? []).map((act) => (
                      <tr key={act.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          {act.reference}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-gray-900">
                          {act.activityType}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {act.actor}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 text-xs">
                          {act.timestamp}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {act.result}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-500 text-xs">
                          {act.relatedRecord}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedActivity(act)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA]/20 rounded-lg transition-colors cursor-pointer"
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 6: ACCOUNT & ACCESS TAB                               */}
        {/* ========================================================= */}
        {activeTab === 'account' && (
          <div className="space-y-6">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm">
              <div className="flex items-center gap-2.5 pb-4 border-b border-gray-100 mb-6">
                <Shield size={20} className="text-[#0D93AA]" />
                <div>
                  <h3 className="font-bold text-base text-gray-900">Account Credentials & Access Control</h3>
                  <p className="text-xs text-slate-500">
                    Security status, login parameters and administrative management.
                  </p>
                </div>
              </div>

              {liveDetails ? (
                <div className="space-y-6 text-xs sm:text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                        Business Status
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full border ${statusBadgeColor}`}
                      >
                        {business.status}
                      </span>
                    </div>
                  </div>

                  {ownerAccountLoading ? (
                    <div className="py-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
                      <Loader2
                        size={22}
                        className="animate-spin text-[#0D93AA]"
                      />
                      Loading owner account…
                    </div>
                  ) : ownerAccountError ? (
                    <div className="py-6 text-center space-y-3">
                      <p className="text-sm text-red-700">{ownerAccountError}</p>
                      <button
                        type="button"
                        onClick={() => void loadOwnerAccount(activeId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0D93AA] hover:bg-[#0B7D91] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <RefreshCw size={13} />
                        Retry account
                      </button>
                    </div>
                  ) : ownerAccount?.accountLoadState === 'not_provisioned' ? (
                    <div className="py-6 px-4 rounded-xl border border-slate-200 bg-slate-50 text-center">
                      <p className="text-sm font-semibold text-gray-900">
                        Owner account not provisioned
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        No linked Business Owner Auth account is available for
                        this Business yet.
                      </p>
                    </div>
                  ) : ownerAccount?.accountLoadState === 'unavailable' ? (
                    <div className="py-6 text-center space-y-3">
                      <div className="px-4">
                        <p className="text-sm font-semibold text-amber-900">
                          Owner account unavailable
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Owner link or Auth metadata could not be verified for
                          this Business.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadOwnerAccount(activeId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0D93AA] hover:bg-[#0B7D91] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <RefreshCw size={13} />
                        Retry account
                      </button>
                    </div>
                  ) : ownerAccount?.accountLoadState === 'loaded' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                        <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                          Owner Account Status
                        </span>
                        <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {labelAdminOwnerAccountStatus(
                            ownerAccount.ownerAccountStatus
                          )}
                        </span>
                      </div>

                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                        <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                          Owner Sign-in ID
                        </span>
                        <span className="font-mono font-bold text-gray-900 text-sm">
                          {ownerAccount.signInIdentifier || 'Unavailable'}
                        </span>
                      </div>

                      {formatAdminOwnerLastSignInAt(
                        ownerAccount.lastSignInAt
                      ) ? (
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                          <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                            Last Successful Sign-In
                          </span>
                          <span className="font-semibold text-gray-900">
                            {formatAdminOwnerLastSignInAt(
                              ownerAccount.lastSignInAt
                            )}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-xs sm:text-sm">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                      Business Account Status
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full border ${statusBadgeColor}`}
                    >
                      {business.status}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                      Business Owner Account Status
                    </span>
                    <span className="inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {business.ownerAccountStatus}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                      Username
                    </span>
                    <span className="font-mono font-bold text-gray-900 text-sm">
                      {business.ownerUsername}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                      Last Successful Sign-In
                    </span>
                    <span className="font-semibold text-gray-900">
                      {business.lastSignIn}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                      Temporary Password Status
                    </span>
                    <span className="font-semibold text-gray-900">
                      {business.temporaryPasswordStatus}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                      Password Change Required
                    </span>
                    <span
                      className={`font-bold ${
                        business.passwordChangeRequired
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {business.passwordChangeRequired
                        ? 'Yes (First Login)'
                        : 'No'}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                      Account Creation Date
                    </span>
                    <span className="font-semibold text-gray-900">
                      {business.accountCreatedAt}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 sm:col-span-2">
                    <span className="text-slate-500 block text-xs font-bold uppercase mb-1">
                      Last Account Update
                    </span>
                    <span className="font-semibold text-gray-900">
                      {business.lastAccountUpdate}
                    </span>
                  </div>
                </div>
              )}

              {/* Administrative Action Triggers */}
              <div className="mt-8 pt-6 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Sensitive Administrative Controls
                </h4>
                <div className="flex flex-wrap gap-3">
                  {!liveDetails ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAdminActionType('reset-password');
                        setAdminReason('');
                        setActionErrorMsg(null);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-xs sm:text-sm font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
                    >
                      <KeyRound size={15} />
                      <span>Issue Temporary Password Reset</span>
                    </button>
                  ) : null}

                  {business.status === 'Active' ? (
                    <button
                      type="button"
                      onClick={() => openStatusAction('suspend')}
                      disabled={isStatusActionPending}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-xs sm:text-sm font-semibold hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <AlertTriangle size={15} />
                      <span>Suspend Business Account</span>
                    </button>
                  ) : business.status === 'Suspended' ? (
                    <button
                      type="button"
                      onClick={() => openStatusAction('activate')}
                      disabled={isStatusActionPending}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs sm:text-sm font-semibold hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 size={15} />
                      <span>Reactivate Business Account</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {liveDetails ? (
              <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-gray-100 mb-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Clock size={18} className="text-[#0D93AA] shrink-0" />
                    <div className="min-w-0">
                      <h3 className="font-bold text-base text-gray-900">
                        Status History
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Suspend and Reactivate changes retained in this
                        Business’s audit log (capped at{' '}
                        {MAX_ADMIN_BUSINESS_STATUS_AUDIT_LOGS} total entries).
                        Newest first.
                      </p>
                    </div>
                  </div>
                  {statusHistoryRefreshFailed ? (
                    <button
                      type="button"
                      onClick={() => {
                        void (async () => {
                          setStatusHistoryRetryingRefresh(true);
                          try {
                            const ok = await loadStatusHistoryFirstPage(
                              activeId,
                              { quiet: true }
                            );
                            if (ok) setStatusHistoryRefreshFailed(false);
                          } finally {
                            setStatusHistoryRetryingRefresh(false);
                          }
                        })();
                      }}
                      disabled={statusHistoryRetryingRefresh}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                    >
                      {statusHistoryRetryingRefresh ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <RefreshCw size={12} />
                      )}
                      Retry history
                    </button>
                  ) : null}
                </div>

                {statusHistoryLoading ? (
                  <div className="py-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
                    <Loader2
                      size={22}
                      className="animate-spin text-[#0D93AA]"
                    />
                    Loading status history…
                  </div>
                ) : statusHistoryError && statusHistory.length === 0 ? (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-sm text-red-700">{statusHistoryError}</p>
                    <button
                      type="button"
                      onClick={() => void loadStatusHistoryFirstPage(activeId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0D93AA] hover:bg-[#0B7D91] text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      Retry
                    </button>
                  </div>
                ) : statusHistory.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    No Suspend or Reactivate events recorded for this Business
                    yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {statusHistoryError ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-2.5 py-2">
                        <span>{statusHistoryError}</span>
                        <button
                          type="button"
                          onClick={() =>
                            statusHistoryNextToken
                              ? void loadStatusHistoryMore()
                              : void loadStatusHistoryFirstPage(activeId)
                          }
                          className="font-semibold underline cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    ) : null}

                    <ul className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                      {statusHistory.map((entry) => (
                        <li
                          key={entry.entryId}
                          className="px-3.5 py-3 bg-white hover:bg-slate-50/70 text-xs sm:text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border border-slate-200 bg-slate-50 text-slate-800">
                              {labelAdminBusinessStatusChange(
                                entry.previousStatus,
                                entry.newStatus
                              )}
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">
                              {formatAdminBusinessStatusHistoryTimestamp(
                                entry.timestamp
                              )}
                            </span>
                          </div>
                          <div className="mt-1.5 text-slate-600">
                            <span className="font-semibold text-slate-800">
                              {entry.previousStatus}
                            </span>
                            {' → '}
                            <span className="font-semibold text-slate-800">
                              {entry.newStatus}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-700 leading-relaxed">
                            <span className="text-slate-500">Reason: </span>
                            {entry.reason}
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-slate-500">
                            Super Admin ID: {entry.adminId}
                          </p>
                        </li>
                      ))}
                    </ul>

                    {statusHistoryNextToken ? (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => void loadStatusHistoryMore()}
                          disabled={statusHistoryLoadingMore}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0D93AA] border border-[#0D93AA]/30 bg-white rounded-lg hover:bg-[#0D93AA]/5 disabled:opacity-50 cursor-pointer"
                        >
                          {statusHistoryLoadingMore ? (
                            <>
                              <Loader2 size={13} className="animate-spin" />
                              Loading…
                            </>
                          ) : (
                            'Load more'
                          )}
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}

      </div>

      {/* ========================================================= */}
      {/* CONTEXTUAL AGENT INFO MODAL                               */}
      {/* ========================================================= */}
      {(selectedAgent || selectedLiveAgent) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in-95">
            {selectedLiveAgent ? (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#0D93AA]/10 text-[#0D93AA] font-bold text-xs flex items-center justify-center shrink-0">
                      {(liveAgentDetails?.displayName ||
                        selectedLiveAgent.displayName)
                        .split(' ')
                        .filter(Boolean)
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2) || '?'}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-gray-900 text-sm sm:text-base truncate">
                        {liveAgentDetails?.displayName ||
                          selectedLiveAgent.displayName}
                      </h3>
                      <span className="font-mono text-xs text-slate-500">
                        {liveAgentDetails?.agentId || selectedLiveAgent.agentId}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeAgentInfo}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    <X size={18} />
                  </button>
                </div>

                {liveAgentDetailsLoading ? (
                  <div className="py-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
                    <Loader2
                      size={22}
                      className="animate-spin text-[#0D93AA]"
                    />
                    Loading agent details…
                  </div>
                ) : liveAgentDetailsError ? (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-sm text-red-700">
                      {liveAgentDetailsError.kind === 'not_found'
                        ? 'Agent not found.'
                        : liveAgentDetailsError.message}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void loadLiveAgentDetails(
                          activeId,
                          selectedLiveAgent.agentId
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0D93AA] hover:bg-[#0B7D91] text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      Retry
                    </button>
                  </div>
                ) : liveAgentDetails ? (
                  <div className="space-y-3 text-xs sm:text-sm">
                    <div className="flex justify-between gap-3 py-1.5 border-b border-slate-50">
                      <span className="text-slate-500">Staff Status</span>
                      <span className="font-semibold text-slate-900 text-right">
                        {liveAgentDetails.status}
                      </span>
                    </div>
                    {liveAgentDetails.phoneMasked ? (
                      <div className="flex justify-between gap-3 py-1.5 border-b border-slate-50">
                        <span className="text-slate-500">Protected Mobile</span>
                        <span className="font-mono font-semibold text-slate-900 text-right">
                          {liveAgentDetails.phoneMasked}
                        </span>
                      </div>
                    ) : null}
                    <div className="flex justify-between gap-3 py-1.5 border-b border-slate-50">
                      <span className="text-slate-500">Assignment</span>
                      <span className="font-semibold text-slate-900 text-right">
                        {formatAdminBusinessAgentAssignmentDetails(
                          liveAgentDetails
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 py-1.5">
                      <span className="text-slate-500">Associated Agency</span>
                      <span className="font-semibold text-slate-900 text-right">
                        {business.name}
                      </span>
                    </div>
                  </div>
                ) : null}

                <div className="mt-6 pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    onClick={closeAgentInfo}
                    className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </>
            ) : selectedAgent ? (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#0D93AA]/10 text-[#0D93AA] font-bold text-xs flex items-center justify-center">
                      {selectedAgent.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')}
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 text-sm sm:text-base">
                        {selectedAgent.name}
                      </h3>
                      <span className="font-mono text-xs text-slate-500">
                        {selectedAgent.id}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeAgentInfo}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-3 text-xs sm:text-sm">
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Protected Mobile</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedAgent.phoneMasked}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Availability</span>
                    <span className="font-bold text-emerald-700">
                      {selectedAgent.availability}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Assignment State</span>
                    <span className="font-semibold text-slate-900">
                      {selectedAgent.assignment || 'Unassigned'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-50">
                    <span className="text-slate-500">Last Activity</span>
                    <span className="font-semibold text-slate-900">
                      {selectedAgent.lastActivity}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Associated Agency</span>
                    <span className="font-semibold text-slate-900">
                      {business.name}
                    </span>
                  </div>
                </div>

                <div className="mt-6 pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    onClick={closeAgentInfo}
                    className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* WALLET TOP-UP REVIEW MODAL                                */}
      {/* ========================================================= */}
      {selectedTopUp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <Wallet size={18} className="text-[#0D93AA]" />
                <h3 className="font-bold text-gray-900 text-sm sm:text-base">
                  Agent Top-Up Request
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTopUp(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm">
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Reference</span>
                <span className="font-mono font-bold text-slate-900">{selectedTopUp.reference}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Requesting Agent</span>
                <span className="font-semibold text-slate-900">{selectedTopUp.agentName} ({selectedTopUp.agentId})</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Submitted</span>
                <span className="font-semibold text-slate-900">{selectedTopUp.submittedAt}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Status</span>
                <span className="font-bold text-amber-600">{selectedTopUp.status}</span>
              </div>

              {/* Standard Message Only (No amount or custom text) */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 mt-2">
                <span className="text-slate-400 block text-[11px] font-bold uppercase mb-1">
                  Request Detail
                </span>
                <p className="text-xs text-slate-700 italic">
                  "{selectedTopUp.standardMessage}"
                </p>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedTopUp(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ACTIVITY DETAIL MODAL                                     */}
      {/* ========================================================= */}
      {selectedActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <FileText size={18} className="text-[#0D93AA]" />
                <h3 className="font-bold text-gray-900 text-sm sm:text-base">
                  Activity Record Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedActivity(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm">
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Activity Reference</span>
                <span className="font-mono font-bold text-slate-900">{selectedActivity.reference}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Activity Type</span>
                <span className="font-semibold text-slate-900">{selectedActivity.activityType}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Actor</span>
                <span className="font-semibold text-slate-900">{selectedActivity.actor}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Timestamp</span>
                <span className="font-semibold text-slate-900">{selectedActivity.timestamp}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Result</span>
                <span className="font-bold text-emerald-700">{selectedActivity.result}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Related Record</span>
                <span className="font-mono font-semibold text-slate-900">{selectedActivity.relatedRecord}</span>
              </div>

              {selectedActivity.details && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 mt-2">
                  <span className="text-slate-400 block text-[11px] font-bold uppercase mb-1">
                    Audit Description
                  </span>
                  <p className="text-xs text-slate-700">
                    {selectedActivity.details}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedActivity(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ADMINISTRATIVE ACTION CONFIRMATION DIALOG                 */}
      {/* ========================================================= */}
      {adminActionType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-lg w-full p-6 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <AlertCircle size={18} className="text-[#0D93AA]" />
                <h3 className="font-bold text-gray-900 text-sm sm:text-base">
                  {adminActionType === 'reset-password'
                    ? 'Issue Temporary Password Reset'
                    : adminActionType === 'suspend'
                      ? 'Confirm Account Suspension'
                      : 'Confirm Account Reactivation'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (isStatusActionPending) return;
                  setAdminActionType(null);
                  setAdminReason('');
                  setExpectedStatusForAction(null);
                  setActionErrorMsg(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 mb-3">
              {adminActionType === 'reset-password'
                ? `You are about to flag ${business.ownerName}'s account (${business.ownerUsername}) for a temporary password reset. The owner will be required to configure new credentials upon sign-in.`
                : adminActionType === 'suspend'
                  ? `Suspend ${business.name} (${business.id})? Existing records and financial history remain preserved.`
                  : `Reactivate ${business.name} (${business.id})? The business and its authorised users will regain access to operational services.`}
            </p>
            {adminActionType === 'suspend' ? (
              <p className="text-xs sm:text-sm text-slate-600 mb-4 leading-relaxed">
                {ADMIN_BUSINESS_SUSPEND_CONFIRMATION}
              </p>
            ) : null}

            <div className="mb-4">
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                Administrative Reason (Required for Audit Trail)
              </label>
              <textarea
                value={adminReason}
                onChange={(e) => setAdminReason(e.target.value)}
                placeholder="Enter regulatory, operational or support justification..."
                rows={3}
                maxLength={500}
                required
                disabled={isStatusActionPending}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] disabled:opacity-60"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                {adminReason.trim().replace(/\s+/g, ' ').length}/500
              </p>
            </div>

            {actionErrorMsg ? (
              <p className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-2.5 py-2 mb-3">
                {actionErrorMsg}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  if (isStatusActionPending) return;
                  setAdminActionType(null);
                  setAdminReason('');
                  setExpectedStatusForAction(null);
                  setActionErrorMsg(null);
                }}
                disabled={isStatusActionPending}
                className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleExecuteAdminAction()}
                disabled={
                  isStatusActionPending ||
                  !isValidAdminBusinessStatusReason(adminReason)
                }
                className={`px-5 py-2 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  adminActionType === 'suspend'
                    ? 'bg-rose-600 hover:bg-rose-700 disabled:opacity-50'
                    : 'bg-[#0D93AA] hover:bg-[#0B7D91] disabled:opacity-50'
                }`}
              >
                {isStatusActionPending ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    Saving…
                  </>
                ) : (
                  'Confirm Action'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
