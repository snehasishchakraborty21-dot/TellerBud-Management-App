import React, { useEffect, useId, useRef, useState } from 'react';
import { FileSpreadsheet, FileText, X } from 'lucide-react';
import {
  defaultStatementPeriod,
  lusakaCivilDateFromUtcMs,
} from '../../auth/businessWalletStatement';
import { useBusinessWalletStatement } from '../../hooks/useBusinessWalletStatement';
import type {
  BusinessWalletStatementFormat,
  BusinessWalletStatementRole,
} from '../../types/businessWalletStatement';

export interface BusinessWalletStatementDialogProps {
  open: boolean;
  role: BusinessWalletStatementRole;
  businessId: string;
  businessName: string;
  onClose: () => void;
}

export const BusinessWalletStatementDialog: React.FC<
  BusinessWalletStatementDialogProps
> = ({ open, role, businessId, businessName, onClose }) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const firstFieldRef = useRef<HTMLInputElement | null>(null);
  const defaults = defaultStatementPeriod();
  const [fromDate, setFromDate] = useState(defaults.fromDate);
  const [toDate, setToDate] = useState(defaults.toDate);
  const [format, setFormat] = useState<BusinessWalletStatementFormat>('pdf');
  const statement = useBusinessWalletStatement({
    role,
    businessId,
    businessName,
  });

  useEffect(() => {
    if (!open) return;
    const next = defaultStatementPeriod();
    setFromDate(next.fromDate);
    setToDate(next.toDate);
    setFormat('pdf');
    statement.clearError();
    const previous = document.activeElement as HTMLElement | null;
    window.setTimeout(() => firstFieldRef.current?.focus(), 0);
    return () => {
      previous?.focus();
    };
    // Reset only when the dialog opens for a Business.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, businessId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !statement.generating) {
        event.preventDefault();
        handleClose();
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, statement.generating]);

  const handleClose = () => {
    statement.cancel();
    onClose();
  };

  if (!open) return null;

  const today = lusakaCivilDateFromUtcMs();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-3"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !statement.generating) {
          handleClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        id="business-wallet-statement-dialog"
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-slate-100">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-sm font-bold text-[#102025]"
            >
              Download Statement
            </h2>
            <p className="text-xs font-semibold text-slate-700 break-words mt-1">
              {businessName}
            </p>
            <p className="text-[11px] font-mono text-slate-500 break-all">
              {businessId}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={statement.generating}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
            aria-label="Close statement dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          className="px-4 py-3 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void statement.generate({ fromDate, toDate, format });
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              From Date
            </span>
            <input
              ref={firstFieldRef}
              id="wallet-statement-from-date"
              type="date"
              value={fromDate}
              max={today}
              onChange={(event) => setFromDate(event.target.value)}
              disabled={statement.generating}
              className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg"
              aria-required="true"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              To Date
            </span>
            <input
              id="wallet-statement-to-date"
              type="date"
              value={toDate}
              max={today}
              onChange={(event) => setToDate(event.target.value)}
              disabled={statement.generating}
              className="h-9 px-2.5 text-xs border border-slate-200 rounded-lg"
              aria-required="true"
            />
          </label>
          <fieldset className="space-y-1.5">
            <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              File Format
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'pdf' as const, label: 'PDF', Icon: FileText },
                  { value: 'csv' as const, label: 'CSV', Icon: FileSpreadsheet },
                ] as const
              ).map((option) => {
                const selected = format === option.value;
                return (
                  <label
                    key={option.value}
                    className={`relative flex items-center justify-center gap-2 h-11 rounded-lg border cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-[#0D93AA] focus-within:ring-offset-1 ${
                      selected
                        ? 'border-[#0D93AA] bg-[#0D93AA]/10 text-[#0D93AA]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    } ${statement.generating ? 'opacity-60 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="radio"
                      name="wallet-statement-format"
                      value={option.value}
                      checked={selected}
                      onChange={() => setFormat(option.value)}
                      disabled={statement.generating}
                      className="sr-only"
                    />
                    <option.Icon className="w-4 h-4" aria-hidden="true" />
                    <span className="text-xs font-semibold">{option.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {statement.error ? (
            <p
              id="wallet-statement-error"
              role="alert"
              className="text-xs font-semibold text-red-700"
            >
              {statement.error}
            </p>
          ) : null}
          {statement.statusMessage ? (
            <p className="text-xs font-semibold text-emerald-700" role="status">
              {statement.statusMessage}
            </p>
          ) : null}
          {statement.generating ? (
            <p className="text-xs font-semibold text-slate-600" role="status">
              Generating statement…
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center h-9 px-3 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="wallet-statement-download-btn"
              type="submit"
              disabled={statement.generating}
              className="inline-flex items-center h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7D91] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {statement.generating ? 'Downloading…' : 'Download'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
