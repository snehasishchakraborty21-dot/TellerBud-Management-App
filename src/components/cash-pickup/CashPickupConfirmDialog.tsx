import React, { useEffect, useId, useRef } from 'react';

export function CashPickupConfirmDialog({
  title,
  confirmLabel,
  destructive = false,
  details,
  guidance,
  reason,
  onReasonChange,
  reasonRequired = false,
  saving,
  conflictMessage,
  onCancel,
  onConfirm,
  onReload,
}: {
  title: string;
  confirmLabel: string;
  destructive?: boolean;
  details: Array<{ label: string; value: string }>;
  guidance?: string;
  reason?: string;
  onReasonChange?: (value: string) => void;
  reasonRequired?: boolean;
  saving: boolean;
  conflictMessage?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  onReload?: () => void;
}) {
  const reasonInvalid = reasonRequired && !(reason ?? '').trim();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previouslyFocused.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusable = dialog?.querySelector<HTMLElement>(
      'button, [href], textarea, input, select, [tabindex]:not([tabindex="-1"])'
    );
    focusable?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        event.preventDefault();
        onCancel();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], textarea, input, select, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((item) => !item.hasAttribute('disabled'));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus();
    };
  }, [onCancel, saving]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[min(90vh,40rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-lg"
      >
        {conflictMessage ? (
          <>
            <div className="overflow-y-auto p-4">
              <h2 id={titleId} className="text-sm font-bold text-[#102025]">
                Version conflict
              </h2>
              <p className="mt-2 break-words text-xs text-red-700">{conflictMessage}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 p-4">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onReload}
                className="rounded-lg bg-[#0D93AA] px-3 py-2 text-xs font-semibold text-white"
              >
                Reload Latest Version
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="overflow-y-auto p-4">
              <h2 id={titleId} className="text-sm font-bold text-[#102025]">
                {title}
              </h2>
              <dl className="mt-3 space-y-1 text-xs text-gray-600">
                {details.map((item) => (
                  <div key={item.label}>
                    <dt className="inline font-semibold text-[#102025]">{item.label}: </dt>
                    <dd className="inline break-all">{item.value}</dd>
                  </div>
                ))}
              </dl>
              {guidance ? (
                <p className="mt-2 break-words text-xs text-gray-600">{guidance}</p>
              ) : null}
              {reasonRequired ? (
                <label className="mt-3 block text-xs font-semibold text-[#102025]">
                  Reason for Rejection
                  <textarea
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                    rows={3}
                    value={reason ?? ''}
                    onChange={(event) => onReasonChange?.(event.target.value)}
                  />
                </label>
              ) : null}
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 p-4">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || reasonInvalid}
                onClick={onConfirm}
                className={`rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                  destructive ? 'bg-red-700' : 'bg-[#0D93AA]'
                }`}
              >
                {saving ? 'Submitting…' : confirmLabel}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
