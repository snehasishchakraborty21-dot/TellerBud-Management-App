import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCompactDirectory } from '../hooks/useCompactDirectory';
import { ProviderLogo } from '../components/cash-pickup/ProviderLogo';
import {
  disputeDetailPath,
  displayOrDash,
  escalationStatusLabel,
  financialRestrictionLabel,
  formatDisputeAmountNgwee,
  formatDisputeTime,
  investigationStateLabel,
  isDeadlinePassed,
  listIssueCategory,
  mapDisputeCallableError,
  transactionTypeLabel,
} from '../auth/cashPickupDisputes';
import {
  getCashPickupDisputeCounts,
  listCashPickupDisputes,
} from '../services/cashPickupDisputeService';
import { CASH_PICKUP_PHASE1_PROVIDERS } from '../types/cashPickupPhase1';
import type {
  CashPickupDisputeCounts,
  CashPickupDisputeListFilters,
  CashPickupDisputeListItem,
  DisputeCallableError,
  DisputeInvestigationState,
  DisputeTransactionType,
} from '../types/cashPickupDisputes';
import { DISPUTE_INVESTIGATION_STATES } from '../types/cashPickupDisputes';

const PAGE_SIZES = [10, 20, 50];

function readFilters(params: URLSearchParams): CashPickupDisputeListFilters {
  const investigationState = params.get('investigationState');
  const escalated = params.get('escalated');
  const transactionType = params.get('transactionType');
  const pageSize = Number(params.get('pageSize') || '20');
  return {
    pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : 20,
    investigationState:
      investigationState &&
      (DISPUTE_INVESTIGATION_STATES as readonly string[]).includes(investigationState)
        ? (investigationState as DisputeInvestigationState)
        : null,
    escalated: escalated === 'true' ? true : escalated === 'false' ? false : null,
    transactionType:
      transactionType === 'deposit' || transactionType === 'withdrawal'
        ? transactionType
        : null,
    providerCode: params.get('providerCode'),
    responsibleAgentId: params.get('responsibleAgentId'),
    businessId: params.get('businessId'),
    storeId: params.get('storeId'),
    boothId: params.get('boothId'),
    publicRequestReference: params.get('publicRequestReference'),
    disputeId: params.get('disputeId'),
    openedFromIso: params.get('openedFromIso'),
    openedToIso: params.get('openedToIso'),
  };
}

function writeFilters(
  filters: CashPickupDisputeListFilters,
  extra?: Record<string, string | null>
): URLSearchParams {
  const params = new URLSearchParams();
  const set = (key: string, value: string | number | boolean | null | undefined) => {
    if (value === null || value === undefined || value === '') return;
    params.set(key, String(value));
  };
  set('pageSize', filters.pageSize ?? 20);
  set('investigationState', filters.investigationState);
  if (typeof filters.escalated === 'boolean') set('escalated', filters.escalated);
  set('transactionType', filters.transactionType);
  set('providerCode', filters.providerCode);
  set('responsibleAgentId', filters.responsibleAgentId);
  set('businessId', filters.businessId);
  set('storeId', filters.storeId);
  set('boothId', filters.boothId);
  set('publicRequestReference', filters.publicRequestReference);
  set('disputeId', filters.disputeId);
  set('openedFromIso', filters.openedFromIso);
  set('openedToIso', filters.openedToIso);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value) params.set(key, value);
    }
  }
  return params;
}

