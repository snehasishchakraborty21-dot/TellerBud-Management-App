import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  RotateCw,
  Building2,
  User,
  Phone,
  Layers,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Receipt,
  Share2,
  Wallet,
} from 'lucide-react';
import { BusinessTransactionRecord } from '../types/admin';
import { adminService } from '../services/mockAdminService';
import { formatZMW } from '../utils/formatters';
import { StatusChip } from '../components/shared/StatusChip';
import {
  buildNormalizedLifecycleTimeline,
  buildNormalizedWalletImpact,
} from '../utils/transactionLifecycle';
import { MOCK_ALL_TRANSACTIONS } from '../data/mockAllTransactionsData';
import { useAuth } from '../context/AuthContext';
import {
  isLiveFirebaseBusinessAdminSession,
  refuseLiveOwnerMockAllTransactionsRead,
} from '../auth/liveOwnerSession';
import { resolveAdminAllTxnDetailBackHref } from '../auth/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
} from '../types/adminAllTransactionsBusinessRows';
import { OwnerCashPickupTransactionDetailPanel } from '../components/cash-pickup/OwnerCashPickupTransactionDetailPanel';
import { AdminCashPickupTransactionDetailPanel } from '../components/cash-pickup/AdminCashPickupTransactionDetailPanel';
import { OwnerPeerCashFloatTransactionDetailPanel } from '../components/peer-cash-float/OwnerPeerCashFloatTransactionDetailPanel';
import { AdminPeerCashFloatTransactionDetailPanel } from '../components/peer-cash-float/AdminPeerCashFloatTransactionDetailPanel';
import { OwnerCashFloatTransactionDetailPanel } from '../components/cash-float/OwnerCashFloatTransactionDetailPanel';
import { AdminCashFloatTransactionDetailPanel } from '../components/cash-float/AdminCashFloatTransactionDetailPanel';
import { getBusinessOwnerCashPickupTransaction } from '../services/businessOwnerCashPickupTransactionsService';
import { getAdminCompletedCashPickupTransaction } from '../services/adminCashPickupTransactionsService';
import { getBusinessAdminCashPickupTransaction } from '../services/businessAdminCashPickupTransactionsService';
import { getBusinessOwnerCompletedPeerCashFloat } from '../services/businessOwnerPeerCashFloatTransactionsService';
import { getAdminCompletedPeerCashFloatTransaction } from '../services/adminPeerCashFloatTransactionsService';
import { getBusinessAdminCompletedPeerCashFloat } from '../services/businessAdminPeerCashFloatTransactionsService';
import { getBusinessOwnerCompletedCashFloatTransaction } from '../services/businessOwnerCashFloatTransactionsService';
import { getAdminCompletedCashFloatTransaction } from '../services/adminCashFloatTransactionsService';
import { getBusinessAdminCompletedCashFloatTransaction } from '../services/businessAdminCashFloatTransactionsService';
import {
  mapBusinessOwnerCashPickupTxnError,
  resolveOwnerCashPickupTxnRequestId,
} from '../auth/businessOwnerCashPickupTransactions';
import {
  mapBusinessAdminCashPickupTxnError,
  resolveBaCashPickupTxnRequestId,
} from '../auth/businessAdminCashPickupTransactions';
import {
  isOwnerPeerCashFloatRouteRef,
  mapBusinessOwnerPeerCashFloatTxnError,
  resolveOwnerPeerCashFloatRequestId,
} from '../auth/businessOwnerPeerCashFloatTransactions';
import {
  isBaPeerCashFloatRouteRef,
  mapBusinessAdminPeerCashFloatTxnError,
  resolveBaPeerCashFloatRequestId,
} from '../auth/businessAdminPeerCashFloatTransactions';
import {
  isAdminPeerCashFloatRouteRef,
  mapAdminPeerCashFloatTxnError,
  resolveAdminPeerCashFloatTxnRequestId,
} from '../auth/adminPeerCashFloatTransactions';
import {
  isOwnerCashFloatTxnRouteRef,
  mapBusinessOwnerCashFloatTxnError,
  resolveOwnerCashFloatTxnRequestId,
} from '../auth/businessOwnerCashFloatTransactions';
import {
  isBaCashFloatTxnRouteRef,
  mapBusinessAdminCashFloatTxnError,
  resolveBaCashFloatTxnRequestId,
} from '../auth/businessAdminCashFloatTransactions';
import {
  isAdminCashFloatTxnRouteRef,
  mapAdminCashFloatTxnError,
  resolveAdminCashFloatTxnRequestId,
} from '../auth/adminCashFloatTransactions';
import {
  mapAdminCashPickupTxnError,
  resolveAdminCashPickupTxnRequestId,
} from '../auth/adminCashPickupTransactions';
import type { BusinessOwnerCashPickupTransactionView } from '../types/businessOwnerCashPickupTransactions';
import type { BusinessAdminCashPickupTransactionView } from '../types/businessAdminCashPickupTransactions';
import type { AdminCompletedCashPickupTransactionView } from '../types/adminCashPickupTransactions';
import type { BusinessOwnerCompletedPeerCashFloatView } from '../types/businessOwnerPeerCashFloatTransactions';
import type { BusinessAdminCompletedPeerCashFloatView } from '../types/businessAdminPeerCashFloatTransactions';
import type { AdminCompletedPeerCashFloatView } from '../types/adminPeerCashFloatTransactions';
import type { BusinessOwnerCompletedCashFloatTransactionView } from '../types/businessOwnerCashFloatTransactions';
import type { BusinessAdminCompletedCashFloatTransactionView } from '../types/businessAdminCashFloatTransactions';
import type { AdminCompletedCashFloatTransactionView } from '../types/adminCashFloatTransactions';

