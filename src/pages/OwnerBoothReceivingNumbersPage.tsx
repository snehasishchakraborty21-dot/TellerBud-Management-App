import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LiveUnavailablePage } from '../components/admin/LiveUnavailablePage';
import { ProviderLogo } from '../components/cash-pickup/ProviderLogo';
import { ZambiaMobileNumberInput } from '../components/cash-pickup/ZambiaMobileNumberInput';
import { useCompactDirectory } from '../hooks/useCompactDirectory';
import { listAllBusinessBooths } from '../services/businessBoothsService';
import { listAllBusinessStores } from '../services/businessStoresService';
import {
  getBusinessOwnerBoothReceivingAccount,
  getBusinessOwnerCashPickupProviderApprovals,
  listBusinessOwnerBoothReceivingAccounts,
  submitBusinessOwnerBoothReceivingAccount,
} from '../services/boothReceivingAccountsService';
import {
  CASH_PICKUP_PHASE1_PROVIDERS,
  findPhase1Provider,
  historyActionLabel,
  identifierTypeLabel,
  vendorTypeLabel,
  verificationStatusLabel,
} from '../types/cashPickupPhase1';
import type { CashPickupCallableError } from '../types/cashPickupProviderConfiguration';
import type { BoothReceivingAccountDetail, BoothReceivingAccountListItem } from '../types/boothReceivingAccounts';
import type { BusinessBoothListItem } from '../types/businessBooths';
import type { BusinessStoreListItem } from '../types/businessStores';
import type { BusinessOwnerApprovedProvider } from '../auth/boothReceivingAccounts';
import {
  applyZambiaMobileInput,
  formatZambiaReceivingMobile,
} from '../utils/zambiaReceivingMobile';
import { isHistoricalReceivingIdentifier } from '../auth/boothReceivingAccounts';
import { formatZambiaOperationalTime } from '../utils/zambiaDateTime';

function asError(err: unknown): CashPickupCallableError {
  if (err && typeof err === 'object' && 'kind' in err && 'message' in err) {
    return err as CashPickupCallableError;
  }
  return { kind: 'unknown', message: 'Receiving mobile numbers are unavailable.' };
}

function displayReceivingNumber(
  value: string | null | undefined,
  destinationTypeOrHistorical: string | boolean | null = false
): string {
  if (!value) return 'Unavailable';
  if (
    destinationTypeOrHistorical === true ||
    destinationTypeOrHistorical === 'agent_code' ||
    destinationTypeOrHistorical === 'bank_account' ||
    destinationTypeOrHistorical === 'merchant_id'
  ) {
    return value;
  }
  return formatZambiaReceivingMobile(value);
}

export const OwnerBoothReceivingNumbersPage: React.FC = () => {
  const { currentUser } = useAuth();
  const params = useParams();
  if (currentUser?.role !== 'business_owner') {
    return (
      <LiveUnavailablePage title="Receiving Mobile Numbers unavailable">
        <p className="text-xs text-gray-600">
          Receiving mobile numbers can be managed by the Business Owner only.
        </p>
      </LiveUnavailablePage>
    );
  }
  if (params.storeId && params.boothId && params.vendorCode) {
    return (
      <OwnerReceivingDetail
        storeId={params.storeId}
        boothId={params.boothId}
        vendorCode={params.vendorCode}
      />
    );
  }
  return <OwnerReceivingDirectory />;
};

