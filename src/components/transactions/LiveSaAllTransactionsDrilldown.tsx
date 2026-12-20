import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { AdminCashPickupTransactionsMonitor } from '../cash-pickup/AdminCashPickupTransactionsMonitor';
import { AdminPeerCashFloatTransactionsMonitor } from '../peer-cash-float/AdminPeerCashFloatTransactionsMonitor';
import { AdminCashFloatTransactionsMonitor } from '../cash-float/AdminCashFloatTransactionsMonitor';
import { AdminWalkInMonitor } from '../walk-in/AdminWalkInMonitor';
import { buildAdminAllTransactionsSearch } from '../../auth/adminAllTransactionsBusinessRows';
import type {
  AdminAllTransactionsSource,
  AdminAllTxnRequestType,
  AdminAllTxnWalkInType,
  AdminLiveMonitorScope,
} from '../../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
} from '../../types/adminAllTransactionsBusinessRows';

export const LiveSaAllTransactionsDrilldown: React.FC<{
  source: AdminAllTransactionsSource;
  businessId: string;
  fromDate: string;
  toDate: string;
  transactionType: AdminAllTxnWalkInType | null;
  requestType: AdminAllTxnRequestType | null;
}> = ({
  source,
  businessId,
  fromDate,
  toDate,
  transactionType,
  requestType,
}) => {
  const navigate = useNavigate();
  const scope: AdminLiveMonitorScope = {
    businessId,
    fromDate,
    toDate,
    transactionType,
    requestType,
    lockBusiness: true,
  };

  return (
    <div className="h-full flex flex-col min-h-0 md:overflow-hidden overflow-y-auto p-3 sm:p-4 lg:p-5 gap-3 sm:gap-4 max-w-[1720px] w-full mx-auto">
      <button
        type="button"
        onClick={() => {
          const query = buildAdminAllTransactionsSearch({
            source,
            fromDate,
            toDate,
            transactionType,
            requestType,
          });
          navigate(`/super-admin/transactions/all?${query}`);
        }}
        className="self-start inline-flex items-center gap-1 text-xs font-semibold text-[#0D93AA] cursor-pointer"
      >
        <ChevronLeft size={14} />
        Back to All Transactions
      </button>
      <div className="flex-1 min-h-0">
        {source === ADMIN_ALL_TXN_SOURCE_WALK_IN ? (
          <AdminWalkInMonitor scope={scope} />
        ) : source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ? (
          <AdminPeerCashFloatTransactionsMonitor scope={scope} />
        ) : source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT ? (
          <AdminCashFloatTransactionsMonitor scope={scope} />
        ) : (
          <AdminCashPickupTransactionsMonitor scope={scope} />
        )}
      </div>
    </div>
  );
};
