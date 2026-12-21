import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, RefreshCw, Wallet } from 'lucide-react';
import { formatSharedBusinessWalletNgweeAsZmw } from '../../auth/sharedBusinessWalletSummary';
import { useSharedBusinessWalletSummary } from '../../hooks/useSharedBusinessWalletSummary';

export const LiveSharedWalletDashboardCard: React.FC<{
  refreshNonce?: number;
}> = ({ refreshNonce = 0 }) => {
  const navigate = useNavigate();
  const { status, summary, error, isRefreshing, refresh } =
    useSharedBusinessWalletSummary();
  const previousNonce = React.useRef(refreshNonce);

  React.useEffect(() => {
    if (refreshNonce !== previousNonce.current) {
      previousNonce.current = refreshNonce;
      refresh();
    }
  }, [refreshNonce, refresh]);

  const provisioned =
    status === 'ready' &&
    summary?.walletProvisioningState === 'provisioned' &&
    summary.wallet;

  let value: string | null = null;
  if (provisioned && summary.wallet) {
    value = formatSharedBusinessWalletNgweeAsZmw(
      summary.wallet.availableBalanceNgwee
    );
  } else if (
    status === 'ready' &&
    summary?.walletProvisioningState === 'not_provisioned'
  ) {
    value = 'Wallet not provisioned';
  } else if (
    status === 'ready' &&
    summary?.walletProvisioningState === 'unavailable'
  ) {
    value = 'Wallet unavailable';
  }

  const clickable = status === 'ready';

  return (
    <div
      id="live-shared-wallet-dashboard-card"
      onClick={() => {
        if (clickable) navigate('/business-owner/wallets/global-wallet');
      }}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={(e) => {
        if (clickable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          navigate('/business-owner/wallets/global-wallet');
        }
      }}
      className={`bg-white border border-gray-100 rounded-xl p-3.5 sm:p-4 shadow-xs transition-all duration-200 group flex flex-col justify-between min-h-[114px] h-full ${
        clickable
          ? 'hover:border-[#0D93AA]/30 hover:shadow-md cursor-pointer'
          : 'cursor-default'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider line-clamp-2 leading-snug">
          Global Wallet Balance
        </span>
        <div className="p-1.5 sm:p-2 rounded-lg shrink-0 bg-cyan-50 text-[#0D93AA]">
          <Wallet size={16} />
        </div>
      </div>

      <div className="mt-auto pt-1 w-full space-y-1">
        {status === 'loading' && (
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#0D93AA]" />
            <span>Loading…</span>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-red-700 leading-snug">
              {error || 'Unable to load the wallet summary right now.'}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                refresh();
              }}
              className="text-[11px] font-semibold text-[#0D93AA] cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {value && (
          <div className="flex items-baseline justify-between gap-1 w-full min-w-0">
            <span
              className={`font-bold tracking-tight font-mono text-[#0D93AA] min-w-0 ${
                provisioned
                  ? 'text-lg sm:text-xl break-words [overflow-wrap:anywhere]'
                  : 'text-xs sm:text-sm'
              }`}
            >
              {value}
            </span>
            {clickable && (
              <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#0D93AA] shrink-0 ml-auto" />
            )}
          </div>
        )}

        {status === 'ready' &&
          summary?.walletProvisioningState === 'unavailable' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                refresh();
              }}
              disabled={isRefreshing}
              className="text-[11px] font-semibold text-[#0D93AA] cursor-pointer disabled:opacity-60"
            >
              Retry
            </button>
          )}
      </div>
    </div>
  );
};
