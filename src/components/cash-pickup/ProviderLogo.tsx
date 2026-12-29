import React from 'react';
import { findPhase1Provider } from '../../types/cashPickupPhase1';

export function ProviderLogo({
  vendorCode,
  vendorName,
  size = 28,
}: {
  vendorCode: string;
  vendorName?: string;
  size?: number;
}) {
  const provider = findPhase1Provider(vendorCode);
  const label = vendorName || provider?.vendorName || vendorCode;
  if (!provider) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-gray-100 text-[10px] font-semibold text-gray-600">
        {label.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      src={provider.logoSrc}
      alt={`${label} logo`}
      width={size}
      height={size}
      className="rounded-md object-contain"
    />
  );
}