function OwnerReceivingDirectory() {
  const compact = useCompactDirectory();
  const [stores, setStores] = useState<BusinessStoreListItem[]>([]);
  const [booths, setBooths] = useState<BusinessBoothListItem[]>([]);
  const [rows, setRows] = useState<BoothReceivingAccountListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [storeFilter, setStoreFilter] = useState('all');
  const [boothFilter, setBoothFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const storeList = await listAllBusinessStores({ status: 'Active' });
      const collected: BoothReceivingAccountListItem[] = [];
      const collectedBooths: BusinessBoothListItem[] = [];
      for (const store of storeList) {
        const boothList = await listAllBusinessBooths({
          storeId: store.storeId,
          status: 'Active',
        });
        collectedBooths.push(...boothList);
        for (const booth of boothList) {
          const accounts = await listBusinessOwnerBoothReceivingAccounts({
            storeId: store.storeId,
            boothId: booth.boothId,
          });
          for (const account of accounts) {
            collected.push({
              ...account,
              storeName: store.storeName,
              boothName: booth.boothName,
              vendorType: findPhase1Provider(account.vendorCode)?.vendorType ?? null,
            });
          }
        }
      }
      if (id !== requestId.current) return;
      setStores(storeList);
      setBooths(collectedBooths);
      setRows(collected);
    } catch (err) {
      if (id !== requestId.current) return;
      setRows([]);
      setError(asError(err).message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  const boothOptions = useMemo(
    () =>
      booths
        .filter((booth) => storeFilter === 'all' || booth.storeId === storeFilter)
        .map((booth) => [booth.boothId, booth.boothName] as const),
    [booths, storeFilter]
  );

  const filtered = rows.filter((row) => {
    if (storeFilter !== 'all' && row.storeId !== storeFilter) return false;
    if (boothFilter !== 'all' && row.boothId !== boothFilter) return false;
    if (providerFilter !== 'all' && row.vendorCode !== providerFilter) return false;
    if (statusFilter !== 'all' && row.verificationStatus !== statusFilter) return false;
    return true;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="sr-only">Receiving Mobile Numbers</h1>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <Link
            to="/business-owner/organization/receiving-numbers/register"
            className="rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white"
          >
            Register number
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <select value={storeFilter} onChange={(e) => setStoreFilter(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
          <option value="all">All stores</option>
          {stores.map((store) => (
            <option key={store.storeId} value={store.storeId}>{store.storeName}</option>
          ))}
        </select>
        <select value={boothFilter} onChange={(e) => setBoothFilter(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
          <option value="all">All booths</option>
          {boothOptions.map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
        <select value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
          <option value="all">All providers</option>
          {CASH_PICKUP_PHASE1_PROVIDERS.map((provider) => (
            <option key={provider.vendorCode} value={provider.vendorCode}>{provider.vendorName}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
          <option value="all">All statuses</option>
          <option value="unverified">Pending Review</option>
          <option value="pending_reverification">Replacement pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>
      {loading ? (
        <p className="text-sm text-gray-600">Loading receiving numbers…</p>
      ) : error ? (
        <div className="rounded-2xl border border-red-100 bg-white p-4 text-sm text-red-700">{error}</div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-gray-600">No receiving numbers have been submitted yet.</p>
      ) : compact ? (
        <div className="space-y-3">
          {filtered.map((row) => (
            <article
              key={`${row.storeId}-${row.boothId}-${row.vendorCode}`}
              className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <ProviderLogo vendorCode={row.vendorCode} vendorName={row.vendorName} />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#102025]">{row.vendorName}</div>
                    <div className="break-words text-xs text-gray-500">
                      {row.storeName || row.storeId} · {row.boothName || row.boothId}
                    </div>
                  </div>
                </div>
                <Link
                  className="shrink-0 font-semibold text-[#0D93AA]"
                  to={`/business-owner/organization/receiving-numbers/${row.storeId}/${row.boothId}/${row.vendorCode}`}
                >
                  Open
                </Link>
              </div>
              <dl className="mt-3 space-y-1 text-xs text-gray-600">
                <div>Receiving number: {row.maskedDestination || '—'}</div>
                <div>Status: {verificationStatusLabel(row.verificationStatus)}</div>
                <div>Submitted: {formatZambiaOperationalTime(row.submittedAtIso)}</div>
              </dl>
            </article>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2">Store</th>
                <th className="px-3 py-2">Booth</th>
                <th className="px-3 py-2">Provider</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Receiving number</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Submitted</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={`${row.storeId}-${row.boothId}-${row.vendorCode}`} className="border-t border-gray-100">
                  <td className="max-w-[12rem] break-words px-3 py-3">{row.storeName || row.storeId}</td>
                  <td className="max-w-[12rem] break-words px-3 py-3">{row.boothName || row.boothId}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <ProviderLogo vendorCode={row.vendorCode} vendorName={row.vendorName} />
                      {row.vendorName}
                    </div>
                  </td>
                  <td className="px-3 py-3">{vendorTypeLabel(row.vendorType)}</td>
                  <td className="px-3 py-3">{row.maskedDestination || '—'}</td>
                  <td className="px-3 py-3">{verificationStatusLabel(row.verificationStatus)}</td>
                  <td className="px-3 py-3">{formatZambiaOperationalTime(row.submittedAtIso)}</td>
                  <td className="px-3 py-3">
                    <Link
                      className="font-semibold text-[#0D93AA]"
                      to={`/business-owner/organization/receiving-numbers/${row.storeId}/${row.boothId}/${row.vendorCode}`}
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export const OwnerBoothReceivingRegisterPage: React.FC = () => {
  const { currentUser } = useAuth();
  if (currentUser?.role !== 'business_owner') {
    return (
      <LiveUnavailablePage title="Receiving Mobile Numbers unavailable">
        <p className="text-xs text-gray-600">
          Receiving mobile numbers can be managed by the Business Owner only.
        </p>
      </LiveUnavailablePage>
    );
  }
  return <OwnerReceivingForm />;
};

function ownerActionLabel(detail: BoothReceivingAccountDetail): string | null {
  if (isHistoricalReceivingIdentifier(detail.destinationType)) return null;
  if (detail.verificationStatus === 'suspended' || detail.suspensionStatus === 'suspended') {
    return null;
  }
  if (detail.verificationStatus === 'unverified') return 'Edit Pending Submission';
  if (detail.verificationStatus === 'rejected') return 'Correct and Resubmit';
  if (detail.verificationStatus === 'verified') return 'Request Number Replacement';
  if (detail.verificationStatus === 'pending_reverification') return 'Edit Pending Submission';
  return null;
}

function OwnerReceivingForm({
  initial,
}: {
  initial?: BoothReceivingAccountDetail | null;
}) {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const businessId = currentUser?.businessId ?? '';
  const locked = Boolean(initial);
  const replacement = initial?.verificationStatus === 'verified';
  const [stores, setStores] = useState<BusinessStoreListItem[]>([]);
  const [booths, setBooths] = useState<BusinessBoothListItem[]>([]);
  const [storeId, setStoreId] = useState(initial?.storeId ?? '');
  const [boothId, setBoothId] = useState(initial?.boothId ?? '');
  const [category, setCategory] = useState<'mno' | 'bank'>(
    findPhase1Provider(initial?.vendorCode ?? '')?.vendorType ?? 'mno'
  );
  const [vendorCode, setVendorCode] = useState(initial?.vendorCode ?? '');
  const [destinationType, setDestinationType] = useState<'msisdn' | 'agent_code'>(
    initial?.destinationType === 'agent_code' ? 'agent_code' : 'msisdn'
  );
  const [agentCode, setAgentCode] = useState(
    initial?.destinationType === 'agent_code'
      ? initial.pendingDestinationValue ?? initial.destinationValue ?? ''
      : ''
  );
  const [localDigits, setLocalDigits] = useState('');
  const [canonical, setCanonical] = useState<string | null>(null);
  const [mobileError, setMobileError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState(initial?.displayName ?? '');
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [stale, setStale] = useState(false);
  const [expectedVersion, setExpectedVersion] = useState(initial?.version ?? 0);
  const [approvedProviders, setApprovedProviders] = useState<BusinessOwnerApprovedProvider[]>([]);
  const [approvalsLoading, setApprovalsLoading] = useState(!locked);
  const [approvalsError, setApprovalsError] = useState<string | null>(null);
  const [blockedVendorCode, setBlockedVendorCode] = useState<string | null>(null);
  const approvalsRequestId = useRef(0);
  const sessionKey = `${currentUser?.uid ?? ''}|${businessId}`;

  const loadApprovals = useCallback(async () => {
    if (locked) return;
    const id = ++approvalsRequestId.current;
    setApprovalsLoading(true);
    setApprovalsError(null);
    try {
      const result = await getBusinessOwnerCashPickupProviderApprovals();
      if (id !== approvalsRequestId.current) return;
      if (businessId && result.businessId !== businessId) {
        setApprovedProviders([]);
        setVendorCode('');
        setApprovalsError('Approved providers are unavailable.');
        return;
      }
      setApprovedProviders(result.providers);
    } catch (err) {
      if (id !== approvalsRequestId.current) return;
      setApprovedProviders([]);
      setVendorCode('');
      setApprovalsError(asError(err).message || 'Approved providers are unavailable.');
    } finally {
      if (id === approvalsRequestId.current) setApprovalsLoading(false);
    }
  }, [businessId, locked]);

  useEffect(() => {
    approvalsRequestId.current += 1;
    setApprovedProviders([]);
    setApprovalsError(null);
    if (!locked) {
      setVendorCode('');
      void loadApprovals();
    }
    return () => {
      approvalsRequestId.current += 1;
    };
  }, [sessionKey, loadApprovals, locked]);

  useEffect(() => {
    if (
      !initial ||
      replacement ||
      initial.destinationType !== 'msisdn'
    ) {
      return;
    }
    setDestinationType('msisdn');
    const submitted =
      initial.pendingDestinationValue ??
      (initial.verificationStatus === 'unverified' ||
      initial.verificationStatus === 'rejected' ||
      initial.verificationStatus === 'pending_reverification'
        ? initial.destinationValue
        : null);
    if (!submitted) return;
    const next = applyZambiaMobileInput(submitted);
    setLocalDigits(next.localDigits);
    setCanonical(next.canonical);
    setMobileError(next.error);
  }, [initial, replacement]);

  useEffect(() => {
    void listAllBusinessStores({ status: 'Active' })
      .then((storeList) => setStores(storeList))
      .catch((err) => setError(asError(err).message));
  }, []);

  useEffect(() => {
    if (!storeId) {
      setBooths([]);
      return;
    }
    void listAllBusinessBooths({ storeId, status: 'Active' })
      .then((boothList) => setBooths(boothList))
      .catch((err) => setError(asError(err).message));
  }, [storeId]);

  useEffect(() => {
    if (!storeId || !boothId || !vendorCode || initial) return;
    void getBusinessOwnerBoothReceivingAccount({ storeId, boothId, vendorCode })
      .then((account) => setExpectedVersion(account.version))
      .catch((err) => {
        const mapped = asError(err);
        if (mapped.kind === 'not_found') {
          setExpectedVersion(0);
          return;
        }
        setError(mapped.message);
      });
  }, [storeId, boothId, vendorCode, initial]);

  const providers = approvedProviders.filter(
    (provider) => provider.vendorType === category
  );
  const selectedApproved =
    Boolean(vendorCode) &&
    providers.some((provider) => provider.vendorCode === vendorCode) &&
    vendorCode !== blockedVendorCode;
  const providerReady = locked ? Boolean(vendorCode) : selectedApproved;
  const airtelAgentCodeAllowed = vendorCode === 'AIRTEL-ZM';
  const identifierReady =
    destinationType === 'agent_code'
      ? airtelAgentCodeAllowed &&
        agentCode.trim() !== '' &&
        !/^TB-[A-Z]{3}-\d{6}$/i.test(agentCode.trim())
      : Boolean(canonical && !mobileError);
  const reviewReady = Boolean(
    storeId &&
      boothId &&
      providerReady &&
      identifierReady &&
      !stale &&
      (locked || (!approvalsLoading && !approvalsError && providers.length > 0))
  );
  const currentVerified = replacement
    ? initial?.verifiedDestinationValue ?? null
    : null;

  useEffect(() => {
    if (locked || !vendorCode) return;
    if (!providers.some((provider) => provider.vendorCode === vendorCode)) {
      setVendorCode('');
    }
  }, [locked, providers, vendorCode]);

  const reloadLatest = async () => {
    if (!storeId || !boothId || !vendorCode) return;
    try {
      const account = await getBusinessOwnerBoothReceivingAccount({
        storeId,
        boothId,
        vendorCode,
      });
      setExpectedVersion(account.version);
      setStale(false);
      setError(null);
      setReviewing(false);
    } catch (err) {
      setError(asError(err).message);
    }
  };

  const submit = async () => {
    if (saving) return;
    if (stale) {
      setError('Reload the latest version before submitting again.');
      return;
    }
    if (!storeId) return setError('Select a Store.');
    if (!boothId) return setError('Select a Booth.');
    if (!vendorCode || vendorCode === blockedVendorCode) {
      return setError('Select a provider.');
    }
    if (!locked && !selectedApproved) {
      return setError('Select an approved provider.');
    }
    if (destinationType === 'agent_code') {
      if (!airtelAgentCodeAllowed) {
        return setError('Agent Code receiving destinations are available only for Airtel Money.');
      }
      if (!agentCode.trim() || /^TB-[A-Z]{3}-\d{6}$/i.test(agentCode.trim())) {
        return setError('Enter the provider-issued Agent Code. A TellerBud Agent ID cannot be used.');
      }
    } else if (!canonical) {
      return setError('Enter a valid Zambia mobile number.');
    }
    setSaving(true);
    setError(null);
    try {
      const result = await submitBusinessOwnerBoothReceivingAccount({
        storeId,
        boothId,
        vendorCode,
        destinationType,
        destinationValue:
          destinationType === 'agent_code' ? agentCode.trim() : canonical ?? '',
        displayName: displayName.trim() || null,
        expectedVersion,
      });
      navigate(
        `/business-owner/organization/receiving-numbers/${result.storeId}/${result.boothId}/${result.vendorCode}`
      );
    } catch (err) {
      const mapped = asError(err);
      setError(mapped.message);
      if (mapped.kind === 'conflict') setStale(true);
      if (
        mapped.reason === 'provider_not_approved' ||
        mapped.message === 'This provider is not approved for the Business.'
      ) {
        setBlockedVendorCode(vendorCode);
        setVendorCode('');
        setReviewing(false);
        void loadApprovals();
      }
    } finally {
      setSaving(false);
    }
  };

  const storeLabel =
    stores.find((store) => store.storeId === storeId)?.storeName || storeId;
  const boothLabel =
    booths.find((booth) => booth.boothId === boothId)?.boothName || boothId;
  const providerLabel =
    findPhase1Provider(vendorCode)?.vendorName ||
    initial?.vendorName ||
    vendorCode;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6 lg:p-8">
      <button type="button" onClick={() => navigate('/business-owner/organization/receiving-numbers')} className="text-xs font-semibold text-[#0D93AA]">
        Back to Receiving Mobile Numbers
      </button>
      <h1
        className={
          replacement || initial
            ? 'text-lg font-bold text-[#102025]'
            : 'sr-only'
        }
      >
        {replacement
          ? 'Request number replacement'
          : initial
            ? 'Update receiving mobile number'
            : 'Register receiving mobile number'}
      </h1>
      {error ? (
        <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-700">
          <p>{error}</p>
          {stale ? (
            <button
              type="button"
              onClick={() => void reloadLatest()}
              className="mt-2 rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white"
            >
              Reload Latest Version
            </button>
          ) : null}
        </div>
      ) : null}
      {!reviewing ? (
        <form
          className="space-y-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
          onSubmit={(event) => {
            event.preventDefault();
            if (!reviewReady) {
              setError(
                destinationType === 'agent_code'
                  ? 'Enter the provider-issued Agent Code.'
                  : !canonical
                    ? 'Enter a valid Zambia mobile number.'
                    : 'Complete the required selections.'
              );
              return;
            }
            setReviewing(true);
          }}
        >
          {locked ? (
            <>
              <p className="text-sm">
                <span className="text-xs font-semibold">Store: </span>
                {storeLabel}
              </p>
              <p className="text-sm">
                <span className="text-xs font-semibold">Booth: </span>
                {boothLabel}
              </p>
              <p className="text-sm">
                <span className="text-xs font-semibold">Provider type: </span>
                {vendorTypeLabel(category)}
              </p>
              <p className="text-sm">
                <span className="text-xs font-semibold">Provider: </span>
                {providerLabel}
              </p>
            </>
          ) : (
            <>
              <label className="block text-xs font-semibold">
                Store
                <select value={storeId} onChange={(e) => { setStoreId(e.target.value); setBoothId(''); }} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal">
                  <option value="">Select Store</option>
                  {stores.map((store) => (
                    <option key={store.storeId} value={store.storeId}>{store.storeName}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold">
                Booth
                <select disabled={!storeId} value={boothId} onChange={(e) => setBoothId(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal">
                  <option value="">Select Booth</option>
                  {booths.map((booth) => (
                    <option key={booth.boothId} value={booth.boothId}>{booth.boothName}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold">
                Provider type
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value as 'mno' | 'bank');
                    setVendorCode('');
                  }}
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                >
                  <option value="mno">MNO</option>
                  <option value="bank">Bank</option>
                </select>
              </label>
              <label className="block text-xs font-semibold">
                Provider
                <select
                  disabled={approvalsLoading || Boolean(approvalsError) || providers.length === 0}
                  value={vendorCode}
                  onChange={(e) => {
                    setVendorCode(e.target.value);
                    if (e.target.value !== 'AIRTEL-ZM') {
                      setDestinationType('msisdn');
                      setAgentCode('');
                    }
                    if (e.target.value !== blockedVendorCode) {
                      setBlockedVendorCode(null);
                    }
                  }}
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                >
                  <option value="">Select provider</option>
                  {providers.map((provider) => (
                    <option key={provider.vendorCode} value={provider.vendorCode}>{provider.vendorName}</option>
                  ))}
                </select>
              </label>
              {approvalsLoading ? (
                <p className="text-xs font-normal text-gray-600">Loading approved providers…</p>
              ) : approvalsError ? (
                <div className="space-y-2">
                  <p className="text-xs text-red-700">{approvalsError}</p>
                  <button
                    type="button"
                    onClick={() => void loadApprovals()}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    Retry
                  </button>
                </div>
              ) : providers.length === 0 ? (
                <p className="text-xs font-normal text-gray-600">
                  No approved providers are available.
                </p>
              ) : (
                <p className="text-xs font-normal text-gray-600">
                  Only providers approved for this Business can be submitted.
                </p>
              )}
            </>
          )}
          {replacement ? (
            <p className="text-sm">
              Current Verified{' '}
              {initial?.destinationType === 'agent_code' ? 'Agent Code' : 'Mobile Number'}:{' '}
              {displayReceivingNumber(currentVerified, initial?.destinationType)}
            </p>
          ) : null}
          {airtelAgentCodeAllowed ? (
            <label className="block text-xs font-semibold">
              Receiving identifier type
              <select
                value={destinationType}
                onChange={(e) => {
                  const next = e.target.value as 'msisdn' | 'agent_code';
                  setDestinationType(next);
                  setCanonical(null);
                  setLocalDigits('');
                  setMobileError(null);
                  if (next !== 'agent_code') setAgentCode('');
                }}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              >
                <option value="msisdn">Registered Agent mobile number</option>
                <option value="agent_code">Provider-issued Agent Code</option>
              </select>
            </label>
          ) : null}
          {destinationType === 'agent_code' ? (
            <label className="block text-xs font-semibold">
              Agent Code
              <input
                value={agentCode}
                onChange={(e) => setAgentCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                autoComplete="off"
              />
            </label>
          ) : (
            <ZambiaMobileNumberInput
              label={replacement ? 'New Receiving Mobile Number' : 'Receiving mobile number'}
              value={localDigits}
              error={mobileError}
              onChange={(next) => {
                setLocalDigits(next.localDigits);
                setCanonical(next.canonical);
                setMobileError(next.error);
              }}
            />
          )}
          <label className="block text-xs font-semibold">
            Display name (optional)
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal" />
          </label>
          <button
            type="submit"
            disabled={!reviewReady}
            className="rounded-lg bg-[#0D93AA] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
          >
            Review
          </button>
        </form>
      ) : (
        <div className="space-y-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-sm">Store: {storeLabel}</p>
          <p className="text-sm">Booth: {boothLabel}</p>
          <p className="text-sm">Provider: {providerLabel}</p>
          {replacement ? (
            <p className="text-sm">
              Current Verified{' '}
              {initial?.destinationType === 'agent_code' ? 'Agent Code' : 'Mobile Number'}:{' '}
              {displayReceivingNumber(currentVerified, initial?.destinationType)}
            </p>
          ) : null}
          <p className="text-sm">
            {destinationType === 'agent_code'
              ? replacement
                ? 'New Agent Code'
                : 'Agent Code'
              : replacement
                ? 'New receiving mobile number'
                : 'Receiving mobile number'}
            :{' '}
            {destinationType === 'agent_code'
              ? agentCode.trim()
              : canonical
                ? formatZambiaReceivingMobile(canonical)
                : localDigits}
          </p>
          {displayName ? <p className="text-sm">Display name: {displayName}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setReviewing(false)} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold">Edit</button>
            <button type="button" disabled={saving || stale} onClick={() => void submit()} className="rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">
              Submit for review
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function OwnerReceivingDetail({
  storeId,
  boothId,
  vendorCode,
}: {
  storeId: string;
  boothId: string;
  vendorCode: string;
}) {
  const [detail, setDetail] = useState<BoothReceivingAccountDetail | null>(null);
  const [storeName, setStoreName] = useState<string | null>(null);
  const [boothName, setBoothName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const next = await getBusinessOwnerBoothReceivingAccount({ storeId, boothId, vendorCode });
      if (id !== requestId.current) return;
      setDetail(next);
      try {
        const stores = await listAllBusinessStores({ status: 'Active' });
        const booths = await listAllBusinessBooths({ storeId, status: 'Active' });
        if (id !== requestId.current) return;
        setStoreName(stores.find((store) => store.storeId === storeId)?.storeName ?? null);
        setBoothName(booths.find((booth) => booth.boothId === boothId)?.boothName ?? null);
      } catch {
        if (id !== requestId.current) return;
        setStoreName(null);
        setBoothName(null);
      }
    } catch (err) {
      if (id !== requestId.current) return;
      setDetail(null);
      setError(asError(err).message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [storeId, boothId, vendorCode]);

  useEffect(() => {
    void load();
    return () => {
      requestId.current += 1;
      setDetail(null);
    };
  }, [load]);

  if (editing && detail) {
    return <OwnerReceivingForm initial={detail} />;
  }

  const historical = isHistoricalReceivingIdentifier(detail?.destinationType ?? null);
  const actionLabel = detail ? ownerActionLabel(detail) : null;
  const pendingReplacement = detail?.verificationStatus === 'pending_reverification';
  const initialPending = detail?.verificationStatus === 'unverified';
  const provider = findPhase1Provider(vendorCode);
  const verifiedNumber = detail?.verifiedDestinationValue ?? null;
  const pendingNumber = detail?.pendingDestinationValue ?? null;
  const submittedNumber =
    pendingNumber ??
    (initialPending || detail?.verificationStatus === 'rejected'
      ? detail?.destinationValue ?? null
      : null);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6 lg:p-8">
      <Link to="/business-owner/organization/receiving-numbers" className="text-xs font-semibold text-[#0D93AA]">
        Back to Receiving Mobile Numbers
      </Link>
      {loading ? (
        <p className="text-sm text-gray-600">Loading receiving number…</p>
      ) : error ? (
        <div className="rounded-2xl border border-red-100 bg-white p-4 text-sm text-red-700">{error}</div>
      ) : detail ? (
        <div className="space-y-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <ProviderLogo vendorCode={detail.vendorCode} vendorName={detail.vendorName} />
            <h1 className="text-lg font-bold text-[#102025]">{detail.vendorName}</h1>
          </div>
          <p className="text-sm">Store: {storeName || storeId}</p>
          <p className="text-sm">Booth: {boothName || boothId}</p>
          <p className="text-sm">Provider type: {vendorTypeLabel(provider?.vendorType)}</p>
          <p className="text-sm">Status: {verificationStatusLabel(detail.verificationStatus)}</p>
          <p className="text-sm">Identifier type: {identifierTypeLabel(detail.destinationType)}</p>
          {pendingReplacement ? (
            <>
              <p className="text-sm">
                Current Verified{' '}
                {detail.destinationType === 'agent_code' ? 'Agent Code' : 'Mobile Number'}:{' '}
                {displayReceivingNumber(verifiedNumber, detail.destinationType)}
              </p>
              <p className="text-sm">
                Pending Replacement{' '}
                {detail.destinationType === 'agent_code' ? 'Agent Code' : 'Mobile Number'}
                :{' '}
                {displayReceivingNumber(
                  pendingNumber ?? submittedNumber,
                  historical ? true : detail.destinationType
                )}
              </p>
            </>
          ) : initialPending ? (
            <p className="text-sm">
              Submitted Receiving{' '}
              {detail.destinationType === 'agent_code' ? 'Agent Code' : 'Mobile Number'}:{' '}
              {displayReceivingNumber(
                submittedNumber,
                historical ? true : detail.destinationType
              )}
            </p>
          ) : detail.verificationStatus === 'verified' ||
            (detail.verificationStatus === 'rejected' && verifiedNumber) ? (
            <p className="text-sm">
              Current Verified{' '}
              {detail.destinationType === 'agent_code' ? 'Agent Code' : 'Mobile Number'}:{' '}
              {displayReceivingNumber(
                verifiedNumber,
                historical ? true : detail.destinationType
              )}
            </p>
          ) : historical ? (
            <p className="text-sm">
              Historical identifier:{' '}
              {displayReceivingNumber(detail.destinationValue, true)}
            </p>
          ) : (
            <p className="text-sm">
              Receiving mobile number:{' '}
              {displayReceivingNumber(detail.destinationValue, detail.destinationType)}
            </p>
          )}
          <p className="text-sm">Submitted: {formatZambiaOperationalTime(detail.submittedAtIso)}</p>
          {detail.rejectionReason ? (
            <p className="text-sm text-red-700">Review reason: {detail.rejectionReason}</p>
          ) : null}
          <p className="text-xs text-gray-500">Version {detail.version}</p>
          {historical ? (
            <p className="text-xs text-gray-600">Historical identifiers remain read-only.</p>
          ) : null}
          {detail.verificationStatus === 'suspended' ? (
            <p className="text-xs text-gray-600">
              This receiving number is suspended and cannot be replaced.
            </p>
          ) : null}
          {detail.history.length ? (
            <ul className="space-y-1 text-xs text-gray-600">
              {detail.history.map((entry, index) => (
                <li key={`${entry.action}-${index}`}>
                  {historyActionLabel(entry.action)} · v{entry.version ?? '—'} ·{' '}
                  {formatZambiaOperationalTime(entry.atIso)}
                </li>
              ))}
            </ul>
          ) : null}
          {actionLabel ? (
            <button type="button" onClick={() => setEditing(true)} className="rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white">
              {actionLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
