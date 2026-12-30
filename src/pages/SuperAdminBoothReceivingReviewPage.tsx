import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LiveUnavailablePage } from '../components/admin/LiveUnavailablePage';
import { ProviderLogo } from '../components/cash-pickup/ProviderLogo';
import { CashPickupConfirmDialog } from '../components/cash-pickup/CashPickupConfirmDialog';
import { useCompactDirectory } from '../hooks/useCompactDirectory';
import {
  canApproveReceivingDestination,
  isHistoricalReceivingIdentifier,
} from '../auth/boothReceivingAccounts';
import {
  getAdminBoothReceivingAccount,
  listAdminBoothReceivingAccounts,
  reviewAdminBoothReceivingAccount,
} from '../services/boothReceivingAccountsService';
import {
  CASH_PICKUP_PHASE1_PROVIDERS,
  findPhase1Provider,
  identifierTypeLabel,
  historyActionLabel,
  vendorTypeLabel,
  verificationStatusLabel,
} from '../types/cashPickupPhase1';
import type { CashPickupCallableError } from '../types/cashPickupProviderConfiguration';
import type {
  BoothReceivingAccountDetail,
  BoothReceivingAccountListItem,
  ReceivingReviewAction,
} from '../types/boothReceivingAccounts';
import { formatZambiaReceivingMobile } from '../utils/zambiaReceivingMobile';
import { formatZambiaOperationalTime } from '../utils/zambiaDateTime';

function displayReceivingIdentifier(
  value: string | null | undefined,
  destinationType: string | null | undefined
): string {
  if (!value) return 'Unavailable';
  if (destinationType === 'agent_code') return value;
  return formatZambiaReceivingMobile(value);
}

function receivingIdentifierNoun(
  destinationType: string | null | undefined
): string {
  return destinationType === 'agent_code' ? 'Agent Code' : 'Mobile Number';
}

function asError(err: unknown): CashPickupCallableError {
  if (err && typeof err === 'object' && 'kind' in err && 'message' in err) {
    return err as CashPickupCallableError;
  }
  return { kind: 'unknown', message: 'Receiving number review is unavailable.' };
}

function entityLabel(name: string | null | undefined, id: string): string {
  return name ? `${name} (${id})` : id;
}

function reviewTitle(
  action: ReceivingReviewAction,
  destinationType?: string | null
): string {
  const noun = receivingIdentifierNoun(destinationType);
  if (action === 'approve') return `Approve Receiving ${noun}?`;
  if (action === 'reject') return `Reject Receiving ${noun}?`;
  return `Suspend Receiving ${noun}?`;
}

function reviewConfirmLabel(action: ReceivingReviewAction): string {
  if (action === 'approve') return 'Approve';
  if (action === 'reject') return 'Reject';
  return 'Suspend';
}

export const SuperAdminBoothReceivingReviewPage: React.FC = () => {
  const { currentUser } = useAuth();
  const params = useParams();
  if (currentUser?.role !== 'super_admin') {
    return (
      <LiveUnavailablePage title="Booth Receiving Numbers unavailable">
        <p className="text-xs text-gray-600">This page is available to Super Admin only.</p>
      </LiveUnavailablePage>
    );
  }
  if (params.businessId && params.storeId && params.boothId && params.vendorCode) {
    return (
      <AdminReceivingDetail
        businessId={params.businessId}
        storeId={params.storeId}
        boothId={params.boothId}
        vendorCode={params.vendorCode}
      />
    );
  }
  return <AdminReceivingDirectory />;
};