const getVendorDisplayName = (vendor?: string): string => {
  if (!vendor || vendor === '—') return '—';
  const normalized = vendor.trim().toLowerCase();
  switch (normalized) {
    case 'mtn':
    case 'mtn mobile money':
    case 'mtn momo':
      return 'MTN Mobile Money';
    case 'airtel':
    case 'airtel money':
      return 'Airtel Money';
    case 'zamtel':
    case 'zamtel kwacha':
      return 'Zamtel';
    case 'zanaco':
    case 'zanaco bank':
      return 'Zanaco';
    case 'fnb':
    case 'fnb zambia':
      return 'FNB';
    case 'indo':
    case 'indo zambia':
    case 'indo zambia bank':
    case 'indobank':
      return 'INDO';
    case 'stanbic':
    case 'stanbic bank':
      return 'Stanbic';
    case 'access':
    case 'access bank':
      return 'Access Bank';
    default:
      return vendor;
  }
};

export const TransactionDetailPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [searchParams] = useSearchParams();
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const targetRef = transactionId || reference;
  const liveOwnerCompleted =
    currentUser?.role === 'business_owner' &&
    currentUser.authSource === 'firebase';
  const liveSaCompleted =
    currentUser?.role === 'super_admin' &&
    currentUser.authSource === 'firebase';

  if (isLiveFirebaseBusinessAdminSession(currentUser)) {
    const sourceHint = (searchParams.get('source') || '').trim();
    if (
      sourceHint === 'owner_cash_float' ||
      isBaCashFloatTxnRouteRef(targetRef)
    ) {
      return <LiveBaCashFloatTransactionDetailPage />;
    }
    if (
      sourceHint === 'peer_liquidity' ||
      isBaPeerCashFloatRouteRef(targetRef)
    ) {
      return <LiveBaPeerCashFloatTransactionDetailPage />;
    }
    return <LiveBaCashPickupTransactionDetailPage />;
  }

  if (liveSaCompleted) {
    const sourceHint = (searchParams.get('source') || '').trim();
    if (
      sourceHint === 'peer_liquidity' ||
      isAdminPeerCashFloatRouteRef(targetRef)
    ) {
      return <LiveAdminPeerCashFloatTransactionDetailPage />;
    }
    if (
      sourceHint === 'owner_cash_float' ||
      isAdminCashFloatTxnRouteRef(targetRef)
    ) {
      return <LiveAdminCashFloatTransactionDetailPage />;
    }
    return <LiveAdminCashPickupTransactionDetailPage />;
  }

  if (liveOwnerCompleted) {
    const sourceHint = (searchParams.get('source') || '').trim();
    if (
      sourceHint === 'owner_cash_float' ||
      isOwnerCashFloatTxnRouteRef(targetRef)
    ) {
      return <LiveOwnerCashFloatTransactionDetailPage />;
    }
    if (
      sourceHint === 'peer_liquidity' ||
      isOwnerPeerCashFloatRouteRef(targetRef)
    ) {
      return <LiveOwnerPeerCashFloatTransactionDetailPage />;
    }
    return <LiveOwnerCashPickupTransactionDetailPage />;
  }

  return <DemoTransactionDetailPage />;
};

const LiveBaCashPickupTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const targetRef = transactionId || reference;
  const navigate = useNavigate();
  const [transaction, setTransaction] =
    useState<BusinessAdminCashPickupTransactionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTransaction = useCallback(async () => {
    const requestId = resolveBaCashPickupTxnRequestId(targetRef);
    if (!requestId) {
      setTransaction(null);
      setError('Cash Pickup transaction was not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessAdminCashPickupTransaction(requestId);
      setTransaction(res.transaction);
    } catch (err) {
      setTransaction(null);
      setError(mapBusinessAdminCashPickupTxnError(err).message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [targetRef]);

  useEffect(() => {
    document.title = 'Completed Cash Pickup Detail | TellerBud';
    void loadTransaction();
  }, [loadTransaction]);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <OwnerCashPickupTransactionDetailPanel
        transaction={transaction}
        loading={loading}
        error={error}
        isRefreshing={isRefreshing}
        onBack={() => navigate('/business-owner/transactions/all')}
        onRefresh={() => {
          setIsRefreshing(true);
          void loadTransaction();
        }}
      />
    </div>
  );
};

const LiveBaPeerCashFloatTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const targetRef = transactionId || reference;
  const navigate = useNavigate();
  const [transaction, setTransaction] =
    useState<BusinessAdminCompletedPeerCashFloatView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTransaction = useCallback(async () => {
    const requestId = resolveBaPeerCashFloatRequestId(targetRef);
    if (!requestId) {
      setTransaction(null);
      setError('Peer Cash/Float transaction was not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessAdminCompletedPeerCashFloat(requestId);
      setTransaction(res.transaction);
    } catch (err) {
      setTransaction(null);
      setError(mapBusinessAdminPeerCashFloatTxnError(err).message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [targetRef]);

  useEffect(() => {
    document.title = 'Completed Agent Liquidity Detail | TellerBud';
    void loadTransaction();
  }, [loadTransaction]);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <OwnerPeerCashFloatTransactionDetailPanel
        transaction={transaction}
        loading={loading}
        error={error}
        isRefreshing={isRefreshing}
        onBack={() =>
          navigate('/business-owner/transactions/all?source=peer_liquidity')
        }
        onRefresh={() => {
          setIsRefreshing(true);
          void loadTransaction();
        }}
      />
    </div>
  );
};

const LiveBaCashFloatTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const targetRef = transactionId || reference;
  const navigate = useNavigate();
  const [transaction, setTransaction] =
    useState<BusinessAdminCompletedCashFloatTransactionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTransaction = useCallback(async () => {
    const requestId = resolveBaCashFloatTxnRequestId(targetRef);
    if (!requestId) {
      setTransaction(null);
      setError('Owner Cash/Float transaction was not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessAdminCompletedCashFloatTransaction(requestId);
      setTransaction(res.transaction);
    } catch (err) {
      setTransaction(null);
      setError(mapBusinessAdminCashFloatTxnError(err).message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [targetRef]);

  useEffect(() => {
    document.title = 'Completed Owner Cash/Float Detail | TellerBud';
    void loadTransaction();
  }, [loadTransaction]);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <OwnerCashFloatTransactionDetailPanel
        transaction={transaction}
        loading={loading}
        error={error}
        isRefreshing={isRefreshing}
        onBack={() =>
          navigate('/business-owner/transactions/all?source=owner_cash_float')
        }
        onRefresh={() => {
          setIsRefreshing(true);
          void loadTransaction();
        }}
      />
    </div>
  );
};

const LiveAdminCashPickupTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const [searchParams] = useSearchParams();
  const targetRef = transactionId || reference;
  const businessId = (searchParams.get('businessId') || '').trim();
  const navigate = useNavigate();
  const [transaction, setTransaction] =
    useState<AdminCompletedCashPickupTransactionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTransaction = useCallback(async () => {
    const requestId = resolveAdminCashPickupTxnRequestId(targetRef);
    if (!businessId) {
      setTransaction(null);
      setError('Select a Business before opening Cash Pickup detail.');
      setLoading(false);
      return;
    }
    if (!requestId) {
      setTransaction(null);
      setError('Cash Pickup transaction was not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminCompletedCashPickupTransaction({
        businessId,
        requestId,
      });
      setTransaction(res.transaction);
    } catch (err) {
      setTransaction(null);
      setError(mapAdminCashPickupTxnError(err).message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [targetRef, businessId]);

  useEffect(() => {
    document.title = 'Completed Cash Pickup Detail | TellerBud';
    void loadTransaction();
  }, [loadTransaction]);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <AdminCashPickupTransactionDetailPanel
        transaction={transaction}
        loading={loading}
        error={error}
        isRefreshing={isRefreshing}
        onBack={() =>
          navigate(
            resolveAdminAllTxnDetailBackHref(
              searchParams,
              '/super-admin/transactions/all',
              ADMIN_ALL_TXN_SOURCE_CASH_PICKUP
            )
          )
        }
        onRefresh={() => {
          setIsRefreshing(true);
          void loadTransaction();
        }}
      />
    </div>
  );
};

const LiveAdminPeerCashFloatTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const [searchParams] = useSearchParams();
  const targetRef = transactionId || reference;
  const businessId = (searchParams.get('businessId') || '').trim();
  const navigate = useNavigate();
  const [transaction, setTransaction] =
    useState<AdminCompletedPeerCashFloatView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const loadGenerationRef = useRef(0);

  const loadTransaction = useCallback(async () => {
    const generation = ++loadGenerationRef.current;
    const requestId = resolveAdminPeerCashFloatTxnRequestId(targetRef);
    if (!businessId) {
      setTransaction(null);
      setError('Select a Business before opening Agent Liquidity detail.');
      setLoading(false);
      return;
    }
    if (!requestId) {
      setTransaction(null);
      setError('Peer Cash/Float transaction was not found.');
      setLoading(false);
      return;
    }
    setTransaction(null);
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminCompletedPeerCashFloatTransaction({
        businessId,
        requestId,
      });
      if (generation !== loadGenerationRef.current) return;
      setTransaction(res.transaction);
    } catch (err) {
      if (generation !== loadGenerationRef.current) return;
      setTransaction(null);
      setError(mapAdminPeerCashFloatTxnError(err).message);
    } finally {
      if (generation === loadGenerationRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [targetRef, businessId]);

  useEffect(() => {
    document.title = 'Completed Agent Liquidity Detail | TellerBud';
    void loadTransaction();
  }, [loadTransaction]);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <AdminPeerCashFloatTransactionDetailPanel
        transaction={transaction}
        loading={loading}
        error={error}
        isRefreshing={isRefreshing}
        onBack={() =>
          navigate(
            resolveAdminAllTxnDetailBackHref(
              searchParams,
              '/super-admin/transactions/all?source=peer_liquidity',
              ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT
            )
          )
        }
        onRefresh={() => {
          setIsRefreshing(true);
          void loadTransaction();
        }}
      />
    </div>
  );
};

const LiveAdminCashFloatTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const [searchParams] = useSearchParams();
  const targetRef = transactionId || reference;
  const businessId = (searchParams.get('businessId') || '').trim();
  const navigate = useNavigate();
  const [transaction, setTransaction] =
    useState<AdminCompletedCashFloatTransactionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const loadGenerationRef = useRef(0);

  const loadTransaction = useCallback(async () => {
    const generation = ++loadGenerationRef.current;
    const requestId = resolveAdminCashFloatTxnRequestId(targetRef);
    if (!businessId) {
      setTransaction(null);
      setError('Select a Business before opening Owner Cash/Float detail.');
      setLoading(false);
      return;
    }
    if (!requestId) {
      setTransaction(null);
      setError('Owner Cash/Float transaction was not found.');
      setLoading(false);
      return;
    }
    setTransaction(null);
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminCompletedCashFloatTransaction({
        businessId,
        requestId,
      });
      if (generation !== loadGenerationRef.current) return;
      setTransaction(res.transaction);
    } catch (err) {
      if (generation !== loadGenerationRef.current) return;
      setTransaction(null);
      setError(mapAdminCashFloatTxnError(err).message);
    } finally {
      if (generation === loadGenerationRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [targetRef, businessId]);

  useEffect(() => {
    document.title = 'Completed Owner Cash/Float Detail | TellerBud';
    void loadTransaction();
  }, [loadTransaction]);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <AdminCashFloatTransactionDetailPanel
        transaction={transaction}
        loading={loading}
        error={error}
        isRefreshing={isRefreshing}
        onBack={() =>
          navigate(
            resolveAdminAllTxnDetailBackHref(
              searchParams,
              '/super-admin/transactions/all?source=owner_cash_float',
              ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT
            )
          )
        }
        onRefresh={() => {
          setIsRefreshing(true);
          void loadTransaction();
        }}
      />
    </div>
  );
};

const LiveOwnerCashPickupTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const targetRef = transactionId || reference;
  const navigate = useNavigate();
  const [transaction, setTransaction] =
    useState<BusinessOwnerCashPickupTransactionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTransaction = useCallback(async () => {
    const requestId = resolveOwnerCashPickupTxnRequestId(targetRef);
    if (!requestId) {
      setTransaction(null);
      setError('Cash Pickup transaction was not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessOwnerCashPickupTransaction(requestId);
      setTransaction(res.transaction);
    } catch (err) {
      setTransaction(null);
      setError(mapBusinessOwnerCashPickupTxnError(err).message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [targetRef]);

  useEffect(() => {
    document.title = 'Completed Cash Pickup Detail | TellerBud';
    void loadTransaction();
  }, [loadTransaction]);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <OwnerCashPickupTransactionDetailPanel
        transaction={transaction}
        loading={loading}
        error={error}
        isRefreshing={isRefreshing}
        onBack={() => navigate('/business-owner/transactions/all')}
        onRefresh={() => {
          setIsRefreshing(true);
          void loadTransaction();
        }}
      />
    </div>
  );
};

const LiveOwnerPeerCashFloatTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const targetRef = transactionId || reference;
  const navigate = useNavigate();
  const [transaction, setTransaction] =
    useState<BusinessOwnerCompletedPeerCashFloatView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTransaction = useCallback(async () => {
    const requestId = resolveOwnerPeerCashFloatRequestId(targetRef);
    if (!requestId) {
      setTransaction(null);
      setError('Peer Cash/Float transaction was not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessOwnerCompletedPeerCashFloat(requestId);
      setTransaction(res.transaction);
    } catch (err) {
      setTransaction(null);
      setError(mapBusinessOwnerPeerCashFloatTxnError(err).message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [targetRef]);

  useEffect(() => {
    document.title = 'Completed Agent Liquidity Detail | TellerBud';
    void loadTransaction();
  }, [loadTransaction]);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <OwnerPeerCashFloatTransactionDetailPanel
        transaction={transaction}
        loading={loading}
        error={error}
        isRefreshing={isRefreshing}
        onBack={() =>
          navigate('/business-owner/transactions/all?source=peer_liquidity')
        }
        onRefresh={() => {
          setIsRefreshing(true);
          void loadTransaction();
        }}
      />
    </div>
  );
};

const LiveOwnerCashFloatTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{
    reference?: string;
    transactionId?: string;
  }>();
  const targetRef = transactionId || reference;
  const navigate = useNavigate();
  const [transaction, setTransaction] =
    useState<BusinessOwnerCompletedCashFloatTransactionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTransaction = useCallback(async () => {
    const requestId = resolveOwnerCashFloatTxnRequestId(targetRef);
    if (!requestId) {
      setTransaction(null);
      setError('Owner Cash/Float transaction was not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessOwnerCompletedCashFloatTransaction(requestId);
      setTransaction(res.transaction);
    } catch (err) {
      setTransaction(null);
      setError(mapBusinessOwnerCashFloatTxnError(err).message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [targetRef]);

  useEffect(() => {
    document.title = 'Completed Owner Cash/Float Detail | TellerBud';
    void loadTransaction();
  }, [loadTransaction]);

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <OwnerCashFloatTransactionDetailPanel
        transaction={transaction}
        loading={loading}
        error={error}
        isRefreshing={isRefreshing}
        onBack={() =>
          navigate('/business-owner/transactions/all?source=owner_cash_float')
        }
        onRefresh={() => {
          setIsRefreshing(true);
          void loadTransaction();
        }}
      />
    </div>
  );
};

/** Local/demo transaction detail. Live Firebase Owners never mount this tree. */
const DemoTransactionDetailPage: React.FC = () => {
  const { reference, transactionId } = useParams<{ reference?: string; transactionId?: string }>();
  const targetRef = transactionId || reference;
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [transaction, setTransaction] = useState<BusinessTransactionRecord | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchTransaction = async () => {
      if (!targetRef) return;
      setIsLoading(true);
      setError(null);
      try {
        const session = {
          role: currentUser?.role,
          authSource: currentUser?.authSource,
        };
        if (refuseLiveOwnerMockAllTransactionsRead(session)) {
          setTransaction(null);
          setError(`Transaction with reference "${targetRef}" could not be found.`);
          return;
        }
        const item = await adminService.getBusinessTransactionByReference(
          targetRef,
          currentUser?.businessId || 'BIZ-LUS-001',
          session
        );
        if (item) {
          setTransaction(item);
        } else {
          const foundAll = MOCK_ALL_TRANSACTIONS.find(
            (t) =>
              t.reference.toLowerCase() === targetRef.toLowerCase() ||
              t.id.toLowerCase() === targetRef.toLowerCase()
          );

          if (foundAll) {
            const adapted: BusinessTransactionRecord = {
              id: foundAll.id,
              reference: foundAll.reference,
              category: foundAll.service as any,
              transactionType: foundAll.transactionType,
              amount: foundAll.amount,
              status: foundAll.status as any,
              customerOrCounterparty: foundAll.customerName,
              customerPhone: foundAll.customerId !== '—' ? '+260 96 1234567' : undefined,
              businessId: foundAll.businessId || 'BIZ-LUS-001',
              businessName:
                foundAll.businessName !== '—'
                  ? foundAll.businessName
                  : 'TellerBud Network Operations',
              agentId: foundAll.agentId,
              agentName:
                foundAll.agentName !== '—'
                  ? foundAll.agentName
                  : foundAll.sendingAgent
                  ? `${foundAll.sendingAgent} → ${foundAll.receivingAgent}`
                  : undefined,
              vendor: foundAll.provider as any,
              dateTime: foundAll.dateTime,
              rawDate: foundAll.rawDate,
              description:
                foundAll.description || `${foundAll.service} via ${foundAll.provider}`,
              relatedLedgerEntry: foundAll.relatedLedgerEntryId,
              createdAt: `${foundAll.rawDate}T08:00:00+02:00`,
              updatedAt: `${foundAll.rawDate}T08:05:00+02:00`,
              completedAt:
                foundAll.status === 'Completed' || foundAll.status === 'Paid'
                  ? `${foundAll.rawDate}T08:05:00+02:00`
                  : undefined,
              lifecycleTimeline: [
                {
                  id: 'TL-1',
                  status: 'Initiated',
                  timestamp: `${foundAll.rawDate}T08:00:00+02:00`,
                  actor: foundAll.customerName !== '—' ? foundAll.customerName : 'Operational User',
                  details: `Transaction initiated via ${foundAll.source}.`,
                },
                {
                  id: 'TL-2',
                  status: foundAll.status,
                  timestamp: `${foundAll.rawDate}T08:05:00+02:00`,
                  actor: foundAll.agentName !== '—' ? foundAll.agentName : 'TellerBud System',
                  details: foundAll.description,
                },
              ],
            };
            setTransaction(adapted);
          } else {
            setError(`Transaction with reference "${targetRef}" could not be found.`);
          }
        }
      } catch (err) {
        console.error('Error fetching transaction detail:', err);
        setError('Failed to load transaction details.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchTransaction();
  }, [
    targetRef,
    currentUser?.businessId,
    currentUser?.role,
    currentUser?.authSource,
  ]);

  if (isLoading) {
    return (
      <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-16 text-center space-y-3">
        <RotateCw size={24} className="animate-spin text-[#0D93AA] mx-auto" />
        <p className="text-sm font-medium text-slate-600">Loading transaction details...</p>
      </div>
    );
  }

  if (error || !transaction) {
    return (
      <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-12 space-y-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-3 max-w-2xl mx-auto">
          <AlertCircle size={32} className="text-red-500 mx-auto" />
          <h2 className="text-base font-bold text-red-900">Transaction Not Found</h2>
          <p className="text-sm text-red-700">{error || 'Unable to locate transaction record.'}</p>
          <button
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate('/transactions/all');
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0b7e92] rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to All Transactions</span>
          </button>
        </div>
      </div>
    );
  }

  // Resolve related operational link if applicable
  const getRelatedOperationalLink = (relRef?: string | null) => {
    if (!relRef) return null;
    if (relRef.startsWith('TB-WLK-')) {
      return { path: `/business-owner/walk-in-transactions/${relRef}`, label: 'Walk-In Record' };
    }
    if (relRef.startsWith('TB-CFR-')) {
      return { path: `/business-owner/operations/cash-float-requests/${relRef}`, label: 'Cash / Float Record' };
    }
    if (relRef.startsWith('TB-ATL-')) {
      return { path: `/business-owner/operations/agent-to-agent-liquidity/${relRef}`, label: 'Agent Liquidity Record' };
    }
    return null;
  };

  const operationalLink = getRelatedOperationalLink(transaction.relatedReference);

  const walletImpact =
    transaction.globalWalletImpact ||
    buildNormalizedWalletImpact({
      reference: transaction.reference,
      category: transaction.category,
      amount: transaction.amount,
      dateTime: transaction.dateTime,
      tellerBudChargeOrCommission: transaction.tellerBudChargeOrCommission,
      status: transaction.status,
      relatedLedgerEntry: transaction.relatedLedgerEntry,
    });

  const lifecycleStages = buildNormalizedLifecycleTimeline({
    status: transaction.status,
    agentName: transaction.agentName,
    createdAt: transaction.createdAt,
    updatedAt: transaction.updatedAt,
    completedAt: transaction.completedAt,
    dateTime: transaction.dateTime,
  });

  return (
    <div id="transaction-detail-page" className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 space-y-6 pb-16">
      {/* 1. Working Back Navigation Control */}
      <div className="flex items-center justify-between">
        <button
          id="btn-back-to-all-transactions"
          onClick={() => {
            if (window.history.length > 1) {
              navigate(-1);
            } else {
              navigate('/transactions/all');
            }
          }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D93AA] hover:text-[#0b7e92] transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to All Transactions</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-400">ID: {transaction.reference}</span>
        </div>
      </div>

      {/* 2. Top Transaction Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 tracking-tight">
                {transaction.reference}
              </h1>
              <StatusChip status={transaction.status} size="md" />
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                {transaction.category}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Logged on {transaction.dateTime} • Channel: External USSD Dialler • Method: External USSD
            </p>
          </div>

          <div className="text-left md:text-right border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Transaction Amount
            </span>
            <span className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 tracking-tight">
              {formatZMW(transaction.amount)}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Core Information Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
        {/* Business Information Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 size={16} className="text-[#0D93AA]" />
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Business Information
            </h3>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-500 font-medium">Business Name</span>
              <span className="font-semibold text-slate-900 text-right">{transaction.businessName}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Business ID</span>
              <span className="font-mono font-semibold text-slate-800 text-right">{transaction.businessId}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Operating Centre</span>
              <span className="font-medium text-slate-800 text-right">Lusaka Central Express Agency</span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Business Portal</span>
              <span className="font-medium text-emerald-700 text-right">Authenticated Owner Access</span>
            </div>
          </div>
        </div>

        {/* Agent Information Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <User size={16} className="text-[#0D93AA]" />
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Agent Information
            </h3>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-500 font-medium">Agent Assigned</span>
              <span className="font-semibold text-slate-900 text-right">
                {transaction.agentName || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Agent ID</span>
              <span className="font-mono text-slate-800 text-right">
                {transaction.agentId || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Agent Phone</span>
              <span className="font-mono text-slate-800 text-right">
                {transaction.agentPhone || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Agency Station</span>
              <span className="text-slate-800 text-right">Lusaka Central Express Agency</span>
            </div>
          </div>
        </div>

        {/* Customer / Counterparty Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Phone size={16} className="text-[#0D93AA]" />
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Customer / Counterparty
            </h3>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-500 font-medium">Counterparty</span>
              <span className="font-semibold text-slate-900 text-right max-w-[60%]">
                {transaction.customerOrCounterparty}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Contact Phone</span>
              <span className="font-mono text-slate-800 text-right">
                {transaction.customerPhone || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Transaction Type</span>
              <span className="font-medium text-slate-800 text-right">
                {transaction.transactionType}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Description</span>
              <span className="text-slate-600 text-right max-w-[65%]">
                {transaction.description || '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Vendor & Channel Information Card (External USSD Boundary) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Layers size={16} className="text-[#0D93AA]" />
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Vendor & Channel
            </h3>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-500 font-medium">Vendor</span>
              <span className="font-semibold text-slate-900 text-right">
                {transaction.vendor ? getVendorDisplayName(transaction.vendor) : '— (Internal Transfer)'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Channel / Terminal</span>
              <span className="font-semibold text-slate-900 text-right">
                {transaction.category === 'Wallet Funding'
                  ? 'Mobile Money API Gateway'
                  : transaction.category === 'Customer Withdrawal'
                  ? 'Customer App / Payout Gateway'
                  : transaction.category === 'Agent-to-Agent Liquidity'
                  ? 'Internal Ledger Settlement'
                  : transaction.category === 'Cash Pickup'
                  ? 'Customer App & Agent Kiosk'
                  : 'Agent Counter Terminal'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Transaction Method</span>
              <span className="font-medium text-slate-800 text-right">
                {transaction.category === 'Wallet Funding'
                  ? 'Automated Provider API'
                  : transaction.category === 'Customer Withdrawal'
                  ? 'Mobile Money Payout'
                  : transaction.category === 'Agent-to-Agent Liquidity'
                  ? 'Internal Ledger Transfer'
                  : 'External USSD'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">TellerBud Fee</span>
              <span className="font-mono font-semibold text-slate-900 text-right">
                {formatZMW(walletImpact.feeAmount)}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-50">
              <span className="text-slate-500 font-medium">Operational Status</span>
              <span className="text-right">
                <StatusChip status={transaction.status} size="sm" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. DEDICATED GLOBAL WALLET IMPACT SECTION */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#0D93AA]/10 text-[#0D93AA]">
              <Wallet size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Global Wallet Impact
              </h3>
              <p className="text-xs text-slate-500">
                TellerBud fee deducted from the business Global Wallet for this operational transaction.
              </p>
            </div>
          </div>
          <button
            id="btn-view-in-wallet-ledger"
            onClick={() =>
              navigate(
                `/business-owner/wallets/ledger?search=${walletImpact.ledgerReference}`
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0b7e92] rounded-lg transition-colors shadow-2xs shrink-0"
          >
            <span>View in Wallet Ledger</span>
            <ArrowRight size={14} />
          </button>
        </div>

        {/* Global Wallet Impact Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Fee Type
            </span>
            <span className="text-sm font-bold text-slate-900 mt-1 block">
              {walletImpact.feeType}
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Fee Amount
            </span>
            <span className="text-sm font-bold font-mono text-rose-700 mt-1 block">
              {formatZMW(walletImpact.feeAmount)}
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Entry Direction
            </span>
            <div className="mt-1">
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                {walletImpact.entryDirection}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Deduction Status
            </span>
            <div className="mt-1">
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                {walletImpact.deductionStatus}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Global Wallet Balance Before
            </span>
            <span className="text-sm font-semibold font-mono text-slate-800 mt-1 block">
              {formatZMW(walletImpact.walletBalanceBefore)}
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Global Wallet Balance After
            </span>
            <span className="text-sm font-bold font-mono text-[#0D93AA] mt-1 block">
              {formatZMW(walletImpact.walletBalanceAfter)}
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Wallet Ledger Reference
            </span>
            <button
              onClick={() =>
                navigate(
                  `/business-owner/wallets/ledger?search=${walletImpact.ledgerReference}`
                )
              }
              className="text-sm font-bold font-mono text-[#0D93AA] hover:underline mt-1 block text-left"
            >
              {walletImpact.ledgerReference}
            </button>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Deduction Timestamp
            </span>
            <span className="text-xs font-medium text-slate-700 mt-1 block">
              {walletImpact.deductionTimestamp}
            </span>
          </div>
        </div>

        {/* Operational Principal Amount Boundary Notice */}
        <div className="p-3.5 rounded-lg bg-sky-50/60 border border-sky-200/80 text-xs text-sky-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            <strong>Principal Amount:</strong> {formatZMW(transaction.amount)} processed externally via vendor USSD dialler; not deducted from or credited to the Global Wallet.
          </span>
          <span className="text-[11px] font-semibold text-sky-800 shrink-0 uppercase tracking-wider">
            External USSD Boundary
          </span>
        </div>
      </div>

      {/* 5. RELATED OPERATIONAL RECORDS (CLEAN, NO EXPLANATORY SENTENCES) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Receipt size={16} className="text-[#0D93AA]" />
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Related Operational Records
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Related Operational Record */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Related Request Reference
              </span>
              <span className="font-mono font-bold text-sm text-slate-900 mt-0.5 block">
                {transaction.relatedReference || '—'}
              </span>
            </div>
            {operationalLink && (
              <Link
                to={operationalLink.path}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] hover:underline"
              >
                <span>View {operationalLink.label}</span>
                <ExternalLink size={13} />
              </Link>
            )}
          </div>

          {/* Related Wallet Ledger Entry */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Wallet Ledger Reference
              </span>
              <span className="font-mono font-bold text-sm text-slate-900 mt-0.5 block">
                {walletImpact.ledgerReference}
              </span>
            </div>
            <button
              onClick={() =>
                navigate(
                  `/business-owner/wallets/ledger?search=${walletImpact.ledgerReference}`
                )
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] hover:underline"
            >
              <span>View in Wallet Ledger</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* 6. SIMPLIFIED LIFECYCLE TIMELINE (EXACTLY 3 STAGES, NO EXPLANATORY SENTENCES) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-[#0D93AA]" />
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Lifecycle Timeline
            </h3>
          </div>
          <div className="text-xs text-slate-500">
            <span>3 Lifecycle Stages</span>
          </div>
        </div>

        {/* Step-by-step visual timeline */}
        <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
          {lifecycleStages.map((step) => (
            <div key={step.id} className="relative group">
              <div className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-[#0D93AA] ring-4 ring-white shadow-xs" />
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                <span className="text-sm font-bold text-slate-900">
                  {step.status}
                </span>
                <span className="text-xs font-mono text-slate-400">
                  {step.timestamp}
                </span>
              </div>
              <div className="mt-1">
                <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                  {step.actor}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Timestamps Footer */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-500">
          <div>
            <span className="font-medium text-slate-400 block">Created At</span>
            <span className="font-mono text-slate-700">{transaction.createdAt}</span>
          </div>
          <div>
            <span className="font-medium text-slate-400 block">Last Updated</span>
            <span className="font-mono text-slate-700">{transaction.updatedAt}</span>
          </div>
          <div>
            <span className="font-medium text-slate-400 block">Completed At</span>
            <span className="font-mono text-slate-700">{transaction.completedAt || 'In Progress / Pending'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
