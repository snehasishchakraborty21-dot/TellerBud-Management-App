import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ProviderLogo } from '../components/cash-pickup/ProviderLogo';
import { CashPickupConfirmDialog } from '../components/cash-pickup/CashPickupConfirmDialog';
import { LiveUnavailablePage } from '../components/admin/LiveUnavailablePage';
import { useCompactDirectory } from '../hooks/useCompactDirectory';
import {
  compatibleLegacyExecutionMethod,
  customerAmountRepresentationLabel,
  customerDestinationFitsIdentifierBounds,
  customerDestinationRepresentationLabel,
  customerProcedureReadiness,
  customerRelevantConfigurationChanged,
  draftFromConfiguration,
  emptyCustomerProcedure,
  emptyProviderDraft,
  emptyPurchaseServices,
  hasUnsavedProviderConfigurationChanges,
  purchaseServiceCategoryLabel,
  isCompleteCustomerProcedure,
  documentedManualProcedureCatalog,
  isRestrictedUssdTemplate,
  methodsRequireGeneratedTemplate,
  savedProviderReviewBlockMessage,
  toSaveableProviderDraft,
  validateProviderDraftForSave,
} from '../auth/cashPickupProviderConfiguration';
import {
  canActivateProviderConfiguration,
  providerHasExecutionMethod,
} from '../auth/providerActivation';
import {
  enrichProviderConfigurationDirectory,
  getAdminCashPickupProviderConfiguration,
  listAdminCashPickupProviderConfigurations,
  reviewAdminCashPickupProviderConfiguration,
  saveAdminCashPickupProviderConfiguration,
} from '../services/cashPickupProviderConfigurationService';
import {
  activationStatusLabel,
  agentMethodLabel,
  approvalStatusLabel,
  CASH_PICKUP_PHASE1_PROVIDERS,
  CASH_PICKUP_TRANSACTION_TYPES,
  customerMethodLabel,
  findPhase1Provider,
  formatTransactionTypes,
  historyActionLabel,
  transactionTypeLabel,
  vendorTypeLabel,
} from '../types/cashPickupPhase1';
import {
  CUSTOMER_AMOUNT_REPRESENTATIONS,
  CUSTOMER_DESTINATION_REPRESENTATIONS,
  type CashPickupCallableError,
  type CustomerAmountRepresentation,
  type CustomerDestinationRepresentation,
  type ProviderConfigurationDetail,
  type ProviderConfigurationDraft,
  type ProviderConfigurationListItem,
  type ProviderReviewAction,
} from '../types/cashPickupProviderConfiguration';
import { formatZambiaOperationalTime } from '../utils/zambiaDateTime';

function asError(err: unknown): CashPickupCallableError {
  if (err && typeof err === 'object' && 'kind' in err && 'message' in err) {
    return err as CashPickupCallableError;
  }
  return { kind: 'unknown', message: 'Provider configuration is unavailable.' };
}

function reviewTitle(action: ProviderReviewAction): string {
  if (action === 'approve') return 'Approve Provider Configuration?';
  if (action === 'reject') return 'Reject Provider Configuration?';
  if (action === 'activate') return 'Activate Provider?';
  if (action === 'suspend') return 'Suspend Provider?';
  return 'Deactivate Provider?';
}

function reviewConfirmLabel(action: ProviderReviewAction): string {
  if (action === 'approve') return 'Approve';
  if (action === 'reject') return 'Reject';
  if (action === 'activate') return 'Activate';
  if (action === 'suspend') return 'Suspend';
  return 'Deactivate';
}

export const SuperAdminProviderConfigurationPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { vendorCode } = useParams();
  if (currentUser?.role !== 'super_admin') {
    return (
      <LiveUnavailablePage title="Provider Configuration unavailable">
        <p className="text-xs text-gray-600">This page is available to Super Admin only.</p>
      </LiveUnavailablePage>
    );
  }
  if (vendorCode) {
    return <ProviderConfigurationDetail vendorCode={vendorCode} />;
  }
  return <ProviderConfigurationDirectory />;
};