function AdminReceivingDirectory() {
  const compact = useCompactDirectory();
  const [rows, setRows] = useState<BoothReceivingAccountListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const accounts = await listAdminBoothReceivingAccounts(
        statusFilter === 'all' ? undefined : { verificationStatus: statusFilter }
      );
      if (id !== requestId.current) return;
      setRows(accounts);
    } catch (err) {
      if (id !== requestId.current) return;
      setRows([]);
      setError(asError(err).message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (providerFilter !== 'all' && row.vendorCode !== providerFilter) return false;
      if (!query) return true;
      return (
        row.businessId.toLowerCase().includes(query) ||
        row.storeId.toLowerCase().includes(query) ||
        row.boothId.toLowerCase().includes(query) ||
        row.vendorName.toLowerCase().includes(query) ||
        row.vendorCode.toLowerCase().includes(query) ||
        (row.businessName ?? '').toLowerCase().includes(query) ||
        (row.storeName ?? '').toLowerCase().includes(query) ||
        (row.boothName ?? '').toLowerCase().includes(query)
      );
    });
  }, [rows, search, providerFilter]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="sr-only">Booth Receiving Numbers</h1>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Business, Store, Booth or provider" className="rounded-lg border border-gray-200 px-3 py-2 text-sm" />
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
        <p className="text-sm text-gray-600">No receiving numbers match the current filters.</p>
      ) : compact ? (
        <div className="space-y-3">
          {filtered.map((row) => (
            <article
              key={`${row.businessId}-${row.storeId}-${row.boothId}-${row.vendorCode}`}
              className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <ProviderLogo vendorCode={row.vendorCode} vendorName={row.vendorName} />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#102025]">{row.vendorName}</div>
                    <div className="break-all text-xs text-gray-500">
                      {entityLabel(row.businessName, row.businessId)}
                    </div>
                  </div>
                </div>
                <Link
                  className="shrink-0 font-semibold text-[#0D93AA]"
                  to={`/super-admin/operations/booth-receiving-numbers/${row.businessId}/${row.storeId}/${row.boothId}/${row.vendorCode}`}
                >
                  Review
                </Link>
              </div>
              <dl className="mt-3 space-y-1 text-xs text-gray-600">
                <div>Business: {entityLabel(row.businessName, row.businessId)}</div>
                <div>Store: {entityLabel(row.storeName, row.storeId)}</div>
                <div>Booth: {entityLabel(row.boothName, row.boothId)}</div>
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
                <th className="px-3 py-2">Business</th>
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
                <tr key={`${row.businessId}-${row.storeId}-${row.boothId}-${row.vendorCode}`} className="border-t border-gray-100">
                  <td className="max-w-[12rem] break-words px-3 py-3">
                    <div>{row.businessName || row.businessId}</div>
                    {row.businessName ? <div className="text-gray-500">{row.businessId}</div> : null}
                  </td>
                  <td className="max-w-[12rem] break-words px-3 py-3">
                    <div>{row.storeName || row.storeId}</div>
                    {row.storeName ? <div className="text-gray-500">{row.storeId}</div> : null}
                  </td>
                  <td className="max-w-[12rem] break-words px-3 py-3">
                    <div>{row.boothName || row.boothId}</div>
                    {row.boothName ? <div className="text-gray-500">{row.boothId}</div> : null}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <ProviderLogo vendorCode={row.vendorCode} vendorName={row.vendorName} />
                      {row.vendorName}
                    </div>
                  </td>
                  <td className="px-3 py-2">{vendorTypeLabel(findPhase1Provider(row.vendorCode)?.vendorType)}</td>
                  <td className="px-3 py-2">{row.maskedDestination || '—'}</td>
                  <td className="px-3 py-2">{verificationStatusLabel(row.verificationStatus)}</td>
                  <td className="px-3 py-2">{formatZambiaOperationalTime(row.submittedAtIso)}</td>
                  <td className="px-3 py-2">
                    <Link
                      className="font-semibold text-[#0D93AA]"
                      to={`/super-admin/operations/booth-receiving-numbers/${row.businessId}/${row.storeId}/${row.boothId}/${row.vendorCode}`}
                    >
                      Review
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

function AdminReceivingDetail({
  businessId,
  storeId,
  boothId,
  vendorCode,
}: {
  businessId: string;
  storeId: string;
  boothId: string;
  vendorCode: string;
}) {
  const navigate = useNavigate();
  const [detail, setDetail] = useState<BoothReceivingAccountDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [action, setAction] = useState<ReceivingReviewAction | null>(null);
  const [reason, setReason] = useState('');
  const [conflict, setConflict] = useState(false);
  const [stale, setStale] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const next = await getAdminBoothReceivingAccount({
        businessId,
        storeId,
        boothId,
        vendorCode,
      });
      if (id !== requestId.current) return;
      setDetail(next);
      setConflict(false);
      setStale(false);
      setAction(null);
      setReason('');
    } catch (err) {
      if (id !== requestId.current) return;
      setDetail(null);
      setError(asError(err).message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [businessId, storeId, boothId, vendorCode]);

  useEffect(() => {
    void load();
    return () => {
      requestId.current += 1;
      setDetail(null);
    };
  }, [load]);

  const historical = isHistoricalReceivingIdentifier(detail?.destinationType ?? null);
  const approveAllowed =
    !!detail &&
    (detail.verificationStatus === 'unverified' ||
      detail.verificationStatus === 'pending_reverification') &&
    canApproveReceivingDestination({
      destinationType: detail.destinationType,
      destinationValue: detail.destinationValue,
    });

  const runReview = async () => {
    if (!detail || !action || stale) return;
    if (action === 'reject' && !reason.trim()) {
      setError('A rejection reason is required.');
      return;
    }
    if (action === 'approve' && !approveAllowed) {
      setError('Only a pending Zambia mobile number or Airtel Agent Code can be approved.');
      return;
    }
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await reviewAdminBoothReceivingAccount({
        businessId,
        storeId,
        boothId,
        vendorCode,
        expectedVersion: detail.version,
        action,
        reason: reason.trim() || undefined,
      });
      setAction(null);
      setReason('');
      await load();
    } catch (err) {
      const mapped = asError(err);
      setError(mapped.message);
      if (mapped.kind === 'conflict') {
        setConflict(true);
        setStale(true);
      }
    } finally {
      setSaving(false);
    }
  };

  const provider = findPhase1Provider(vendorCode);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6 lg:p-8">
      <button type="button" onClick={() => navigate('/super-admin/operations/booth-receiving-numbers')} className="text-xs font-semibold text-[#0D93AA]">
        Back to Booth Receiving Numbers
      </button>
      {loading ? (
        <p className="text-sm text-gray-600">Loading receiving number…</p>
      ) : error && !detail ? (
        <div className="rounded-2xl border border-red-100 bg-white p-4 text-sm text-red-700">{error}</div>
      ) : detail ? (
        <div className="space-y-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          {error && !action ? (
            <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-700">
              <p>{error}</p>
              {stale ? (
                <button
                  type="button"
                  onClick={() => void load()}
                  className="mt-2 rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white"
                >
                  Reload Latest Version
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="flex items-center gap-2">
            <ProviderLogo vendorCode={detail.vendorCode} vendorName={detail.vendorName} />
            <h1 className="text-lg font-bold text-[#102025]">{detail.vendorName}</h1>
          </div>
          <div className="text-sm">
            <div>Business</div>
            <div className="break-words font-semibold text-[#102025]">
              {detail.businessName || detail.businessId}
            </div>
            {detail.businessName ? (
              <div className="text-xs text-gray-500">{detail.businessId}</div>
            ) : null}
          </div>
          <div className="text-sm">
            <div>Store</div>
            <div className="break-words font-semibold text-[#102025]">
              {detail.storeName || detail.storeId}
            </div>
            {detail.storeName ? (
              <div className="text-xs text-gray-500">{detail.storeId}</div>
            ) : null}
          </div>
          <div className="text-sm">
            <div>Booth</div>
            <div className="break-words font-semibold text-[#102025]">
              {detail.boothName || detail.boothId}
            </div>
            {detail.boothName ? (
              <div className="text-xs text-gray-500">{detail.boothId}</div>
            ) : null}
          </div>
          <p className="text-sm">Provider type: {vendorTypeLabel(provider?.vendorType)}</p>
          <p className="text-sm">Status: {verificationStatusLabel(detail.verificationStatus)}</p>
          <p className="text-sm">Identifier type: {identifierTypeLabel(detail.destinationType)}</p>
          {historical ? (
            <p className="text-sm">
              Historical identifier:{' '}
              {detail.destinationValue || detail.verifiedDestinationValue || 'Unavailable'}
            </p>
          ) : detail.verificationStatus === 'pending_reverification' ? (
            <>
              <p className="text-sm">
                Current Verified {receivingIdentifierNoun(detail.destinationType)}:{' '}
                {displayReceivingIdentifier(
                  detail.verifiedDestinationValue,
                  detail.destinationType
                )}
              </p>
              <p className="text-sm">
                Pending Replacement {receivingIdentifierNoun(detail.destinationType)}:{' '}
                {displayReceivingIdentifier(
                  detail.pendingDestinationValue,
                  detail.destinationType
                )}
              </p>
            </>
          ) : detail.verificationStatus === 'verified' ? (
            <p className="text-sm">
              Current Verified {receivingIdentifierNoun(detail.destinationType)}:{' '}
              {displayReceivingIdentifier(
                detail.verifiedDestinationValue,
                detail.destinationType
              )}
            </p>
          ) : (
            <p className="text-sm">
              Submitted Receiving {receivingIdentifierNoun(detail.destinationType)}:{' '}
              {displayReceivingIdentifier(
                detail.pendingDestinationValue || detail.destinationValue,
                detail.destinationType
              )}
            </p>
          )}
          <p className="text-sm">Submitted: {formatZambiaOperationalTime(detail.submittedAtIso)}</p>
          <p className="text-sm">Version: {detail.version}</p>
          {detail.rejectionReason ? <p className="text-sm text-red-700">Review reason: {detail.rejectionReason}</p> : null}
          {historical ? (
            <p className="text-xs text-gray-600">
              Historical identifiers remain readable and cannot be approved as a new mobile-number destination.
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
          <div className="flex flex-wrap gap-2">
            {approveAllowed ? (
              <button type="button" disabled={saving || stale} onClick={() => setAction('approve')} className="rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white">
                Approve
              </button>
            ) : null}
            {detail.verificationStatus === 'unverified' ||
            detail.verificationStatus === 'pending_reverification' ? (
              <button type="button" disabled={saving || stale} onClick={() => setAction('reject')} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold">
                Reject
              </button>
            ) : null}
            {detail.verificationStatus === 'verified' ? (
              <button type="button" disabled={saving || stale} onClick={() => setAction('suspend')} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                Suspend
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {action && detail ? (
        <CashPickupConfirmDialog
          title={reviewTitle(action, detail.destinationType)}
          confirmLabel={reviewConfirmLabel(action)}
          destructive={action === 'reject' || action === 'suspend'}
          details={[
            { label: 'Business', value: entityLabel(detail.businessName, detail.businessId) },
            { label: 'Store', value: entityLabel(detail.storeName, detail.storeId) },
            { label: 'Booth', value: entityLabel(detail.boothName, detail.boothId) },
            { label: 'Provider', value: detail.vendorName },
            {
              label:
                detail.verificationStatus === 'pending_reverification'
                  ? 'Pending replacement number'
                  : 'Receiving number',
              value: detail.maskedDestination || '—',
            },
            { label: 'Record version', value: String(detail.version) },
          ]}
          guidance={
            action === 'approve'
              ? 'Approval records Super Admin review of the submitted Booth mobile number.'
              : action === 'suspend'
                ? 'Suspension stops this verified receiving number from remaining active for review purposes.'
                : undefined
          }
          reason={reason}
          onReasonChange={setReason}
          reasonRequired={action === 'reject'}
          saving={saving}
          conflictMessage={conflict ? error : null}
          onCancel={() => {
            setAction(null);
            setReason('');
            setConflict(false);
          }}
          onConfirm={() => void runReview()}
          onReload={() => void load()}
        />
      ) : null}
    </div>
  );
}
