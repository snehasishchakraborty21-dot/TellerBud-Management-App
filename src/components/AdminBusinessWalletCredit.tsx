import React, { useRef, useState } from 'react';
import {
  creditBusinessWalletManually,
  type BusinessWalletCreditReceipt,
} from '../services/adminBusinessWalletCreditService';
import {
  validateWalletCreditAmount,
  validateWalletCreditReason,
  WALLET_CREDIT_MAX_AMOUNT_LABEL,
} from '../utils/walletCreditUtils';

export function AdminBusinessWalletCredit({
  businessId,
  businessName,
  onCredited,
}: {
  businessId: string;
  businessName: string;
  onCredited: () => Promise<boolean>;
}) {
  const [step, setStep] = useState<'closed' | 'form' | 'confirm' | 'receipt'>('closed');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [frozen, setFrozen] = useState<{ amount: string; reason: string } | null>(null);
  const [retryKey, setRetryKey] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<BusinessWalletCreditReceipt | null>(null);
  const [error, setError] = useState('');
  const [refreshError, setRefreshError] = useState(false);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);

  const reset = () => {
    if (inFlight.current) return;
    setStep('closed');
    setAmount('');
    setReason('');
    setFrozen(null);
    setRetryKey(null);
    setReceipt(null);
    setError('');
    setRefreshError(false);
  };

  const continueToConfirm = (event: React.FormEvent) => {
    event.preventDefault();
    const validAmount = validateWalletCreditAmount(amount);
    const validReason = validateWalletCreditReason(reason);
    if (!validAmount.ok || !validReason.ok) {
      setError(validAmount.message || validReason.message || 'Check the details.');
      return;
    }
    setFrozen({ amount: validAmount.value!, reason: validReason.value! });
    setRetryKey(null);
    setError('');
    setStep('confirm');
  };

  const confirm = async () => {
    if (!frozen || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError('');
    const key = retryKey || crypto.randomUUID();
    setRetryKey(key);
    try {
      const saved = await creditBusinessWalletManually({
        businessId,
        ...frozen,
        idempotencyKey: key,
      });
      setReceipt(saved);
      setStep('receipt');
      try {
        setRefreshError(!(await onCredited()));
      } catch {
        setRefreshError(true);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Credit could not be confirmed. Check the wallet before retrying.'
      );
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-base text-gray-900">Manual business wallet credit</h3>
          <p className="text-xs text-slate-600 mt-1">Maximum {WALLET_CREDIT_MAX_AMOUNT_LABEL} per credit.</p>
        </div>
        {step === 'closed' ? (
          <button type="button" onClick={() => setStep('form')}
            className="px-4 py-2 rounded-lg bg-[#0D93AA] text-white text-sm font-semibold">
            Credit wallet
          </button>
        ) : (
          <button type="button" disabled={pending} onClick={reset}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm disabled:opacity-50">
            Close
          </button>
        )}
      </div>

      {step === 'form' && (
        <form onSubmit={continueToConfirm} className="grid gap-3 max-w-md">
          <p className="text-sm text-slate-700">{businessName} · {businessId}</p>
          <label className="text-sm font-medium">Amount (ZMW)
            <input value={amount} onChange={(event) => setAmount(event.target.value)}
              inputMode="decimal" required className="mt-1 w-full border rounded-lg p-2" />
          </label>
          <label className="text-sm font-medium">Reason
            <textarea value={reason} onChange={(event) => setReason(event.target.value)}
              required maxLength={200} className="mt-1 w-full border rounded-lg p-2" />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#0D93AA] text-white text-sm font-semibold">
            Review credit
          </button>
        </form>
      )}

      {step === 'confirm' && frozen && (
        <div className="space-y-3 text-sm">
          <p>Credit <strong>ZMW {frozen.amount}</strong> to <strong>{businessName}</strong> ({businessId})?</p>
          <p>Reason: {frozen.reason}</p>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={pending} onClick={() => {
              setStep('form'); setFrozen(null); setRetryKey(null); setError('');
            }} className="px-4 py-2 border rounded-lg disabled:opacity-50">Edit</button>
            <button type="button" disabled={pending} onClick={() => void confirm()}
              className="px-4 py-2 rounded-lg bg-[#0D93AA] text-white disabled:opacity-50">
              {pending ? 'Crediting…' : 'Confirm credit'}
            </button>
          </div>
        </div>
      )}

      {step === 'receipt' && receipt && (
        <div role="status" className="space-y-2 text-sm">
          <p className="font-semibold text-emerald-700">Credit recorded: ZMW {receipt.amount}</p>
          <p>Ledger entry: {receipt.ledgerEntryId}</p>
          <p>New available balance: ZMW {receipt.availableBalance}</p>
          {refreshError && <p className="text-amber-700">Balance refresh failed. The credit was recorded; refresh the wallet summary.</p>}
        </div>
      )}
    </div>
  );
}
