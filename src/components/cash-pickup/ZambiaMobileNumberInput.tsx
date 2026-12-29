import React from 'react';
import { applyZambiaMobileInput } from '../../utils/zambiaReceivingMobile';

export function ZambiaMobileNumberInput({
  id = 'receiving-mobile-number',
  label,
  value,
  error,
  onChange,
}: {
  id?: string;
  label: string;
  value: string;
  error?: string | null;
  onChange: (next: { localDigits: string; canonical: string | null; error: string | null }) => void;
}) {
  return (
    <label className="block text-xs font-semibold text-[#102025]" htmlFor={id}>
      {label}
      <div className="mt-1 flex overflow-hidden rounded-lg border border-gray-200">
        <span className="inline-flex items-center bg-gray-50 px-3 text-sm font-semibold text-[#102025]">
          +260
        </span>
        <input
          id={id}
          type="tel"
          value={value}
          inputMode="numeric"
          autoComplete="tel-national"
          aria-label={label}
          onChange={(event) => onChange(applyZambiaMobileInput(event.target.value))}
          onPaste={(event) => {
            event.preventDefault();
            onChange(applyZambiaMobileInput(event.clipboardData.getData('text')));
          }}
          className="w-full px-3 py-2 text-sm font-normal"
        />
      </div>
      {error ? <p className="mt-1 text-xs font-normal text-red-700">{error}</p> : null}
    </label>
  );
}