function ProviderConfigurationDirectory() {
  const compact = useCompactDirectory();
  const [items, setItems] = useState<ProviderConfigurationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [approvalFilter, setApprovalFilter] = useState('all');
  const [activationFilter, setActivationFilter] = useState('all');
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const listed = await listAdminCashPickupProviderConfigurations();
      const enriched = await enrichProviderConfigurationDirectory(listed);
      if (id !== requestId.current) return;
      setItems(enriched);
    } catch (err) {
      if (id !== requestId.current) return;
      setItems([]);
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

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.vendorType !== typeFilter) return false;
      if (approvalFilter !== 'all' && item.approvalStatus !== approvalFilter) return false;
      if (activationFilter !== 'all' && item.activationStatus !== activationFilter) {
        return false;
      }
      if (!query) return true;
      return (
        item.vendorName.toLowerCase().includes(query) ||
        item.vendorCode.toLowerCase().includes(query)
      );
    });
  }, [items, search, typeFilter, approvalFilter, activationFilter]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="sr-only">Provider Configuration</h1>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#102025]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search provider"
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        <select
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        >
          <option value="all">All types</option>
          <option value="mno">MNO</option>
          <option value="bank">Bank</option>
        </select>
        <select
          value={approvalFilter}
          onChange={(event) => setApprovalFilter(event.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        >
          <option value="all">All approval statuses</option>
          <option value="unconfigured">Not configured</option>
          <option value="draft">Draft</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <select
          value={activationFilter}
          onChange={(event) => setActivationFilter(event.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        >
          <option value="all">All activation statuses</option>
          <option value="disabled">Disabled</option>
          <option value="enabled">Activated</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>
      {loading ? (
        <p className="text-sm text-gray-600">Loading provider configuration…</p>
      ) : error ? (
        <div className="rounded-2xl border border-red-100 bg-white p-4 text-sm text-red-700">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-gray-600">No providers match the current filters.</p>
      ) : compact ? (
        <div className="space-y-3">
          {filtered.map((item) => (
            <article
              key={item.vendorCode}
              className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <ProviderLogo vendorCode={item.vendorCode} vendorName={item.vendorName} />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#102025]">{item.vendorName}</div>
                    <div className="text-xs text-gray-500" style={{ whiteSpace: 'nowrap' }}>
                      {item.vendorCode}
                    </div>
                  </div>
                </div>
                <Link
                  to={`/super-admin/configuration/cash-pickup-providers/${item.vendorCode}`}
                  className="shrink-0 font-semibold text-[#0D93AA]"
                >
                  {item.configured ? 'Open' : 'Configure'}
                </Link>
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-1 text-xs text-gray-600 sm:grid-cols-2">
                <div>Type: {vendorTypeLabel(item.vendorType)}</div>
                <div>Transactions: {formatTransactionTypes(item.supportedTransactionTypes)}</div>
                <div>
                  Customer method:{' '}
                  {item.configured ? customerMethodLabel(item.customerExecutionMethod) : '—'}
                </div>
                <div>
                  Agent method: {item.configured ? agentMethodLabel(item.agentExecutionMethod) : '—'}
                </div>
                <div>
                  Mobile numbers:{' '}
                  {item.mobileNumberTransactionSupported === true
                    ? 'Confirmed'
                    : item.configured
                      ? 'Not confirmed'
                      : '—'}
                </div>
                <div>Approval: {approvalStatusLabel(item.approvalStatus)}</div>
                <div>Activation: {activationStatusLabel(item.activationStatus)}</div>
                <div>Updated: {formatZambiaOperationalTime(item.updatedAtIso)}</div>
              </dl>
            </article>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
              <tr>
                <th className="whitespace-nowrap px-3 py-2">Provider</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Transactions</th>
                <th className="px-3 py-2">Customer method</th>
                <th className="px-3 py-2">Agent method</th>
                <th className="px-3 py-2">Mobile numbers</th>
                <th className="px-3 py-2">Approval</th>
                <th className="px-3 py-2">Activation</th>
                <th className="px-3 py-2">Updated</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.vendorCode} className="border-t border-gray-100">
                  <td className="min-w-[9.5rem] whitespace-nowrap px-3 py-2">
                    <div className="flex items-center gap-2">
                      <ProviderLogo vendorCode={item.vendorCode} vendorName={item.vendorName} />
                      <div>
                        <div className="font-semibold text-[#102025]">{item.vendorName}</div>
                        <div className="text-gray-500" style={{ whiteSpace: 'nowrap' }}>
                          {item.vendorCode}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2">{vendorTypeLabel(item.vendorType)}</td>
                  <td className="max-w-[14rem] whitespace-normal break-words px-3 py-3">
                    {formatTransactionTypes(item.supportedTransactionTypes)}
                  </td>
                  <td className="px-3 py-2">
                    {item.configured
                      ? customerMethodLabel(item.customerExecutionMethod)
                      : '—'}
                  </td>
                  <td className="px-3 py-2">
                    {item.configured ? agentMethodLabel(item.agentExecutionMethod) : '—'}
                  </td>
                  <td className="px-3 py-2">
                    {item.mobileNumberTransactionSupported === true
                      ? 'Confirmed'
                      : item.configured
                        ? 'Not confirmed'
                        : '—'}
                  </td>
                  <td className="px-3 py-2">{approvalStatusLabel(item.approvalStatus)}</td>
                  <td className="px-3 py-2">{activationStatusLabel(item.activationStatus)}</td>
                  <td className="px-3 py-2">{formatZambiaOperationalTime(item.updatedAtIso)}</td>
                  <td className="px-3 py-2">
                    <Link
                      to={`/super-admin/configuration/cash-pickup-providers/${item.vendorCode}`}
                      className="font-semibold text-[#0D93AA]"
                    >
                      {item.configured ? 'Open' : 'Configure'}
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

function ProviderConfigurationDetail({ vendorCode }: { vendorCode: string }) {
  const navigate = useNavigate();
  const provider = findPhase1Provider(vendorCode);
  const [detail, setDetail] = useState<ProviderConfigurationDetail | null>(null);
  const [draft, setDraft] = useState<ProviderConfigurationDraft>(emptyProviderDraft());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ProviderReviewAction | null>(null);
  const [reason, setReason] = useState('');
  const [conflict, setConflict] = useState(false);
  const [stale, setStale] = useState(false);
  const requestId = useRef(0);

  const applyAuthoritativeDetail = (
    next: ProviderConfigurationDetail,
    preserveDraft: boolean
  ) => {
    setDetail(next);
    if (!preserveDraft) {
      setDraft(
        next.configuration ? draftFromConfiguration(next.configuration) : emptyProviderDraft()
      );
    }
    setConflict(false);
    setStale(false);
    setConfirmAction(null);
    setReason('');
  };

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const next = await getAdminCashPickupProviderConfiguration(vendorCode);
      if (id !== requestId.current) return;
      if (next.vendorCode !== vendorCode) return;
      applyAuthoritativeDetail(next, false);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(asError(err).message);
      setDetail((current) => current);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [vendorCode]);

  const refreshAfterRefusal = async (message: string, preserveDraft: boolean) => {
    const id = ++requestId.current;
    try {
      const next = await getAdminCashPickupProviderConfiguration(vendorCode);
      if (id !== requestId.current) return;
      if (next.vendorCode !== vendorCode) return;
      applyAuthoritativeDetail(next, preserveDraft);
      setError(message);
    } catch {
      if (id !== requestId.current) return;
      setError(message);
      setStale(true);
      setConfirmAction(null);
    }
  };

  useEffect(() => {
    void load();
    return () => {
      requestId.current += 1;
      setDetail(null);
      setConfirmAction(null);
      setReason('');
      setConflict(false);
    };
  }, [load]);

  if (!provider) {
    return (
      <LiveUnavailablePage title="Provider unavailable">
        <p className="text-xs text-gray-600">Select a supported Phase 1 provider.</p>
      </LiveUnavailablePage>
    );
  }

  const configuration = detail?.configuration ?? null;
  const expectedVersion = configuration?.version ?? 0;
  const unsavedChanges = hasUnsavedProviderConfigurationChanges(draft, configuration);
  const reviewBlocked = saving || stale;
  const approvalBlockReason = savedProviderReviewBlockMessage(configuration, 'approve');
  const activationBlockReason = savedProviderReviewBlockMessage(configuration, 'activate');
  const templateRequired = methodsRequireGeneratedTemplate({
    executionMethod: compatibleLegacyExecutionMethod(draft),
    customerExecutionMethod: draft.customerExecutionMethod,
    agentExecutionMethod: draft.agentExecutionMethod,
  });

  const handleMutationError = (err: unknown) => {
    const mapped = asError(err);
    setError(mapped.message);
    if (mapped.kind === 'conflict') {
      setConflict(true);
      setStale(true);
    }
  };

  const saveDraft = async () => {
    if (saving) return;
    if (stale) {
      setError('Reload the latest version before saving again.');
      return;
    }
    const validation = validateProviderDraftForSave({
      ...draft,
      executionMethod: compatibleLegacyExecutionMethod(draft),
    });
    if (validation) {
      setError(validation);
      return;
    }
    if (
      templateRequired &&
      draft.manualProcedure?.mode !== 'interactive_menu_root' &&
      draft.ussd &&
      !isRestrictedUssdTemplate(draft.ussd.template)
    ) {
      setError('Enter an officially confirmed USSD template.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payloadDraft: ProviderConfigurationDraft = toSaveableProviderDraft({
        ...draft,
        executionMethod: compatibleLegacyExecutionMethod(draft),
        supportedDestinationTypes:
          vendorCode === 'AIRTEL-ZM' &&
          draft.supportedDestinationTypes.includes('agent_code')
            ? ['msisdn', 'agent_code']
            : ['msisdn'],
        beneficiaryIdentifierTypes: ['msisdn'],
        ussd: draft.manualProcedure?.mode === 'interactive_menu_root'
          ? {
              officiallyConfirmed: draft.manualProcedure.officiallyConfirmed === true,
              template: draft.manualProcedure.entryCode,
              placeholders: [],
            }
          : templateRequired
          ? {
              officiallyConfirmed: draft.ussd?.officiallyConfirmed === true,
              template: draft.ussd?.template ?? '',
              placeholders: draft.ussd?.placeholders?.length
                ? draft.ussd.placeholders
                : ['destination', 'amount'],
            }
          : draft.ussd,
        manualProcedure: draft.manualProcedure ?? null,
      });
      const storedProcedure = configuration?.customerProcedure;
      if (
        payloadDraft.customerProcedure === undefined &&
        draft.customerProcedure !== null &&
        isCompleteCustomerProcedure(storedProcedure)
      ) {
        payloadDraft.customerProcedure = {
          officiallyConfirmed: false,
          amountRepresentation: storedProcedure.amountRepresentation,
          destinationRepresentation: storedProcedure.destinationRepresentation,
        };
      }
      if (
        payloadDraft.customerProcedure &&
        customerRelevantConfigurationChanged(draft, configuration) &&
        draft.customerProcedure?.officiallyConfirmed !== true
      ) {
        payloadDraft.customerProcedure = {
          ...payloadDraft.customerProcedure,
          officiallyConfirmed: false,
        };
      }
      const saved = await saveAdminCashPickupProviderConfiguration({
        vendorCode,
        expectedVersion,
        draft: payloadDraft,
      });
      if (saved.approvalStatus !== 'draft' || saved.activationStatus !== 'disabled') {
        setError('The configuration was not saved as a draft.');
        return;
      }
      await load();
    } catch (err) {
      handleMutationError(err);
    } finally {
      setSaving(false);
    }
  };

  const runReview = async () => {
    if (saving) return;
    if (!configuration || !confirmAction || stale) return;
    if (confirmAction !== 'reject' && unsavedChanges) {
      setError('Save your changes before approval.');
      setConfirmAction(null);
      return;
    }
    if (confirmAction === 'reject' && !reason.trim()) {
      setError('A rejection reason is required.');
      return;
    }
    if (confirmAction === 'approve' && approvalBlockReason) {
      setError(approvalBlockReason);
      setConfirmAction(null);
      return;
    }
    if (confirmAction === 'activate') {
      const activationMessage =
        activationBlockReason ||
        (!canActivateProviderConfiguration(configuration)
          ? 'At least one Customer or Agent execution method is required.'
          : null);
      if (activationMessage) {
        setError(activationMessage);
        setConfirmAction(null);
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      await reviewAdminCashPickupProviderConfiguration({
        vendorCode,
        expectedVersion: configuration.version,
        action: confirmAction,
        reason: reason.trim() || undefined,
      });
      setConfirmAction(null);
      setReason('');
      await load();
    } catch (err) {
      const mapped = asError(err);
      handleMutationError(err);
      if (
        mapped.kind === 'failed_precondition' &&
        (confirmAction === 'approve' || confirmAction === 'activate')
      ) {
        await refreshAfterRefusal(mapped.message, unsavedChanges);
      }
    } finally {
      setSaving(false);
    }
  };

  const allowedActions: ProviderReviewAction[] = [];
  if (configuration?.approvalStatus === 'draft') {
    allowedActions.push('approve', 'reject');
  }
  if (configuration?.approvalStatus === 'approved' && configuration.activationStatus === 'disabled') {
    if (canActivateProviderConfiguration(configuration)) {
      allowedActions.push('activate');
    }
    allowedActions.push('reject');
  }
  if (configuration?.activationStatus === 'enabled') {
    allowedActions.push('suspend', 'deactivate');
  }
  if (configuration?.activationStatus === 'suspended') {
    if (canActivateProviderConfiguration(configuration)) {
      allowedActions.push('activate');
    }
    allowedActions.push('deactivate');
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6 lg:p-8">
      <button
        type="button"
        onClick={() => navigate('/super-admin/configuration/cash-pickup-providers')}
        className="text-xs font-semibold text-[#0D93AA]"
      >
        Back to Provider Configuration
      </button>
      <div className="flex items-center gap-3">
        <ProviderLogo vendorCode={provider.vendorCode} vendorName={provider.vendorName} size={36} />
        <div>
          <h1 className="text-lg font-bold text-[#102025]">{provider.vendorName}</h1>
          <p className="text-xs text-gray-500">
            {provider.vendorCode} · {vendorTypeLabel(provider.vendorType)}
          </p>
        </div>
      </div>
      {loading ? (
        <p className="text-sm text-gray-600">Loading configuration…</p>
      ) : error && !detail ? (
        <div className="rounded-2xl border border-red-100 bg-white p-4 text-sm text-red-700">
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
      ) : (
        <>
          {error && !confirmAction ? (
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
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <StatusCard label="Approval" value={approvalStatusLabel(configuration?.approvalStatus ?? 'unconfigured')} />
            <StatusCard label="Activation" value={activationStatusLabel(configuration?.activationStatus ?? 'disabled')} />
            <StatusCard label="Version" value={String(configuration?.version ?? 0)} />
          </div>
          <p className="text-sm text-gray-600">
            Supported transactions:{' '}
            {formatTransactionTypes(configuration?.supportedTransactionTypes)}
          </p>
          {configuration?.activationStatus === 'enabled' ? (
            <p className="text-xs text-gray-600">
              Activation does not enable global financial execution.
            </p>
          ) : null}
          {configuration?.approvalStatus === 'approved' &&
          configuration.activationStatus === 'disabled' &&
          !canActivateProviderConfiguration(configuration) ? (
            <p className="text-xs text-gray-600">
              {!providerHasExecutionMethod(configuration)
                ? 'At least one Customer or Agent execution method is required.'
                : activationBlockReason}
            </p>
          ) : null}
          {configuration?.rejectionReason ? (
            <p className="text-xs text-red-700">Rejection reason: {configuration.rejectionReason}</p>
          ) : null}
          <form
            className="space-y-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
            onSubmit={(event) => {
              event.preventDefault();
              void saveDraft();
            }}
          >
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-[#102025]">Supported transactions</legend>
              {CASH_PICKUP_TRANSACTION_TYPES.map((type) => (
                <label key={type} className="mr-4 inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.supportedTransactionTypes.includes(type)}
                    onChange={(event) => {
                      setDraft((current) => ({
                        ...current,
                        supportedTransactionTypes: event.target.checked
                          ? CASH_PICKUP_TRANSACTION_TYPES.filter(
                              (entry) =>
                                current.supportedTransactionTypes.includes(entry) ||
                                entry === type
                            )
                          : current.supportedTransactionTypes.filter((entry) => entry !== type),
                      }));
                    }}
                  />
                  {transactionTypeLabel(type)}
                </label>
              ))}
            </fieldset>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="text-xs font-semibold text-[#102025]">
                Customer execution method
                <select
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                  value={draft.customerExecutionMethod}
                  onChange={(event) =>
                    setDraft((current) => {
                      const customerExecutionMethod =
                        event.target.value as ProviderConfigurationDraft['customerExecutionMethod'];
                      const nextProcedure =
                        customerExecutionMethod === 'customer_native_dialler'
                          ? {
                              ...(current.customerProcedure ?? emptyCustomerProcedure()),
                              officiallyConfirmed: false,
                            }
                          : current.customerProcedure
                            ? { ...current.customerProcedure, officiallyConfirmed: false }
                            : current.customerProcedure;
                      return {
                        ...current,
                        customerExecutionMethod,
                        customerProcedure: nextProcedure,
                      };
                    })
                  }
                >
                  <option value="none">Disabled</option>
                  <option value="customer_native_dialler">Customer Phone Dialler</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-[#102025]">
                Agent execution method
                <select
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                  value={draft.agentExecutionMethod}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      agentExecutionMethod: event.target.value as ProviderConfigurationDraft['agentExecutionMethod'],
                    }))
                  }
                >
                  <option value="none">Disabled</option>
                  <option value="agent_in_app_dialler">Generated In-App USSD</option>
                  <option value="agent_manual_in_app_ussd">Manual In-App USSD</option>
                </select>
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.mobileNumberTransactionSupported}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    mobileNumberTransactionSupported: event.target.checked,
                    customerProcedure: current.customerProcedure
                      ? { ...current.customerProcedure, officiallyConfirmed: false }
                      : current.customerProcedure,
                  }))
                }
              />
              Mobile-number transaction support confirmed
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.officiallyConfirmed}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    officiallyConfirmed: event.target.checked,
                    customerProcedure: current.customerProcedure
                      ? { ...current.customerProcedure, officiallyConfirmed: false }
                      : current.customerProcedure,
                  }))
                }
              />
              Official provider confirmation
            </label>
            <fieldset className="space-y-3 rounded-xl border border-gray-100 p-3">
              <legend className="text-xs font-semibold text-[#102025]">
                Purchase services
              </legend>
              <p className="text-xs text-gray-600">
                Enable each service independently. Leave a service unconfirmed
                until the official destination rules and procedure are supplied.
              </p>
              {(draft.purchaseServices ?? emptyPurchaseServices()).map((service, index) => (
                <div key={service.category} className="space-y-2 rounded-lg border border-gray-100 p-3">
                  <div className="text-sm font-semibold text-[#102025]">
                    {purchaseServiceCategoryLabel(service.category)}
                  </div>
                  <label className="mr-4 inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={service.enabled}
                      onChange={(event) =>
                        setDraft((current) => {
                          const purchaseServices = [
                            ...(current.purchaseServices ?? emptyPurchaseServices()),
                          ];
                          purchaseServices[index] = {
                            ...purchaseServices[index],
                            enabled: event.target.checked,
                          };
                          return { ...current, purchaseServices };
                        })
                      }
                    />
                    Enabled
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={service.officiallyConfirmed}
                      onChange={(event) =>
                        setDraft((current) => {
                          const purchaseServices = [
                            ...(current.purchaseServices ?? emptyPurchaseServices()),
                          ];
                          purchaseServices[index] = {
                            ...purchaseServices[index],
                            officiallyConfirmed: event.target.checked,
                          };
                          return { ...current, purchaseServices };
                        })
                      }
                    />
                    Officially confirmed
                  </label>
                  {service.destinationKind !== 'msisdn' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-xs font-semibold text-[#102025]">
                        Identifier min length
                        <input
                          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                          type="number"
                          value={service.identifierMinLength ?? ''}
                          onChange={(event) =>
                            setDraft((current) => {
                              const purchaseServices = [
                                ...(current.purchaseServices ?? emptyPurchaseServices()),
                              ];
                              const value = event.target.value.trim();
                              purchaseServices[index] = {
                                ...purchaseServices[index],
                                identifierMinLength:
                                  value === '' ? null : Number(value),
                              };
                              return { ...current, purchaseServices };
                            })
                          }
                        />
                      </label>
                      <label className="text-xs font-semibold text-[#102025]">
                        Identifier max length
                        <input
                          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                          type="number"
                          value={service.identifierMaxLength ?? ''}
                          onChange={(event) =>
                            setDraft((current) => {
                              const purchaseServices = [
                                ...(current.purchaseServices ?? emptyPurchaseServices()),
                              ];
                              const value = event.target.value.trim();
                              purchaseServices[index] = {
                                ...purchaseServices[index],
                                identifierMaxLength:
                                  value === '' ? null : Number(value),
                              };
                              return { ...current, purchaseServices };
                            })
                          }
                        />
                      </label>
                      <label className="col-span-2 text-xs font-semibold text-[#102025]">
                        Optional official identifier pattern
                        <input
                          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                          value={service.identifierPattern ?? ''}
                          onChange={(event) =>
                            setDraft((current) => {
                              const purchaseServices = [
                                ...(current.purchaseServices ?? emptyPurchaseServices()),
                              ];
                              const value = event.target.value.trim();
                              purchaseServices[index] = {
                                ...purchaseServices[index],
                                identifierPattern: value === '' ? null : value,
                              };
                              return { ...current, purchaseServices };
                            })
                          }
                        />
                      </label>
                    </div>
                  ) : null}
                  <label className="block text-xs font-semibold text-[#102025]">
                    Optional official USSD template
                    <input
                      className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                      value={service.ussd?.template ?? ''}
                      onChange={(event) =>
                        setDraft((current) => {
                          const purchaseServices = [
                            ...(current.purchaseServices ?? emptyPurchaseServices()),
                          ];
                          const template = event.target.value.trim();
                          const placeholders =
                            service.category === 'internet_data_bundles'
                              ? ['destination', 'amount', 'product']
                              : ['destination', 'amount'];
                          purchaseServices[index] = {
                            ...purchaseServices[index],
                            ussd:
                              template === ''
                                ? null
                                : {
                                    officiallyConfirmed:
                                      current.purchaseServices?.[index]?.ussd
                                        ?.officiallyConfirmed === true,
                                    template,
                                    placeholders,
                                  },
                          };
                          return { ...current, purchaseServices };
                        })
                      }
                    />
                  </label>
                  {service.ussd?.template ? (
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={service.ussd.officiallyConfirmed === true}
                        onChange={(event) =>
                          setDraft((current) => {
                            const purchaseServices = [
                              ...(current.purchaseServices ?? emptyPurchaseServices()),
                            ];
                            const existing = purchaseServices[index].ussd;
                            if (!existing) return current;
                            purchaseServices[index] = {
                              ...purchaseServices[index],
                              ussd: {
                                ...existing,
                                officiallyConfirmed: event.target.checked,
                              },
                            };
                            return { ...current, purchaseServices };
                          })
                        }
                      />
                      Purchase USSD template officially confirmed
                    </label>
                  ) : null}
                  {service.category === 'internet_data_bundles' ? (
                    <label className="block text-xs font-semibold text-[#102025]">
                      Confirmed bundle option ids and labels
                      <textarea
                        className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                        rows={3}
                        value={service.bundles
                          .map((bundle) => `${bundle.optionId}|${bundle.label}`)
                          .join('\n')}
                        onChange={(event) =>
                          setDraft((current) => {
                            const purchaseServices = [
                              ...(current.purchaseServices ?? emptyPurchaseServices()),
                            ];
                            purchaseServices[index] = {
                              ...purchaseServices[index],
                              bundles: event.target.value
                                .split('\n')
                                .map((line) => line.trim())
                                .filter(Boolean)
                                .map((line) => {
                                  const [optionId, ...rest] = line.split('|');
                                  return {
                                    optionId: optionId.trim(),
                                    label: rest.join('|').trim() || optionId.trim(),
                                    amountNgwee: null,
                                    officiallyConfirmed: true,
                                  };
                                }),
                            };
                            return { ...current, purchaseServices };
                          })
                        }
                      />
                    </label>
                  ) : null}
                </div>
              ))}
            </fieldset>
            <CustomerPaymentProcedureSection
              draft={draft}
              configuration={configuration}
              onChange={setDraft}
            />
            <ManualProcedureSection
              vendorCode={provider.vendorCode}
              draft={draft}
              onChange={setDraft}
            />
            {templateRequired ? (
              <div className="space-y-2 rounded-xl border border-gray-100 p-3">
                <label className="block text-xs font-semibold text-[#102025]">
                  Official USSD template
                  <input
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                    value={draft.ussd?.template ?? ''}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        ussd: {
                          officiallyConfirmed: current.ussd?.officiallyConfirmed === true,
                          template: event.target.value,
                          placeholders: ['destination', 'amount'],
                        },
                        customerProcedure: current.customerProcedure
                          ? { ...current.customerProcedure, officiallyConfirmed: false }
                          : current.customerProcedure,
                      }))
                    }
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.ussd?.officiallyConfirmed === true}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        ussd: {
                          officiallyConfirmed: event.target.checked,
                          template: current.ussd?.template ?? '',
                          placeholders: ['destination', 'amount'],
                        },
                        customerProcedure: current.customerProcedure
                          ? { ...current.customerProcedure, officiallyConfirmed: false }
                          : current.customerProcedure,
                      }))
                    }
                  />
                  USSD template officially confirmed
                </label>
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.referenceRequired}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      referenceRequired: event.target.checked,
                    }))
                  }
                />
                Provider reference required
              </label>
              <label className="text-xs font-semibold text-[#102025]">
                Reference uniqueness
                <select
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                  value={draft.uniquenessScope}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      uniquenessScope: event.target.value as ProviderConfigurationDraft['uniquenessScope'],
                    }))
                  }
                >
                  <option value="provider">Provider</option>
                  <option value="provider_and_destination">Provider and destination</option>
                  <option value="none">None</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-[#102025]">
                Reference normalization
                <select
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                  value={draft.referenceNormalization}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      referenceNormalization:
                        event.target.value as ProviderConfigurationDraft['referenceNormalization'],
                    }))
                  }
                >
                  <option value="none">None</option>
                  <option value="uppercase">Uppercase</option>
                  <option value="trim_uppercase">Trim and uppercase</option>
                </select>
              </label>
            </div>
            <label className="block text-xs font-semibold text-[#102025]">
              Verification notes
              <textarea
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                rows={3}
                value={draft.verificationNotes ?? ''}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    verificationNotes: event.target.value || null,
                  }))
                }
              />
            </label>
            <button
              type="submit"
              disabled={saving || stale}
              className="rounded-lg bg-[#0D93AA] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              Save Draft
            </button>
          </form>
          {unsavedChanges && allowedActions.some((action) => action !== 'reject') ? (
            <p className="text-xs text-gray-600">Save your changes before approval.</p>
          ) : null}
          {!unsavedChanges &&
          configuration?.approvalStatus === 'draft' &&
          approvalBlockReason ? (
            <p className="text-xs text-gray-600">{approvalBlockReason}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {allowedActions.map((action) => {
              const savedBlock =
                action === 'approve'
                  ? approvalBlockReason
                  : action === 'activate'
                    ? activationBlockReason
                    : null;
              const blocked =
                reviewBlocked ||
                (action !== 'reject' && unsavedChanges) ||
                !!savedBlock;
              return (
                <button
                  key={action}
                  type="button"
                  disabled={blocked}
                  onClick={() => {
                    if (blocked) return;
                    setConfirmAction(action);
                    setConflict(false);
                  }}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#102025] disabled:opacity-60"
                >
                  {reviewConfirmLabel(action)}
                </button>
              );
            })}
          </div>
          {detail?.history?.length ? (
            <div className="rounded-2xl border border-gray-100 bg-white p-4">
              <h2 className="text-sm font-semibold text-[#102025]">History</h2>
              <ul className="mt-2 space-y-1 text-xs text-gray-600">
                {detail.history.map((entry, index) => (
                  <li key={`${entry.version}-${entry.action}-${index}`}>
                    {historyActionLabel(entry.action)} · v{entry.version ?? '—'} ·{' '}
                    {formatZambiaOperationalTime(entry.atIso)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
      {confirmAction ? (
        <CashPickupConfirmDialog
          title={reviewTitle(confirmAction)}
          confirmLabel={reviewConfirmLabel(confirmAction)}
          destructive={confirmAction === 'reject' || confirmAction === 'suspend' || confirmAction === 'deactivate'}
          details={[
            { label: 'Provider', value: provider.vendorName },
            { label: 'Provider type', value: vendorTypeLabel(provider.vendorType) },
            { label: 'Configuration version', value: String(configuration?.version ?? 0) },
            {
              label: 'Supported transactions',
              value: formatTransactionTypes(configuration?.supportedTransactionTypes),
            },
            {
              label: 'Customer execution method',
              value: customerMethodLabel(configuration?.customerExecutionMethod),
            },
            {
              label: 'Agent execution method',
              value: agentMethodLabel(configuration?.agentExecutionMethod),
            },
            {
              label: 'Customer amount format',
              value: customerAmountRepresentationLabel(
                configuration?.customerProcedure?.amountRepresentation
              ),
            },
            {
              label: 'Receiving mobile number format',
              value: customerDestinationRepresentationLabel(
                configuration?.customerProcedure?.destinationRepresentation
              ),
            },
            {
              label: 'Official Customer procedure confirmed',
              value:
                configuration?.customerProcedure?.officiallyConfirmed === true ? 'Yes' : 'No',
            },
          ]}
          guidance={
            confirmAction === 'reject'
              ? undefined
              : 'This updates the provider configuration status. It does not enable global execution.'
          }
          reason={reason}
          onReasonChange={setReason}
          reasonRequired={confirmAction === 'reject'}
          saving={saving || stale}
          conflictMessage={conflict ? error : null}
          onCancel={() => {
            setConfirmAction(null);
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

function CustomerPaymentProcedureSection({
  draft,
  configuration,
  onChange,
}: {
  draft: ProviderConfigurationDraft;
  configuration: ProviderConfigurationDetail['configuration'];
  onChange: React.Dispatch<React.SetStateAction<ProviderConfigurationDraft>>;
}) {
  const nativeDialler = draft.customerExecutionMethod === 'customer_native_dialler';
  const procedure = draft.customerProcedure ?? null;
  const identifierConflict =
    nativeDialler &&
    procedure?.destinationRepresentation &&
    !customerDestinationFitsIdentifierBounds(
      procedure.destinationRepresentation,
      draft.identifierMinLength,
      draft.identifierMaxLength
    );
  const readiness = customerProcedureReadiness({
    customerExecutionMethod: draft.customerExecutionMethod,
    customerProcedure: procedure,
    approvalStatus: configuration?.approvalStatus,
    activationStatus: configuration?.activationStatus,
    identifierMinLength: draft.identifierMinLength,
    identifierMaxLength: draft.identifierMaxLength,
  });

  const updateProcedure = (
    patch: Partial<NonNullable<ProviderConfigurationDraft['customerProcedure']>>,
    material = false
  ) => {
    onChange((current) => {
      const base = current.customerProcedure ?? emptyCustomerProcedure();
      const next = { ...base, ...patch };
      if (material) next.officiallyConfirmed = false;
      return { ...current, customerProcedure: next };
    });
  };

  return (
    <section className="space-y-3 rounded-xl border border-gray-100 p-3">
      <h2 className="text-xs font-semibold text-[#102025]">Customer Payment Procedure</h2>
      <p className="text-xs text-gray-600">{readiness}</p>
      {readiness.startsWith('Configured for Customer execution') ? (
        <p className="text-xs text-gray-600">
          Provider activation and Customer procedure configuration do not enable live payments.
        </p>
      ) : null}
      {nativeDialler ? (
        <>
          <label className="block text-xs font-semibold text-[#102025]">
            Amount format
            <select
              aria-label="Amount format"
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={procedure?.amountRepresentation ?? ''}
              onChange={(event) =>
                updateProcedure(
                  {
                    amountRepresentation: event.target.value as CustomerAmountRepresentation | '',
                  },
                  true
                )
              }
            >
              <option value="">Select amount format</option>
              {CUSTOMER_AMOUNT_REPRESENTATIONS.map((value) => (
                <option key={value} value={value}>
                  {customerAmountRepresentationLabel(value)}
                </option>
              ))}
            </select>
          </label>
          {procedure?.amountRepresentation === 'integer_ngwee' ? (
            <p className="text-xs text-gray-600">Example: ZMW 150.00 → 15000</p>
          ) : null}
          {procedure?.amountRepresentation === 'integer_kwacha' ? (
            <p className="text-xs text-gray-600">
              Example: ZMW 150.00 → 150. Whole Kwacha cannot process fractional amounts such as
              ZMW 150.25.
            </p>
          ) : null}
          {procedure?.amountRepresentation === 'decimal_kwacha' ? (
            <p className="text-xs text-red-700">
              Decimal Kwacha is recognized but unsupported for current Customer payment execution.
              Example: ZMW 150.00 → 150.00
            </p>
          ) : null}
          <label className="block text-xs font-semibold text-[#102025]">
            Receiving mobile number format
            <select
              aria-label="Receiving mobile number format"
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
              value={procedure?.destinationRepresentation ?? ''}
              onChange={(event) =>
                updateProcedure(
                  {
                    destinationRepresentation: event.target
                      .value as CustomerDestinationRepresentation | '',
                  },
                  true
                )
              }
            >
              <option value="">Select receiving mobile number format</option>
              {CUSTOMER_DESTINATION_REPRESENTATIONS.map((value) => (
                <option key={value} value={value}>
                  {customerDestinationRepresentationLabel(value)}
                </option>
              ))}
            </select>
          </label>
          {procedure?.destinationRepresentation === 'e164' ? (
            <p className="text-xs text-gray-600">Example: +260977000111</p>
          ) : null}
          {procedure?.destinationRepresentation === 'international_digits' ? (
            <p className="text-xs text-gray-600">Example: 260977000111</p>
          ) : null}
          {procedure?.destinationRepresentation === 'national' ? (
            <p className="text-xs text-gray-600">Example: 0977000111</p>
          ) : null}
          {procedure?.destinationRepresentation === 'local_nine' ? (
            <p className="text-xs text-gray-600">Example: 977000111</p>
          ) : null}
          <p className="text-xs text-gray-600">
            Identifier length limits: {draft.identifierMinLength}–{draft.identifierMaxLength}
          </p>
          {identifierConflict ? (
            <p className="text-xs text-red-700">
              The selected receiving mobile number format is outside the configured identifier
              length limits.
            </p>
          ) : null}
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              aria-label="Official Customer procedure confirmed"
              checked={procedure?.officiallyConfirmed === true}
              onChange={(event) =>
                updateProcedure({ officiallyConfirmed: event.target.checked })
              }
            />
            <span>
              Official Customer procedure confirmed
              <span className="mt-1 block text-xs font-normal text-gray-600">
                Confirm that the provider has verified this Customer payment procedure and its
                amount and number formats.
              </span>
            </span>
          </label>
        </>
      ) : procedure ? (
        <dl className="space-y-1 text-xs text-gray-600">
          <div>Amount format: {customerAmountRepresentationLabel(procedure.amountRepresentation)}</div>
          <div>
            Receiving mobile number format:{' '}
            {customerDestinationRepresentationLabel(procedure.destinationRepresentation)}
          </div>
          <div>
            Official Customer procedure confirmed:{' '}
            {procedure.officiallyConfirmed ? 'Yes' : 'No'}
          </div>
        </dl>
      ) : null}
    </section>
  );
}

function ManualProcedureSection({
  vendorCode,
  draft,
  onChange,
}: {
  vendorCode: string;
  draft: import('../types/cashPickupProviderConfiguration').ProviderConfigurationDraft;
  onChange: React.Dispatch<
    React.SetStateAction<
      import('../types/cashPickupProviderConfiguration').ProviderConfigurationDraft
    >
  >;
}) {
  const catalog = documentedManualProcedureCatalog(vendorCode);
  const procedure = draft.manualProcedure ?? null;
  return (
    <section className="space-y-2 rounded-xl border border-gray-100 p-3">
      <h3 className="text-xs font-semibold text-[#102025]">Manual USSD procedure</h3>
      <p className="text-xs text-gray-600">
        Customer and Agent menus stay separate. Interactive procedures dial only the approved
        entry code. Saving a documented draft does not activate the provider.
      </p>
      {catalog ? (
        <button
          type="button"
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold"
          onClick={() =>
            onChange((current) => ({
              ...current,
              ussd: {
                officiallyConfirmed: false,
                template: '*115#',
                placeholders: [],
              },
              manualProcedure: catalog,
              supportedDestinationTypes:
                vendorCode === 'AIRTEL-ZM' ? ['msisdn', 'agent_code'] : ['msisdn'],
            }))
          }
        >
          Load documented {vendorCode} menu draft
        </button>
      ) : (
        <p className="text-xs text-gray-500">
          No client-confirmed interactive procedure is available for this provider.
        </p>
      )}
      {vendorCode === 'AIRTEL-ZM' ? (
        <label className="flex items-center gap-2 text-xs text-gray-700">
          <input
            type="checkbox"
            checked={draft.supportedDestinationTypes.includes('agent_code')}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                supportedDestinationTypes: event.target.checked
                  ? ['msisdn', 'agent_code']
                  : ['msisdn'],
              }))
            }
          />
          Allow verified Airtel Agent Code as a Booth receiving identifier
        </label>
      ) : null}
      {procedure ? (
        <div className="space-y-1 text-xs text-gray-700">
          <div>Mode: {procedure.mode}</div>
          <div>Entry code: {procedure.entryCode}</div>
          <div>
            Customer withdrawal steps: {procedure.customerWithdrawal?.steps.length ?? 0}
          </div>
          <div>Agent deposit steps: {procedure.agentDeposit?.steps.length ?? 0}</div>
          <div>Agent airtime steps: {procedure.agentAirtime?.steps.length ?? 0}</div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={procedure.officiallyConfirmed === true}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  manualProcedure: current.manualProcedure
                    ? {
                        ...current.manualProcedure,
                        officiallyConfirmed: event.target.checked,
                        customerWithdrawal: current.manualProcedure.customerWithdrawal
                          ? {
                              ...current.manualProcedure.customerWithdrawal,
                              officiallyConfirmed: event.target.checked,
                            }
                          : null,
                        agentDeposit: current.manualProcedure.agentDeposit
                          ? {
                              ...current.manualProcedure.agentDeposit,
                              officiallyConfirmed: event.target.checked,
                            }
                          : null,
                        agentAirtime: current.manualProcedure.agentAirtime
                          ? {
                              ...current.manualProcedure.agentAirtime,
                              officiallyConfirmed: event.target.checked,
                            }
                          : null,
                        customerBalanceEnquiry: current.manualProcedure.customerBalanceEnquiry
                          ? {
                              ...current.manualProcedure.customerBalanceEnquiry,
                              officiallyConfirmed: event.target.checked,
                            }
                          : null,
                        agentBalanceEnquiry: current.manualProcedure.agentBalanceEnquiry
                          ? {
                              ...current.manualProcedure.agentBalanceEnquiry,
                              officiallyConfirmed: event.target.checked,
                            }
                          : null,
                        agentLastFiveTransactions:
                          current.manualProcedure.agentLastFiveTransactions
                            ? {
                                ...current.manualProcedure.agentLastFiveTransactions,
                                officiallyConfirmed: event.target.checked,
                              }
                            : null,
                      }
                    : current.manualProcedure,
                }))
              }
            />
            Manual procedure officially confirmed
          </label>
          {procedure.mtnSenderReference ? (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={procedure.mtnSenderReference.operationallyValidated === true}
                onChange={(event) =>
                  onChange((current) => ({
                    ...current,
                    manualProcedure: current.manualProcedure
                      ? {
                          ...current.manualProcedure,
                          mtnSenderReference: current.manualProcedure.mtnSenderReference
                            ? {
                                ...current.manualProcedure.mtnSenderReference,
                                operationallyValidated: event.target.checked,
                              }
                            : null,
                        }
                      : current.manualProcedure,
                  }))
                }
              />
              MTN sender-reference format operationally validated
            </label>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function StatusCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-3">
      <div className="text-[11px] uppercase tracking-wide text-gray-500">{label}</div>
      <div className="text-sm font-semibold text-[#102025]">{value}</div>
    </div>
  );
}

export { CASH_PICKUP_PHASE1_PROVIDERS };
