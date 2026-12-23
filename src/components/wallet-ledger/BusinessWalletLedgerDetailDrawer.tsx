import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import {
  formatBusinessWalletLedgerDateTime,
  formatBusinessWalletLedgerNgweeAsZmw,
} from '../../auth/businessWalletLedger';
import type {
  BusinessWalletLedgerEntry,
  BusinessWalletLedgerRole,
} from '../../types/businessWalletLedger';

function Field({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <div className="mt-1 text-sm font-semibold text-[#102025] break-words">
        {value}
      </div>
    </div>
  );
}

export const BusinessWalletLedgerDetailDrawer: React.FC<{
  entry: BusinessWalletLedgerEntry;
  role: BusinessWalletLedgerRole;
  businessName: string;
  businessId: string;
  onClose: () => void;
}> = ({ entry, role, businessName, businessId, onClose }) => {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previouslyFocused.current?.focus();
    };
  }, [onClose]);

  const supported = entry.type === 'manual_credit';
  const showReason = role === 'super_admin' && supported && Boolean(entry.reason);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
      role="presentation"
      onClick={onClose}
    >
      <aside
        id="wallet-ledger-detail-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-ledger-detail-title"
        className="h-full w-full max-w-md bg-white shadow-xl overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200">
          <h2
            id="wallet-ledger-detail-title"
            className="text-sm font-bold text-[#102025]"
          >
            Transaction details
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
            aria-label="Close transaction details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <Field label="Business name" value={businessName} />
          <Field
            label="Business ID"
            value={<span className="font-mono text-xs">{businessId}</span>}
          />
          <Field
            label="Transaction reference"
            value={<span className="font-mono text-xs break-all">{entry.entryId}</span>}
          />
          <Field
            label="Transaction date and time"
            value={formatBusinessWalletLedgerDateTime(entry.createdAt)}
          />
          <Field
            label="Transaction type"
            value={supported ? 'Manual Credit' : 'Unavailable'}
          />
          <Field
            label="Direction"
            value={supported ? 'Credit' : '—'}
          />
          <Field
            label="Credit amount"
            value={
              supported
                ? formatBusinessWalletLedgerNgweeAsZmw(entry.amountNgwee)
                : '—'
            }
          />
          <Field
            label="Settled balance after"
            value={
              supported
                ? formatBusinessWalletLedgerNgweeAsZmw(
                    entry.settledBalanceNgweeAfter
                  )
                : '—'
            }
          />
          <Field
            label="Held balance after"
            value={
              supported
                ? formatBusinessWalletLedgerNgweeAsZmw(entry.heldBalanceNgweeAfter)
                : '—'
            }
          />
          <Field
            label="Available balance after"
            value={
              supported
                ? formatBusinessWalletLedgerNgweeAsZmw(
                    entry.availableBalanceNgweeAfter
                  )
                : '—'
            }
          />
          {showReason && supported && entry.reason ? (
            <Field label="Reason" value={entry.reason} />
          ) : null}
        </div>
      </aside>
    </div>
  );
};
