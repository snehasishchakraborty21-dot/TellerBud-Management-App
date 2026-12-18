import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  adminCustomerDisplayName,
  adminCustomerRegistrationLabel,
  formatAdminCustomerTimestamp,
  mapAdminCustomersError,
} from '../../auth/adminCustomers';
import { getAdminCustomer } from '../../services/adminCustomersService';
import type { AdminCustomerListItem } from '../../types/adminCustomers';
import { LiveAdminCustomerWalletSection } from './LiveAdminCustomerWalletSection';

function FlagRow({ label, value, hint }: { label: string; value: boolean; hint: string }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 border-b border-slate-100 last:border-0">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span
          className={`font-semibold ${value ? 'text-emerald-700' : 'text-slate-400'}`}
        >
          {value ? 'Yes' : 'No'}
        </span>
      </div>
      <p className="text-[10px] text-slate-400 leading-relaxed">{hint}</p>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="text-xs text-slate-800 break-all">{value}</p>
    </div>
  );
}

const UNSUPPORTED_SECTIONS = [
  {
    title: 'Requests',
    body: 'Customer request history is not available on this directory view.',
  },
  {
    title: 'Transactions',
    body: 'Transaction and activity history is not available on this directory view.',
  },
  {
    title: 'Identity documents',
    body: 'NRC and selfie contents are not returned by getAdminCustomer. Registration only exposes whether those steps were submitted as boolean flags.',
  },
  {
    title: 'Security material',
    body: 'Passcodes, security answers, and recovery material are not shown. Only boolean step flags (passcode saved / security questions saved) are available.',
  },
  {
    title: 'Account actions',
    body: 'Suspension, edits, exports, and recovery actions are not supported on the live Customer directory.',
  },
] as const;

/**
 * Live Super Admin Customer detail — getAdminCustomer plus read-only wallet.
 * Never substitutes a list row or mock Customer.
 */
export const LiveAdminCustomerDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const requestIdRef = useRef(0);

  const [customer, setCustomer] = useState<AdminCustomerListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    const customerId = (id || '').trim();
    const requestId = ++requestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    setLoading(true);
    setError(null);
    setNotFound(false);
    setCustomer(null);

    if (!customerId) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    try {
      const result = await getAdminCustomer(customerId);
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      if (result.customer.customerId !== customerId) {
        setNotFound(true);
        return;
      }
      setCustomer(result.customer);
    } catch (err) {
      if (
        requestId !== requestIdRef.current ||
        keyAtStart !== sessionKeyRef.current
      ) {
        return;
      }
      const mapped = mapAdminCustomersError(err);
      if (mapped.kind === 'not_found') {
        setNotFound(true);
        setError(null);
      } else {
        setError(mapped.message);
      }
    } finally {
      if (
        requestId === requestIdRef.current &&
        keyAtStart === sessionKeyRef.current
      ) {
        setLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    document.title = 'Customer Profile | TellerBud';
    void load();
  }, [sessionKey, id, load]);

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center gap-2 text-xs text-gray-500">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading Customer…
      </div>
    );
  }

  if (notFound || (!customer && !error)) {
    return (
      <div className="max-w-lg mx-auto py-12 px-4">
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-3 shadow-sm">
          <h1 className="text-base font-bold text-[#102025]">
            Customer unavailable
          </h1>
          <p className="text-xs text-gray-600 leading-relaxed">
            The requested Customer could not be loaded from getAdminCustomer.
            Missing or unmappable profiles show this state — mock Customers and
            list-row substitution are not used.
          </p>
          {id && (
            <p className="text-[11px] font-mono text-slate-400 break-all">
              customerId: {id}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => navigate('/super-admin/people/customers')}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-lg mx-auto py-12 px-4">
        <div
          role="alert"
          className="bg-white border border-red-100 rounded-2xl p-6 space-y-3 shadow-sm"
        >
          <div className="flex items-start gap-2 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/super-admin/people/customers')}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!customer) return null;

  const registrationLabel = adminCustomerRegistrationLabel(customer);

  return (
    <div className="space-y-5 max-w-4xl mx-auto px-4 sm:px-6 py-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/super-admin/people/customers')}
            className="mt-1 p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
            aria-label="Back to Customers"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-full bg-[#0D93AA]/10 text-[#0D93AA] text-sm font-bold flex items-center justify-center shrink-0">
                {customer.avatarInitials}
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold text-[#102025] truncate">
                  {adminCustomerDisplayName(customer)}
                </h1>
                <p className="text-[11px] font-mono text-slate-400 truncate">
                  {customer.customerId}
                </p>
              </div>
            </div>
            <p
              className={`mt-2 inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                customer.registrationStatus === 'active' &&
                customer.registrationComplete
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
                  : 'bg-amber-50 text-amber-900 border-amber-100'
              }`}
            >
              {registrationLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">Profile & registration</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Fact label="Customer name" value={adminCustomerDisplayName(customer)} />
          <Fact label="Verified phone" value={customer.phoneE164 || '—'} />
          <Fact
            label="Phone verification time"
            value={formatAdminCustomerTimestamp(customer.phoneVerifiedAt)}
          />
          <Fact
            label="Registration completion time"
            value={
              customer.registrationCompletedAt
                ? formatAdminCustomerTimestamp(customer.registrationCompletedAt)
                : 'Not completed'
            }
          />
          <Fact label="Country" value={customer.country || '—'} />
          <Fact
            label="Profile updated"
            value={formatAdminCustomerTimestamp(customer.profileUpdatedAt)}
          />
          <Fact
            label="Terms accepted version"
            value={customer.termsAcceptedVersion || '—'}
          />
          <Fact
            label="Privacy accepted version"
            value={customer.privacyAcceptedVersion || '—'}
          />
          <Fact
            label="Policies accepted at"
            value={formatAdminCustomerTimestamp(customer.policiesAcceptedAt)}
          />
        </div>
        {customer.registrationStatus === 'incomplete' && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3 leading-relaxed">
            This registration is incomplete and is not presented as an active
            Customer account.
          </p>
        )}
      </section>

      <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900 mb-1">
          Registration step flags
        </h2>
        <p className="text-[11px] text-slate-500 mb-3 leading-relaxed">
          These are boolean completion flags from registration steps — not
          document previews, selfie images, or identity verification approvals.
        </p>
        <FlagRow
          label="NRC submitted"
          value={customer.nrcSubmitted}
          hint="Indicates the NRC registration step was recorded as submitted."
        />
        <FlagRow
          label="Selfie submitted"
          value={customer.selfieSubmitted}
          hint="Indicates the selfie registration step was recorded as submitted."
        />
        <FlagRow
          label="Passcode saved"
          value={customer.passcodeSaved}
          hint="Indicates a passcode was saved during registration. The passcode itself is never shown."
        />
        <FlagRow
          label="Security questions saved"
          value={customer.securityQuestionsSaved}
          hint="Indicates security questions were saved. Answers are never shown."
        />
      </section>

      <LiveAdminCustomerWalletSection
        customerId={(id || '').trim()}
        sessionKey={sessionKey}
      />

      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          Unsupported on live directory
        </h2>
        {UNSUPPORTED_SECTIONS.map((section) => (
          <div
            key={section.title}
            className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex gap-2.5"
          >
            <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-slate-700">
                {section.title} unavailable
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                {section.body}
              </p>
            </div>
          </div>
        ))}
        <Link
          to="/super-admin/wallets/credit-customer-wallet"
          className="inline-flex text-xs font-semibold text-[#0D93AA] hover:underline"
        >
          Open Credit Customer Wallet
        </Link>
      </section>
    </div>
  );
};
