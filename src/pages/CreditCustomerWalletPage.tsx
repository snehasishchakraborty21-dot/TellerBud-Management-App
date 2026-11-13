import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Landmark,
  Loader2,
  Phone,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import { formatZMW } from '../utils/formatters';
import { walletCreditService } from '../services/walletCreditService';
import {
  CreditCustomerWalletResult,
  WalletCreditCustomerLookup,
  WalletCreditError,
  WalletCreditStep,
} from '../types/walletCredit';
import {
  isExactZambiaE164Phone,
  normalizeZambiaPhoneInput,
  resolveWalletCreditIdempotencyKey,
  validateWalletCreditAmount,
  validateWalletCreditReason,
  WALLET_CREDIT_MAX_AMOUNT_LABEL,
} from '../utils/walletCreditUtils';
import { isDemoUiEnabled } from '../config/productionSafety';

function BalanceTile({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: number;
  tone?: 'default' | 'emerald' | 'amber';
}) {
  const toneClass =
    tone === 'emerald'
      ? 'border-emerald-200/80 bg-gradient-to-r from-white via-white to-emerald-50/20'
      : tone === 'amber'
        ? 'border-amber-200/80 bg-gradient-to-r from-white via-white to-amber-50/20'
        : 'border-gray-200/90 bg-white';
  const valueClass =
    tone === 'emerald'
      ? 'text-emerald-700'
      : tone === 'amber'
        ? 'text-amber-700'
        : 'text-[#102025]';

  return (
    <div
      className={`rounded-xl border px-4 py-3 shadow-2xs ${toneClass}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className={`mt-1 text-[15px] font-bold font-mono tracking-tight ${valueClass}`}>
        {formatZMW(value)}
      </p>
    </div>
  );
}

export const CreditCustomerWalletPage: React.FC = () => {
  const [step, setStep] = useState<WalletCreditStep>('lookup');
  const [phoneInput, setPhoneInput] = useState('+260');
  const [lookup, setLookup] = useState<WalletCreditCustomerLookup | null>(null);
  const [amountStr, setAmountStr] = useState('');
  /** Exact two-decimal amount string frozen at confirmation (e.g. "20.00"). */
  const [exactAmount, setExactAmount] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<WalletCreditError | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isCrediting, setIsCrediting] = useState(false);
  const [success, setSuccess] = useState<CreditCustomerWalletResult | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [idempotencyFingerprint, setIdempotencyFingerprint] = useState<string | null>(
    null
  );

  const phoneNormalized = useMemo(
    () => normalizeZambiaPhoneInput(phoneInput),
    [phoneInput]
  );
  const phoneValid = isExactZambiaE164Phone(phoneNormalized);
  const amountCheck = validateWalletCreditAmount(amountStr);
  const reasonCheck = validateWalletCreditReason(reason);
  const canContinueToConfirm =
    Boolean(lookup) && amountCheck.ok && reasonCheck.ok && !isCrediting;

  const handlePhoneChange = (value: string) => {
    setPhoneInput(normalizeZambiaPhoneInput(value));
    setError(null);
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLookup(null);
    setSuccess(null);

    if (!phoneValid) {
      setError({
        kind: 'validation',
        message:
          'Enter an exact Zambia phone number as +260 followed by nine digits.',
      });
      return;
    }

    setIsLookingUp(true);
    try {
      const result = await walletCreditService.lookupCustomerForWalletCredit(
        phoneNormalized
      );
      setLookup(result);
      setAmountStr('');
      setExactAmount(null);
      setReason('');
      setIdempotencyKey(null);
      setIdempotencyFingerprint(null);
      setStep('details');
    } catch (err) {
      setError(err as WalletCreditError);
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleContinueToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!canContinueToConfirm || !amountCheck.value || !reasonCheck.value) {
      setError({
        kind: 'validation',
        message:
          amountCheck.message ||
          reasonCheck.message ||
          'Complete amount and reason before confirming.',
      });
      return;
    }
    // Freeze the exact two-decimal string for confirm / submit / unchanged retry.
    setExactAmount(amountCheck.value);
    setStep('confirm');
  };

  const handleConfirmCredit = async () => {
    const amountToSend = exactAmount || amountCheck.value;
    if (!lookup || !amountToSend || !reasonCheck.value) {
      return;
    }
    if (isCrediting) return;

    setError(null);
    setIsCrediting(true);

    const resolved = resolveWalletCreditIdempotencyKey({
      customerId: lookup.customerId,
      amount: amountToSend,
      reason: reasonCheck.value,
      previousFingerprint: idempotencyFingerprint,
      previousKey: idempotencyKey,
    });
    setIdempotencyKey(resolved.idempotencyKey);
    setIdempotencyFingerprint(resolved.fingerprint);

    try {
      const result = await walletCreditService.creditCustomerWallet({
        customerId: lookup.customerId,
        amount: amountToSend,
        reason: reasonCheck.value,
        idempotencyKey: resolved.idempotencyKey,
      });
      setSuccess(result);
      setStep('success');
    } catch (err) {
      setError(err as WalletCreditError);
    } finally {
      setIsCrediting(false);
    }
  };

  const handleStartOver = () => {
    setStep('lookup');
    setPhoneInput('+260');
    setLookup(null);
    setAmountStr('');
    setExactAmount(null);
    setReason('');
    setError(null);
    setSuccess(null);
    setIdempotencyKey(null);
    setIdempotencyFingerprint(null);
  };

  return (
    <div
      id="credit-customer-wallet-page"
      className="w-full max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 space-y-5 animate-in fade-in duration-200 pb-16"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div className="flex items-center gap-3">
          {isDemoUiEnabled() ? (
            <Link
              to="/super-admin/wallets/customers"
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-[#0D93AA] bg-white hover:bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl transition-colors shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Customer Wallets</span>
            </Link>
          ) : (
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 px-3 py-2 rounded-xl shadow-2xs">
              <Wallet className="w-4 h-4 text-[#0D93AA]" />
              <span>Live wallet credit</span>
            </div>
          )}
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
            <span>Wallets</span>
            <span>/</span>
            <span className="font-semibold text-slate-800">Credit Customer Wallet</span>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0D93AA] bg-cyan-50 border border-cyan-100 px-2.5 py-1 rounded-full">
          <Landmark className="w-3.5 h-3.5" />
          Live Firebase credit
        </div>
      </div>

      <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          This flow looks up and credits <span className="font-semibold">live Firebase
          customer wallets</span> only. Mock Customer Wallet rows and browser-stored
          balances are never used as verified balances or customer IDs.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-800"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold capitalize">
              {error.kind === 'not_found'
                ? 'Customer not found'
                : error.kind === 'permission'
                  ? 'Permission denied'
                  : error.kind === 'conflict'
                    ? 'Conflict'
                    : error.kind === 'network'
                      ? 'Network error'
                      : error.kind === 'validation'
                        ? 'Check your input'
                        : 'Credit failed'}
            </p>
            <p className="mt-0.5 leading-relaxed">{error.message}</p>
          </div>
        </div>
      )}

      {step === 'lookup' && (
        <section className="bg-white border border-gray-200/80 rounded-2xl shadow-xs p-5 sm:p-7 space-y-5">
          <div>
            <h1 className="text-xl font-bold text-[#102025] tracking-tight">
              Credit Customer Wallet
            </h1>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Enter the customer&apos;s exact mobile number to load live wallet balances
              from Firebase.
            </p>
          </div>

          <form onSubmit={handleLookup} className="space-y-4">
            <div>
              <label
                htmlFor="wallet-credit-phone"
                className="block text-[10.5px] font-bold text-gray-700 uppercase tracking-wider mb-1"
              >
                Customer phone (+260 + 9 digits)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
                <input
                  id="wallet-credit-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phoneInput}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="+260971234567"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-gray-50/70 border border-gray-200 rounded-xl text-sm font-mono text-[#102025] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] transition-all"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Exact format required: <span className="font-mono">+260XXXXXXXXX</span>
              </p>
            </div>

            <button
              type="submit"
              disabled={!phoneValid || isLookingUp}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {isLookingUp ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Looking up…</span>
                </>
              ) : (
                <>
                  <span>Look up customer</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </section>
      )}

      {(step === 'details' || step === 'confirm') && lookup && (
        <section className="bg-white border border-gray-200/80 rounded-2xl shadow-xs p-5 sm:p-7 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#102025] tracking-tight">
                {lookup.customerName}
              </h2>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 font-mono">
                <span>
                  <span className="text-slate-400 font-sans">Phone:</span>{' '}
                  {lookup.phoneE164}
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  <span className="text-slate-400 font-sans">Customer ID:</span>{' '}
                  {lookup.customerId}
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  <span className="text-slate-400 font-sans">Currency:</span>{' '}
                  {lookup.currency}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleStartOver}
              className="text-xs font-semibold text-slate-500 hover:text-[#0D93AA] underline-offset-2 hover:underline"
            >
              Change phone
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <BalanceTile label="Settled balance" value={lookup.settledBalance} />
            <BalanceTile label="Held amount" value={lookup.heldAmount} tone="amber" />
            <BalanceTile
              label="Spendable amount"
              value={lookup.spendableAmount}
              tone="emerald"
            />
          </div>

          {step === 'details' && (
            <form onSubmit={handleContinueToConfirm} className="space-y-4 pt-1">
              <div>
                <label
                  htmlFor="wallet-credit-amount"
                  className="block text-[10.5px] font-bold text-gray-700 uppercase tracking-wider mb-1"
                >
                  Credit amount (ZMW)
                </label>
                <input
                  id="wallet-credit-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountStr}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
                      setAmountStr(val);
                      setError(null);
                    }
                  }}
                  placeholder="0.00"
                  aria-describedby="wallet-credit-amount-hint wallet-credit-amount-error"
                  className={`w-full px-3.5 py-2.5 bg-gray-50/70 border rounded-xl text-sm font-mono text-[#102025] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] ${
                    amountStr.trim() && !amountCheck.ok
                      ? 'border-rose-300'
                      : 'border-gray-200'
                  }`}
                />
                <p
                  id="wallet-credit-amount-hint"
                  className="mt-1.5 text-[11px] text-slate-500 leading-relaxed"
                >
                  Maximum per credit: {WALLET_CREDIT_MAX_AMOUNT_LABEL}. Backend validation
                  remains authoritative if the server rejects the amount.
                </p>
                {amountStr.trim() && !amountCheck.ok && amountCheck.message && (
                  <p
                    id="wallet-credit-amount-error"
                    role="alert"
                    className="mt-1 text-[11px] font-medium text-rose-700"
                  >
                    {amountCheck.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="wallet-credit-reason"
                  className="block text-[10.5px] font-bold text-gray-700 uppercase tracking-wider mb-1"
                >
                  Reason (required)
                </label>
                <textarea
                  id="wallet-credit-reason"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setError(null);
                  }}
                  rows={3}
                  placeholder="Describe why this manual credit is being applied…"
                  className="w-full px-3.5 py-2.5 bg-gray-50/70 border border-gray-200 rounded-xl text-sm text-[#102025] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] resize-y min-h-[84px]"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
                <button
                  type="button"
                  onClick={handleStartOver}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canContinueToConfirm}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed"
                >
                  <span>Review confirmation</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {step === 'confirm' && (
            <div className="space-y-4 pt-1">
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2.5 text-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Confirm credit
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                  <p>
                    <span className="text-slate-400">Customer:</span>{' '}
                    <span className="font-semibold text-[#102025]">
                      {lookup.customerName}
                    </span>
                  </p>
                  <p>
                    <span className="text-slate-400">Customer ID:</span>{' '}
                    <span className="font-mono font-semibold">{lookup.customerId}</span>
                  </p>
                  <p>
                    <span className="text-slate-400">Phone:</span>{' '}
                    <span className="font-mono">{lookup.phoneE164}</span>
                  </p>
                  <p>
                    <span className="text-slate-400">Amount:</span>{' '}
                    <span className="font-mono font-bold text-[#102025]">
                      ZMW {exactAmount || amountCheck.value}
                    </span>
                  </p>
                </div>
                <p className="pt-1">
                  <span className="text-slate-400">Reason:</span>{' '}
                  <span className="font-medium text-[#102025]">{reasonCheck.value}</span>
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
                <button
                  type="button"
                  disabled={isCrediting}
                  onClick={() => {
                    setExactAmount(null);
                    setStep('details');
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
                >
                  Edit details
                </button>
                <button
                  type="button"
                  disabled={isCrediting}
                  onClick={() => void handleConfirmCredit()}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296] disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed"
                >
                  {isCrediting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Crediting…</span>
                    </>
                  ) : (
                    <>
                      <Wallet className="w-4 h-4" />
                      <span>Confirm credit</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {step === 'success' && success && lookup && (
        <section className="bg-white border border-emerald-200/80 rounded-2xl shadow-xs p-5 sm:p-7 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-emerald-950 tracking-tight">
                Customer wallet credited
              </h2>
              <p className="text-xs text-emerald-800/90 mt-1 leading-relaxed">
                The live Firebase ledger accepted this credit. Mock listing balances were
                not updated.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs">
            <p>
              <span className="text-slate-400">Ledger entry ID:</span>{' '}
              <span className="font-mono font-bold text-[#102025]">
                {success.ledgerEntryId}
              </span>
            </p>
            <p>
              <span className="text-slate-400">Created:</span>{' '}
              <span className="font-semibold text-[#102025]">
                {success.created ? 'Yes (new credit)' : 'No (idempotent replay)'}
              </span>
            </p>
            <p>
              <span className="text-slate-400">Customer:</span>{' '}
              <span className="font-semibold">{lookup.customerName}</span>{' '}
              <span className="font-mono text-slate-600">({success.customerId})</span>
            </p>
            <p>
              <span className="text-slate-400">Currency:</span>{' '}
              <span className="font-mono font-semibold">{lookup.currency}</span>
            </p>
            <p>
              <span className="text-slate-400">Amount credited:</span>{' '}
              <span className="font-mono font-bold">ZMW {success.amount}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <BalanceTile label="Updated settled" value={success.settledBalance} />
            <BalanceTile label="Updated held" value={success.heldAmount} tone="amber" />
            <BalanceTile
              label="Updated spendable"
              value={success.spendableAmount}
              tone="emerald"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
            {isDemoUiEnabled() && (
              <Link
                to="/super-admin/wallets/customers"
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50"
              >
                Return to Customer Wallets
              </Link>
            )}
            <button
              type="button"
              onClick={handleStartOver}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#0D93AA] hover:bg-[#0b8296]"
            >
              Credit another wallet
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
