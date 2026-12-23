import React from 'react';
import { BadgeCheck, Lock, Wallet } from 'lucide-react';
import { formatSharedBusinessWalletNgweeAsZmw } from '../../auth/sharedBusinessWalletSummary';

const amountClass =
  'font-mono font-extrabold tracking-tight break-words [overflow-wrap:anywhere] max-w-full';

export function LiveSharedWalletBalanceSkeleton() {
  return (
    <div
      id="global-wallet-balance-skeletons"
      className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr_1fr] gap-3 sm:gap-4"
      aria-hidden="true"
    >
      <div className="min-h-[132px] rounded-2xl bg-[#001A41]/90 animate-pulse" />
      <div className="min-h-[132px] rounded-2xl bg-white border border-slate-200 animate-pulse" />
      <div className="min-h-[132px] rounded-2xl bg-white border border-slate-200 animate-pulse" />
    </div>
  );
}

export const LiveSharedWalletBalanceCards: React.FC<{
  availableBalanceNgwee: number;
  settledBalanceNgwee: number;
  heldBalanceNgwee: number;
}> = ({
  availableBalanceNgwee,
  settledBalanceNgwee,
  heldBalanceNgwee,
}) => {
  return (
    <div
      id="global-wallet-balance-cards"
      className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr_1fr] gap-3 sm:gap-4"
    >
      <div
        id="global-wallet-available-card"
        className="min-h-[132px] rounded-2xl bg-[#001A41] px-4 sm:px-5 py-4 flex flex-col justify-between"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
            Available Balance
          </p>
          <div className="w-8 h-8 rounded-lg bg-white/10 text-white flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <p
          className={`${amountClass} text-[clamp(1.25rem,2.6vw,1.875rem)] text-white mt-3`}
        >
          {formatSharedBusinessWalletNgweeAsZmw(availableBalanceNgwee)}
        </p>
      </div>

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:contents gap-3 sm:gap-4">
        <div
          id="global-wallet-settled-card"
          className="min-h-[132px] rounded-2xl bg-white border border-slate-200 shadow-xs px-4 sm:px-5 py-4 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Settled Balance
            </p>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <BadgeCheck className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p
            className={`${amountClass} text-[clamp(1.05rem,2vw,1.35rem)] text-[#102025] mt-3`}
          >
            {formatSharedBusinessWalletNgweeAsZmw(settledBalanceNgwee)}
          </p>
        </div>

        <div
          id="global-wallet-held-card"
          className="min-h-[132px] rounded-2xl bg-white border border-slate-200 shadow-xs px-4 sm:px-5 py-4 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Held Balance
            </p>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p
            className={`${amountClass} text-[clamp(1.05rem,2vw,1.35rem)] text-[#102025] mt-3`}
          >
            {formatSharedBusinessWalletNgweeAsZmw(heldBalanceNgwee)}
          </p>
        </div>
      </div>
    </div>
  );
};
