import React from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Lock,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { formatSharedBusinessWalletNgweeAsZmw } from '../../auth/sharedBusinessWalletSummary';
import { useAuth } from '../../context/AuthContext';
import { useSharedBusinessWalletSummary } from '../../hooks/useSharedBusinessWalletSummary';

const amountClass =
  'font-mono font-extrabold tracking-tight break-words [overflow-wrap:anywhere] max-w-full';

const actionButtonClass =
  'inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white hover:bg-gray-50 cursor-pointer disabled:opacity-60 whitespace-nowrap';

function BalanceSkeleton() {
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

export const LiveSharedGlobalWalletOverview: React.FC = () => {
  const { currentUser } = useAuth();
  const { status, summary, error, isRefreshing, refresh } =
    useSharedBusinessWalletSummary();

  const businessName = currentUser?.businessName?.trim() || 'Business';
  const businessId = currentUser?.businessId?.trim() || '';
  const showActiveBadge = currentUser?.accountStatus === 'Active';

  const provisioned =
    status === 'ready' &&
    summary?.walletProvisioningState === 'provisioned' &&
    summary.wallet;
  const notProvisioned =
    status === 'ready' &&
    summary?.walletProvisioningState === 'not_provisioned';
  const unavailable =
    status === 'ready' && summary?.walletProvisioningState === 'unavailable';
  const showRetry = status === 'error' || unavailable;
  const showRefresh = !showRetry;

  return (
    <div
      id="global-wallet-page"
      className="h-full min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-5 w-full max-w-none box-border"
    >
      <div className="w-full space-y-3 sm:space-y-4">
        <div
          id="global-wallet-identity-row"
          className="w-full bg-white border border-gray-100 rounded-xl px-3.5 sm:px-4 py-3 shadow-xs flex flex-col min-[360px]:flex-row min-[360px]:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0 w-full min-[360px]:w-auto">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-[#0D93AA]/15 text-[#0D93AA] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold text-[#102025] break-words">
                  {businessName}
                </p>
                {showActiveBadge && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Active
                  </span>
                )}
              </div>
              {businessId && (
                <p className="text-xs text-gray-500 font-mono mt-0.5 break-words">
                  Business ID: {businessId}
                </p>
              )}
            </div>
          </div>

          {showRefresh && (
            <button
              id="refresh-global-wallet-btn"
              type="button"
              onClick={refresh}
              disabled={status === 'loading' || isRefreshing}
              className={`${actionButtonClass} self-end min-[360px]:self-auto`}
              aria-label="Refresh wallet balances"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-slate-500 ${
                  isRefreshing || status === 'loading' ? 'animate-spin' : ''
                }`}
              />
              <span>Refresh</span>
            </button>
          )}
        </div>

        {status === 'loading' && (
          <div role="status" aria-live="polite">
            <span className="sr-only">Loading wallet…</span>
            <BalanceSkeleton />
          </div>
        )}

        {status === 'error' && (
          <div
            id="global-wallet-error-panel"
            className="w-full bg-white border border-slate-200 rounded-2xl shadow-xs px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-red-700">
                {error || 'Unable to load the wallet summary right now.'}
              </p>
            </div>
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7D91] rounded-lg cursor-pointer self-start"
            >
              Retry
            </button>
          </div>
        )}

        {notProvisioned && (
          <div
            id="global-wallet-empty-panel"
            className="w-full bg-white border border-slate-200 rounded-2xl shadow-xs px-4 py-4 flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-lg bg-slate-50 text-slate-500 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              Wallet not provisioned
            </p>
          </div>
        )}

        {unavailable && (
          <div
            id="global-wallet-unavailable-panel"
            className="w-full bg-white border border-slate-200 rounded-2xl shadow-xs px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Wallet unavailable
              </p>
            </div>
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7D91] rounded-lg cursor-pointer self-start"
            >
              Retry
            </button>
          </div>
        )}

        {provisioned && summary.wallet && (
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
                {formatSharedBusinessWalletNgweeAsZmw(
                  summary.wallet.availableBalanceNgwee
                )}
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
                  {formatSharedBusinessWalletNgweeAsZmw(
                    summary.wallet.settledBalanceNgwee
                  )}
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
                  {formatSharedBusinessWalletNgweeAsZmw(
                    summary.wallet.heldBalanceNgwee
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
