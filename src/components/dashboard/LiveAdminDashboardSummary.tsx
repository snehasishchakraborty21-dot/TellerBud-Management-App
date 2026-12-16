import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Info,
  Loader2,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  LIVE_ADMIN_DASHBOARD_ASSIGNED_NOTE,
  LIVE_ADMIN_DASHBOARD_EXPIRED_NOTE,
  LIVE_ADMIN_DASHBOARD_PAGE_TOTAL_NOTE,
  LIVE_ADMIN_DASHBOARD_SCOPE_NOTE,
  adminDashboardMetricDisplayValue,
  mapAdminDashboardSummaryError,
} from '../../auth/adminDashboardSummary';
import { isPathAllowedInProduction } from '../../config/productionSafety';
import { getAdminDashboardSummary } from '../../services/adminDashboardSummaryService';
import type {
  AdminDashboardMetric,
  AdminDashboardSummary,
} from '../../types/adminDashboardSummary';

type LiveMetricRow = {
  id: string;
  label: string;
  metric: AdminDashboardMetric;
};

type StubRow = {
  id: string;
  label: string;
};

const PLATFORM_STUBS: StubRow[] = [
  { id: 'online-agents', label: 'Online Agents' },
  { id: 'wallet-balances', label: 'Wallet balances' },
  { id: 'withdrawals', label: 'Withdrawals' },
  { id: 'fees-revenue', label: 'Fees / revenue' },
  { id: 'provider-settlement', label: 'Provider settlement' },
  { id: 'matching-countdowns', label: 'Matching countdowns' },
  { id: 'todays-transactions', label: 'Today’s transactions' },
];

function CompactMetricCard({
  label,
  metric,
}: {
  label: string;
  metric: AdminDashboardMetric;
}) {
  const value = adminDashboardMetricDisplayValue(metric);
  const unavailable = metric.state === 'unavailable' || value === null;

  return (
    <div
      className="bg-white px-4 py-3 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between gap-3 min-h-[56px] h-[56px]"
      data-testid={`live-sa-metric-${label}`}
      data-metric-state={metric.state}
    >
      <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider truncate">
        {label}
      </span>
      {unavailable ? (
        <span className="shrink-0 text-[11px] font-bold text-gray-400 uppercase tracking-wide">
          Unavailable
        </span>
      ) : (
        <span className="shrink-0 text-[20px] font-bold font-mono tracking-tight leading-none text-[#0D93AA]">
          {value}
        </span>
      )}
    </div>
  );
}

function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="font-bold text-base text-[#102025]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function DirectoryLink({
  to,
  label,
  icon: Icon,
}: {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  if (!isPathAllowedInProduction(to)) {
    return null;
  }

  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] hover:underline"
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
      <ChevronRight className="w-3.5 h-3.5" />
    </Link>
  );
}