function CountCard({
  label,
  value,
  incomplete,
  active,
  onClick,
}: {
  label: string;
  value: number | null;
  incomplete?: boolean;
  active?: boolean;
  onClick?: () => void;
}) {
  const className = `rounded-2xl border p-4 text-left shadow-sm ${
    active ? 'border-[#0D93AA] bg-[#0D93AA]/5' : 'border-gray-100 bg-white'
  }`;
  const content = (
    <>
      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{label}</p>
      <p className="mt-2 text-2xl font-bold text-[#102025]">
        {value === null ? '—' : value.toLocaleString('en-ZM')}
        {incomplete && value !== null ? (
          <span className="ml-1 text-xs font-semibold text-amber-700">*</span>
        ) : null}
      </p>
    </>
  );
  if (!onClick) {
    return <div className={className}>{content}</div>;
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}

export function CashPickupDisputesQueuePage() {
  const { currentUser } = useAuth();
  const compact = useCompactDirectory();
  const [searchParams, setSearchParams] = useSearchParams();
  const role = currentUser?.role ?? null;
  const isSuperAdmin = role === 'super_admin';
  const sessionKey = `${currentUser?.uid || ''}|${role || ''}|${currentUser?.businessId || ''}`;

  const applied = useMemo(() => readFilters(searchParams), [searchParams]);
  const [draft, setDraft] = useState<CashPickupDisputeListFilters>(applied);
  const [counts, setCounts] = useState<CashPickupDisputeCounts | null>(null);
  const [countsError, setCountsError] = useState<string | null>(null);
  const [rows, setRows] = useState<CashPickupDisputeListItem[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [loadingCounts, setLoadingCounts] = useState(true);
  const [loadingList, setLoadingList] = useState(true);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [historicalDiscoveryComplete, setHistoricalDiscoveryComplete] = useState(true);
  const [pageTokens, setPageTokens] = useState<Array<string | null>>([null]);
  const [pageIndex, setPageIndex] = useState(0);
  const requestIdRef = useRef(0);

  useEffect(() => {
    setDraft(applied);
  }, [applied]);

  const load = useCallback(
    async (token: string | null, generation: number) => {
      setLoadingList(true);
      setLoadingCounts(true);
      setListError(null);
      setCountsError(null);
      try {
        const filters = { ...applied, pageToken: token };
        const options = { includeBusinessFilter: isSuperAdmin };
        const [listResult, countResult] = await Promise.allSettled([
          listCashPickupDisputes(filters, options),
          getCashPickupDisputeCounts(filters, options),
        ]);
        if (generation !== requestIdRef.current) return;
        if (countResult.status === 'fulfilled') {
          setCounts(countResult.value);
        } else {
          setCounts(null);
          const mapped = mapDisputeCallableError(
            countResult.reason,
            'Dispute counts could not be loaded.'
          );
          setCountsError(mapped.message);
        }
        if (listResult.status === 'fulfilled') {
          let page = listResult.value;
          let hops = 0;
          while (
            page.disputes.length === 0 &&
            page.nextPageToken &&
            hops < 5
          ) {
            hops += 1;
            page = await listCashPickupDisputes(
              { ...applied, pageToken: page.nextPageToken },
              options
            );
            if (generation !== requestIdRef.current) return;
          }
          setRows(page.disputes);
          setNextPageToken(page.nextPageToken);
          setHistoricalDiscoveryComplete(page.historicalDiscoveryComplete);
        } else {
          setRows([]);
          setNextPageToken(null);
          const mapped = mapDisputeCallableError(
            listResult.reason,
            'The dispute queue could not be loaded.'
          ) as DisputeCallableError;
          setListError(mapped.message);
        }
      } finally {
        if (generation === requestIdRef.current) {
          setLoadingList(false);
          setLoadingCounts(false);
        }
      }
    },
    [applied, isSuperAdmin]
  );

  useEffect(() => {
    requestIdRef.current += 1;
    const generation = requestIdRef.current;
    setPageTokens([null]);
    setPageIndex(0);
    setRows([]);
    setCounts(null);
    void load(null, generation);
    return () => {
      requestIdRef.current += 1;
    };
  }, [load, sessionKey]);

  const applyDraft = () => {
    setSearchParams(writeFilters({ ...draft, pageSize: draft.pageSize ?? 20 }));
  };

  const clearFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const applyCountFilter = (patch: Partial<CashPickupDisputeListFilters>) => {
    setSearchParams(
      writeFilters({
        ...applied,
        investigationState: null,
        escalated: null,
        ...patch,
      })
    );
  };

  const goNext = async () => {
    if (!nextPageToken) return;
    const generation = requestIdRef.current;
    const nextIndex = pageIndex + 1;
    setPageTokens((prev) => {
      const copy = prev.slice(0, nextIndex);
      copy[nextIndex] = nextPageToken;
      return copy;
    });
    setPageIndex(nextIndex);
    await load(nextPageToken, generation);
  };

  const goPrev = async () => {
    if (pageIndex === 0) return;
    const generation = requestIdRef.current;
    const prevIndex = pageIndex - 1;
    setPageIndex(prevIndex);
    await load(pageTokens[prevIndex] ?? null, generation);
  };

  const incomplete = counts !== null && counts.countsComplete === false;
  const queueSearch = searchParams.toString();
  const hasActiveFilters = Boolean(
    applied.investigationState ||
      typeof applied.escalated === 'boolean' ||
      applied.transactionType ||
      applied.providerCode ||
      applied.responsibleAgentId ||
      applied.businessId ||
      applied.storeId ||
      applied.boothId ||
      applied.publicRequestReference ||
      applied.disputeId ||
      applied.openedFromIso ||
      applied.openedToIso
  );
  const showSuccessfulEmpty =
    !loadingList && !listError && rows.length === 0 && !nextPageToken;

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold leading-snug text-[#102025]">
            Transaction Verification & Disputes
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            requestIdRef.current += 1;
            void load(pageTokens[pageIndex] ?? null, requestIdRef.current);
          }}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#102025]"
        >
          Refresh
        </button>
      </div>

      {countsError ? (
        <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-700">
          {countsError}{' '}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => {
              requestIdRef.current += 1;
              void load(pageTokens[pageIndex] ?? null, requestIdRef.current);
            }}
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <CountCard
          label="Total Disputes"
          value={counts ? counts.total : loadingCounts ? null : null}
          incomplete={incomplete}
          active={!applied.investigationState && applied.escalated !== true}
          onClick={() => applyCountFilter({})}
        />
        <CountCard
          label="Open"
          value={counts ? counts.open : null}
          incomplete={incomplete}
          active={applied.investigationState === 'open'}
          onClick={() => applyCountFilter({ investigationState: 'open' })}
        />
        <CountCard
          label="Under Investigation"
          value={counts ? counts.underInvestigation : null}
          incomplete={incomplete}
          active={applied.investigationState === 'under_investigation'}
          onClick={() =>
            applyCountFilter({ investigationState: 'under_investigation' })
          }
        />
        <CountCard
          label="Awaiting Evidence"
          value={counts ? counts.awaitingEvidence : null}
          incomplete={incomplete}
          active={applied.investigationState === 'awaiting_evidence'}
          onClick={() =>
            applyCountFilter({ investigationState: 'awaiting_evidence' })
          }
        />
        <CountCard
          label="Pending Resolution"
          value={counts ? counts.pendingResolution : null}
          incomplete={incomplete}
          active={applied.investigationState === 'pending_resolution'}
          onClick={() =>
            applyCountFilter({ investigationState: 'pending_resolution' })
          }
        />
        <CountCard
          label="Resolved"
          value={counts ? counts.resolved : null}
          incomplete={incomplete}
          active={applied.investigationState === 'resolved'}
          onClick={() => applyCountFilter({ investigationState: 'resolved' })}
        />
        <CountCard
          label="Escalated"
          value={counts ? counts.escalated : null}
          incomplete={incomplete}
          active={applied.escalated === true}
          onClick={() => applyCountFilter({ escalated: true })}
        />
        <CountCard
          label="Financially Restricted"
          value={counts ? counts.restricted : null}
          incomplete={incomplete}
        />
      </div>
      {incomplete ? (
        <p className="break-words text-xs font-medium text-amber-800">
          Historical dispute totals are incomplete.
          {counts?.historicalUnprojectedRemaining
            ? ' Some historical disputes are not yet included in these counts.'
            : ''}
        </p>
      ) : null}

      {hasActiveFilters ? (
        <p className="text-xs font-semibold text-[#102025]">Filters applied</p>
      ) : null}

      <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="text-xs font-semibold text-[#102025]">
            Public request reference
            <input
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={draft.publicRequestReference ?? ''}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  publicRequestReference: event.target.value,
                }))
              }
            />
          </label>
          <label className="text-xs font-semibold text-[#102025]">
            Dispute ID
            <input
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={draft.disputeId ?? ''}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, disputeId: event.target.value }))
              }
            />
          </label>
          <label className="text-xs font-semibold text-[#102025]">
            Investigation status
            <select
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={draft.investigationState ?? ''}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  investigationState: (event.target.value ||
                    null) as DisputeInvestigationState | null,
                }))
              }
            >
              <option value="">All statuses</option>
              {DISPUTE_INVESTIGATION_STATES.map((state) => (
                <option key={state} value={state}>
                  {investigationStateLabel(state)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-[#102025]">
            Escalation status
            <select
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={
                draft.escalated === true
                  ? 'true'
                  : draft.escalated === false
                    ? 'false'
                    : ''
              }
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  escalated:
                    event.target.value === 'true'
                      ? true
                      : event.target.value === 'false'
                        ? false
                        : null,
                }))
              }
            >
              <option value="">All</option>
              <option value="true">Escalated</option>
              <option value="false">Not escalated</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-[#102025]">
            Service type
            <select
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={draft.transactionType ?? ''}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  transactionType: (event.target.value ||
                    null) as DisputeTransactionType | null,
                }))
              }
            >
              <option value="">All</option>
              <option value="deposit">Deposit</option>
              <option value="withdrawal">Withdrawal</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-[#102025]">
            Provider
            <select
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={draft.providerCode ?? ''}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  providerCode: event.target.value || null,
                }))
              }
            >
              <option value="">All providers</option>
              {CASH_PICKUP_PHASE1_PROVIDERS.map((provider) => (
                <option key={provider.vendorCode} value={provider.vendorCode}>
                  {provider.vendorName}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-[#102025]">
            Responsible Agent
            <input
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={draft.responsibleAgentId ?? ''}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  responsibleAgentId: event.target.value,
                }))
              }
            />
          </label>
          {isSuperAdmin ? (
            <label className="text-xs font-semibold text-[#102025]">
              Business
              <input
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                value={draft.businessId ?? ''}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    businessId: event.target.value,
                  }))
                }
              />
            </label>
          ) : null}
          <label className="text-xs font-semibold text-[#102025]">
            Store
            <input
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={draft.storeId ?? ''}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, storeId: event.target.value }))
              }
            />
          </label>
          <label className="text-xs font-semibold text-[#102025]">
            Booth
            <input
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={draft.boothId ?? ''}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, boothId: event.target.value }))
              }
            />
          </label>
          <label className="text-xs font-semibold text-[#102025]">
            Opened from
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={(draft.openedFromIso || '').slice(0, 10)}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  openedFromIso: event.target.value
                    ? `${event.target.value}T00:00:00.000+02:00`
                    : null,
                }))
              }
            />
          </label>
          <label className="text-xs font-semibold text-[#102025]">
            Opened to
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={(draft.openedToIso || '').slice(0, 10)}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  openedToIso: event.target.value
                    ? `${event.target.value}T23:59:59.999+02:00`
                    : null,
                }))
              }
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={applyDraft}
            className="rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white"
          >
            Apply Filters
          </button>
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold"
          >
            Clear Filters
          </button>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold"
            >
              Reset
            </button>
          ) : null}
        </div>
      </div>

      {listError ? (
        <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-700">
          {listError}{' '}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => {
              requestIdRef.current += 1;
              void load(pageTokens[pageIndex] ?? null, requestIdRef.current);
            }}
          >
            Retry
          </button>
        </div>
      ) : null}

      {loadingList && rows.length === 0 ? (
        <p className="text-xs font-medium text-gray-500">Loading disputes…</p>
      ) : loadingList ? (
        <p className="text-xs font-medium text-gray-500">Refreshing disputes…</p>
      ) : null}

      {showSuccessfulEmpty ? (
        <div className="rounded-2xl border border-gray-100 bg-white p-8 text-center text-sm text-gray-500">
          {hasActiveFilters
            ? 'No disputes match the current filters.'
            : 'No disputes are available.'}
        </div>
      ) : listError ? null : compact ? (
        <div className="space-y-3">
          {rows.map((row) => (
            <article
              key={row.disputeId}
              className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="break-all text-sm font-bold text-[#102025]">
                    {row.disputeId}
                  </p>
                  <p className="text-xs text-gray-500">
                    {displayOrDash(row.publicRequestReference)}
                  </p>
                </div>
                <Link
                  className="text-xs font-semibold text-[#0D93AA]"
                  to={`${disputeDetailPath(role, row.customerId, row.requestId, row.disputeId)}${
                    queueSearch ? `?from=${encodeURIComponent(queueSearch)}` : ''
                  }`}
                >
                  View Dispute
                </Link>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-gray-600">
                <div>Customer: {row.customerId}</div>
                <div>Agent: {displayOrDash(row.responsibleAgentName)}</div>
                {isSuperAdmin ? (
                  <div>Business: {displayOrDash(row.businessName)}</div>
                ) : null}
                <div>
                  {displayOrDash(row.storeName)} / {displayOrDash(row.boothName)}
                </div>
                <div>{transactionTypeLabel(row.transactionType)}</div>
                <div>{formatDisputeAmountNgwee(row.principalAmountNgwee)}</div>
                <div>{investigationStateLabel(row.investigationState)}</div>
                <div>{financialRestrictionLabel(row.financialRestrictionRemaining)}</div>
                <div>
                  {escalationStatusLabel({
                    escalated: row.escalated,
                    escalationDeadlineAtIso: row.escalationDeadlineAtIso,
                  })}
                </div>
                <div>{formatDisputeTime(row.openedAtIso)}</div>
              </dl>
            </article>
          ))}
        </div>
      ) : (
        <div className="max-w-full overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
          <table className="min-w-[1480px] text-left text-xs">
            <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-400">
              <tr>
                <th className="whitespace-nowrap px-3 py-3">Dispute Reference</th>
                <th className="whitespace-nowrap px-3 py-3">Public Request Reference</th>
                <th className="whitespace-nowrap px-3 py-3">Customer</th>
                <th className="whitespace-nowrap px-3 py-3">Responsible Agent</th>
                {isSuperAdmin ? <th className="whitespace-nowrap px-3 py-3">Business</th> : null}
                <th className="whitespace-nowrap px-3 py-3">Store / Booth</th>
                <th className="whitespace-nowrap px-3 py-3">Service Type</th>
                <th className="whitespace-nowrap px-3 py-3">Provider</th>
                <th className="whitespace-nowrap px-3 py-3">Transaction Amount</th>
                <th className="whitespace-nowrap px-3 py-3">Issue Category</th>
                <th className="whitespace-nowrap px-3 py-3">Investigation Status</th>
                <th className="whitespace-nowrap px-3 py-3">Financial Restriction</th>
                <th className="whitespace-nowrap px-3 py-3">Escalation Status</th>
                <th className="whitespace-nowrap px-3 py-3">Opened</th>
                <th className="sticky right-0 z-10 min-w-[7.5rem] whitespace-nowrap bg-gray-50 px-3 py-3 shadow-[-8px_0_8px_-8px_rgba(16,32,37,0.25)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const overdue =
                  !row.escalated && isDeadlinePassed(row.escalationDeadlineAtIso);
                return (
                  <tr key={row.disputeId} className="border-t border-gray-100">
                    <td className="min-w-[220px] break-all px-3 py-3 font-semibold text-[#102025]">
                      {row.disputeId}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">{displayOrDash(row.publicRequestReference)}</td>
                    <td className="whitespace-nowrap px-3 py-3">{row.customerId}</td>
                    <td className="min-w-[140px] px-3 py-3">
                      {displayOrDash(row.responsibleAgentName)}
                    </td>
                    {isSuperAdmin ? (
                      <td className="min-w-[140px] px-3 py-3">{displayOrDash(row.businessName)}</td>
                    ) : null}
                    <td className="min-w-[140px] px-3 py-3">
                      {displayOrDash(row.storeName)} / {displayOrDash(row.boothName)}
                    </td>
                    <td className="px-3 py-3">{transactionTypeLabel(row.transactionType)}</td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-2">
                        {row.providerCode ? (
                          <ProviderLogo
                            vendorCode={row.providerCode}
                            vendorName={row.providerName || undefined}
                            size={20}
                          />
                        ) : null}
                        {displayOrDash(row.providerName)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      {formatDisputeAmountNgwee(row.principalAmountNgwee)}
                    </td>
                    <td className="px-3 py-3">{listIssueCategory(row)}</td>
                    <td className="px-3 py-3">
                      {investigationStateLabel(row.investigationState)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {row.financialRestrictionRemaining
                        ? 'Financially Restricted'
                        : 'None'}
                    </td>
                    <td
                      className={`px-3 py-3 ${
                        row.escalated || overdue ? 'font-semibold text-amber-800' : ''
                      }`}
                    >
                      {escalationStatusLabel({
                        escalated: row.escalated,
                        escalationDeadlineAtIso: row.escalationDeadlineAtIso,
                      })}
                    </td>
                    <td className="px-3 py-3">{formatDisputeTime(row.openedAtIso)}</td>
                    <td className="sticky right-0 z-10 min-w-[7.5rem] whitespace-nowrap bg-white px-3 py-3 shadow-[-8px_0_8px_-8px_rgba(16,32,37,0.25)]">
                      <Link
                        className="font-semibold text-[#0D93AA]"
                        to={`${disputeDetailPath(role, row.customerId, row.requestId, row.disputeId)}${
                          queueSearch ? `?from=${encodeURIComponent(queueSearch)}` : ''
                        }`}
                      >
                        View Dispute
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!listError && (!historicalDiscoveryComplete || (rows.length === 0 && nextPageToken)) ? (
        <p className="text-xs text-amber-800">
          Historical dispute discovery is still in progress.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="text-xs font-semibold text-[#102025]">
          Page size
          <select
            className="ml-2 rounded-lg border border-gray-200 px-2 py-1 text-xs font-normal"
            value={applied.pageSize ?? 20}
            onChange={(event) =>
              setSearchParams(
                writeFilters({
                  ...applied,
                  pageSize: Number(event.target.value),
                })
              )
            }
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pageIndex === 0 || loadingList}
            onClick={() => void goPrev()}
            className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={!nextPageToken || loadingList}
            onClick={() => void goNext()}
            className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {rows.length === 0 && nextPageToken ? 'Continue discovery' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