function AboutTheseFigures({
  summary,
}: {
  summary: AdminDashboardSummary;
}) {
  const [open, setOpen] = useState(false);

  const definitionLines = useMemo(() => {
    const rows: { label: string; text: string }[] = [];
    const push = (label: string, metric: AdminDashboardMetric) => {
      if (metric.state === 'complete' && metric.definition.trim()) {
        rows.push({ label, text: metric.definition.trim() });
      } else if (metric.state === 'unavailable' && metric.reason.trim()) {
        rows.push({ label, text: metric.reason.trim() });
      }
    };

    push('Active businesses', summary.businessesActiveCount);
    push('Suspended businesses', summary.businessesSuspendedCount);
    push(
      'Incomplete registrations',
      summary.customersRegistrationIncompleteCount
    );
    push('Active registrations', summary.customersRegistrationActiveCount);
    push('Awaiting agent', summary.cashPickupAwaitingAgentCount);
    push('Agent assigned', summary.cashPickupAgentAssignedCount);
    push('Completed', summary.cashPickupCompletedCount);
    push('Cancelled', summary.cashPickupCancelledCount);
    push('Expired', summary.cashPickupExpiredCount);
    push(
      'Cash Pickup requiring attention',
      summary.cashPickupAssignedRequiringAttentionCount
    );
    push(
      'Registered Agents (platform)',
      summary.registeredAgentsPlatformCount
    );
    return rows;
  }, [summary]);

  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-sm">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full cursor-pointer flex items-center justify-between gap-3 px-4 py-3 select-none text-left"
      >
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#102025]">
          <Info className="w-4 h-4 text-[#0D93AA] shrink-0" />
          About these figures
        </span>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 transition-transform shrink-0 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open ? (
        <div className="px-4 pb-4 pt-0 space-y-3 border-t border-gray-50">
          <p className="text-xs text-gray-500 leading-relaxed pt-3">
            {LIVE_ADMIN_DASHBOARD_SCOPE_NOTE}
          </p>
          <ul className="space-y-2 text-xs text-gray-500 leading-relaxed">
            <li>{LIVE_ADMIN_DASHBOARD_PAGE_TOTAL_NOTE}</li>
            <li>{LIVE_ADMIN_DASHBOARD_EXPIRED_NOTE}</li>
            <li>{LIVE_ADMIN_DASHBOARD_ASSIGNED_NOTE}</li>
          </ul>
          {definitionLines.length > 0 ? (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Source definitions
              </p>
              <dl className="space-y-2">
                {definitionLines.map((row) => (
                  <div key={row.label} className="grid gap-0.5">
                    <dt className="text-[11px] font-semibold text-gray-600">
                      {row.label}
                    </dt>
                    <dd className="text-[11px] text-gray-500 leading-snug font-mono break-words">
                      {row.text}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Live Super Admin dashboard — getAdminDashboardSummary only.
 * Visual language follows OperationalMetricsGrid + ActiveBusinessesCard.
 * No mock operational metrics, graphs, attention badges, or invented zeros.
 */
export const LiveAdminDashboardSummary: React.FC = () => {
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoading(true);
    setError(null);

    try {
      const result = await getAdminDashboardSummary();
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      setSummary(result.summary);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      // Never replace a failed load with cached mock / prior metrics.
      setSummary(null);
      setError(mapAdminDashboardSummaryError(err).message);
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    document.title = 'Dashboard | TellerBud';
    void load();
  }, [load, sessionKey]);

  const businessMetrics: LiveMetricRow[] = summary
    ? [
        {
          id: 'biz-active',
          label: 'Active businesses',
          metric: summary.businessesActiveCount,
        },
        {
          id: 'biz-suspended',
          label: 'Suspended businesses',
          metric: summary.businessesSuspendedCount,
        },
      ]
    : [];

  const customerMetrics: LiveMetricRow[] = summary
    ? [
        {
          id: 'cust-incomplete',
          label: 'Incomplete registrations',
          metric: summary.customersRegistrationIncompleteCount,
        },
        {
          id: 'cust-active',
          label: 'Active registrations',
          metric: summary.customersRegistrationActiveCount,
        },
      ]
    : [];

  const cashPickupMetrics: LiveMetricRow[] = summary
    ? [
        {
          id: 'cp-awaiting',
          label: 'Awaiting agent',
          metric: summary.cashPickupAwaitingAgentCount,
        },
        {
          id: 'cp-assigned',
          label: 'Agent assigned',
          metric: summary.cashPickupAgentAssignedCount,
        },
        {
          id: 'cp-completed',
          label: 'Completed',
          metric: summary.cashPickupCompletedCount,
        },
        {
          id: 'cp-cancelled',
          label: 'Cancelled',
          metric: summary.cashPickupCancelledCount,
        },
        {
          id: 'cp-expired',
          label: 'Expired',
          metric: summary.cashPickupExpiredCount,
        },
      ]
    : [];

  const unavailableFromSummary: StubRow[] = summary
    ? [
        {
          id: 'cp-attention',
          label: 'Cash Pickup requiring attention',
        },
        {
          id: 'agents-platform',
          label: 'Registered Agents (platform)',
        },
      ].filter((row) => {
        if (row.id === 'cp-attention') {
          return (
            summary.cashPickupAssignedRequiringAttentionCount.state ===
            'unavailable'
          );
        }
        return summary.registeredAgentsPlatformCount.state === 'unavailable';
      })
    : [];

  // If a Cash Pickup / business / customer metric is unavailable, keep it in
  // its section as an Unavailable compact card (not a fake zero), and also
  // list intentional platform gaps in “Not available yet”.

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-[#102025] tracking-tight">
            Dashboard
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Saved-status counts from the live Super Admin summary.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-[#0D93AA]/40 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800">
          <div className="flex items-start gap-2 flex-1 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center justify-center h-8 px-3 text-xs font-semibold text-red-900 bg-white border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      ) : null}

      {loading && !summary ? (
        <div className="space-y-6 animate-pulse" aria-busy="true">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-14 bg-slate-200 rounded-xl" />
            ))}
          </div>
          <div className="h-40 bg-slate-200 rounded-xl" />
          <div className="flex items-center justify-center gap-2 text-xs text-gray-500 pt-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading dashboard summary…
          </div>
        </div>
      ) : null}

      {summary && !error ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-6 flex flex-col">
              <SectionCard
                title="Businesses"
                action={
                  <DirectoryLink
                    to="/super-admin/people/business-onboarding"
                    label="Open Business Onboarding"
                    icon={Building2}
                  />
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {businessMetrics.map((row) => (
                    <CompactMetricCard
                      key={row.id}
                      label={row.label}
                      metric={row.metric}
                    />
                  ))}
                </div>
              </SectionCard>
            </div>

            <div className="lg:col-span-6 flex flex-col">
              <SectionCard
                title="Customer registrations"
                action={
                  <DirectoryLink
                    to="/super-admin/people/customers"
                    label="Open Customers"
                    icon={Users}
                  />
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {customerMetrics.map((row) => (
                    <CompactMetricCard
                      key={row.id}
                      label={row.label}
                      metric={row.metric}
                    />
                  ))}
                </div>
              </SectionCard>
            </div>
          </div>

          <SectionCard
            title="Cash Pickup"
            action={
              <DirectoryLink
                to="/super-admin/operations/requests"
                label="Open Cash Pickup Requests"
                icon={ClipboardList}
              />
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              {cashPickupMetrics.map((row) => (
                <CompactMetricCard
                  key={row.id}
                  label={row.label}
                  metric={row.metric}
                />
              ))}
            </div>
          </SectionCard>

          <section
            className="rounded-xl border border-gray-100 bg-slate-50/80 px-5 py-4"
            aria-labelledby="live-sa-not-available-heading"
          >
            <h2
              id="live-sa-not-available-heading"
              className="text-sm font-bold text-[#102025]"
            >
              Not available yet
            </h2>
            <p className="text-xs text-gray-500 mt-1 mb-3 leading-relaxed">
              These platform metrics are not wired to an authoritative live
              summary field. They are listed for honesty — not as zeros or live
              cards.
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5">
              {[...unavailableFromSummary, ...PLATFORM_STUBS].map((row) => (
                <li
                  key={row.id}
                  className="text-xs text-gray-500 flex items-center gap-2 min-h-[28px]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-300 shrink-0" />
                  <span>{row.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <AboutTheseFigures summary={summary} />
        </div>
      ) : null}
    </div>
  );
};
