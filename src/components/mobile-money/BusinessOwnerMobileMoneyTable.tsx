import React from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  MapPin,
  Store,
  HelpCircle,
  Eye,
} from 'lucide-react';
import {
  MobileMoneyTransaction,
  MobileMoneySortField,
  MobileMoneySortDirection,
  ServiceChannel,
  MobileMoneyTransactionType,
} from '../../types/mobileMoney';
import { formatZmwListingAmount } from '../../utils/formatters';
import { formatZambianPhone } from '../../utils/customerUtils';

interface BusinessOwnerMobileMoneyTableProps {
  transactions: MobileMoneyTransaction[];
  isLoading: boolean;
  sortField: MobileMoneySortField;
  sortDirection: MobileMoneySortDirection;
  onSort: (field: MobileMoneySortField) => void;
  onRowClick: (transaction: MobileMoneyTransaction) => void;
  onView?: (transaction: MobileMoneyTransaction) => void;
  highlightedReference?: string;
  containerRef?: React.RefObject<HTMLDivElement | null>;
}

const getVendorDisplayName = (vendor: string): string => {
  if (!vendor) return '';
  const normalized = vendor.trim().toLowerCase();
  switch (normalized) {
    case 'mtn':
    case 'mtn mobile money':
    case 'mtn momo':
      return 'MTN Mobile Money';
    case 'airtel':
    case 'airtel money':
      return 'Airtel Money';
    case 'zamtel':
    case 'zamtel kwacha':
      return 'Zamtel';
    case 'zanaco':
    case 'zanaco bank':
      return 'Zanaco';
    case 'fnb':
    case 'fnb zambia':
      return 'FNB';
    case 'indo':
    case 'indo zambia':
    case 'indo zambia bank':
    case 'indobank':
      return 'INDO';
    case 'stanbic':
    case 'stanbic bank':
      return 'Stanbic';
    case 'access':
    case 'access bank':
      return 'Access Bank';
    default:
      return vendor;
  }
};

// 2. Service Channel Badge (11px, compact, semibold)
const ChannelBadge: React.FC<{ channel: ServiceChannel }> = ({ channel }) => {
  if (channel === 'Pickup') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200/80 whitespace-nowrap">
        <MapPin size={11} className="text-teal-600 shrink-0" />
        <span>Pickup</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 whitespace-nowrap">
      <Store size={11} className="text-indigo-600 shrink-0" />
      <span>Walk-In</span>
    </span>
  );
};

// 3. Transaction Type Pill (11px, compact, semibold)
const TransactionTypeBadge: React.FC<{ type: MobileMoneyTransactionType }> = ({ type }) => {
  switch (type) {
    case 'Deposit':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 whitespace-nowrap">
          Deposit
        </span>
      );
    case 'Withdrawal':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 whitespace-nowrap">
          Withdrawal
        </span>
      );
    case 'Purchase':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/60 whitespace-nowrap">
          Purchase
        </span>
      );
    case 'Liquidity Transfer':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200/60 whitespace-nowrap">
          Liquidity Transfer
        </span>
      );
    default:
      return <span className="font-semibold text-gray-900 text-[11px] whitespace-nowrap">{type}</span>;
  }
};

// 4. Reusable availability badges with identical styling and optional hover tooltip
const AvailabilityBadge: React.FC<{
  label: string;
  tooltip?: string;
  ariaLabel?: string;
}> = ({ label, tooltip, ariaLabel }) => {
  return (
    <div className="relative group/cs inline-flex justify-start">
      <span
        aria-label={ariaLabel}
        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600 border border-gray-200 whitespace-nowrap select-none"
      >
        {label}
      </span>
      {tooltip && (
        <div className="absolute bottom-full left-0 mb-1.5 hidden group-hover/cs:flex flex-col items-start z-30 pointer-events-none">
          <div className="bg-gray-900 text-white text-[11px] rounded px-2.5 py-1 whitespace-nowrap shadow-lg font-normal normal-case">
            {tooltip}
          </div>
          <div className="w-1.5 h-1.5 -mt-1 rotate-45 bg-gray-900 ml-2" />
        </div>
      )}
    </div>
  );
};

const DESKTOP_TABLE_QUERY = '(min-width: 1280px)';

function useDesktopTransactionTable(): boolean {
  const [isDesktop, setIsDesktop] = React.useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia(DESKTOP_TABLE_QUERY).matches;
  });

  React.useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(DESKTOP_TABLE_QUERY);
    const onChange = () => setIsDesktop(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export const BusinessOwnerMobileMoneyTable: React.FC<BusinessOwnerMobileMoneyTableProps> = ({
  transactions,
  isLoading,
  sortField,
  sortDirection,
  onSort,
  onRowClick,
  onView,
  highlightedReference,
  containerRef,
}) => {
  const localRef = React.useRef<HTMLDivElement>(null);
  const activeRef = containerRef || localRef;
  const isDesktopTable = useDesktopTransactionTable();

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = activeRef.current;
    if (!el) return;
    const pageJump = el.clientHeight * 0.8;
    if (e.key === 'PageDown') {
      e.preventDefault();
      el.scrollBy({ top: pageJump, behavior: 'smooth' });
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      el.scrollBy({ top: -pageJump, behavior: 'smooth' });
    } else if (e.key === 'Home') {
      e.preventDefault();
      el.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (e.key === 'End') {
      e.preventDefault();
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  };

  const renderSortIcon = (field: MobileMoneySortField) => {
    if (sortField !== field) {
      return <ArrowUpDown size={11} className="text-gray-400 group-hover:text-gray-600 shrink-0" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp size={11} className="text-[#0D93AA] shrink-0" />
    ) : (
      <ArrowDown size={11} className="text-[#0D93AA] shrink-0" />
    );
  };

  if (isLoading) {
    return (
      <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center p-12 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-gray-200 border-t-[#0D93AA] mb-4" />
        <p className="text-xs sm:text-sm text-gray-600 font-medium">Loading transactions...</p>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center p-12 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto text-gray-400">
          <Store size={22} />
        </div>
        <h4 className="text-xs sm:text-sm font-bold text-gray-900">
          No Mobile Money Transactions found
        </h4>
        <p className="text-xs text-gray-500 max-w-md mx-auto">
          No transactions were found for your business with the selected criteria. Try adjusting the date filter or clearing active search terms.
        </p>
      </div>
    );
  }

  const handleView = (tx: MobileMoneyTransaction) => {
    if (onView) {
      onView(tx);
    } else {
      onRowClick(tx);
    }
  };

  if (!isDesktopTable) {
    return (
      <div
        ref={activeRef}
        tabIndex={0}
        role="region"
        aria-label="Mobile Money Transactions List"
        onKeyDown={handleKeyDown}
        className="w-full overflow-x-hidden focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0D93AA]"
      >
        <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
          <button
            type="button"
            id="btn-sort-ref-mobile"
            onClick={() => onSort('reference')}
            className="inline-flex items-center gap-1 min-h-[44px] px-3 text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-lg cursor-pointer"
          >
            <span>Ref/Date</span>
            {renderSortIcon('reference')}
          </button>
          <button
            type="button"
            id="btn-sort-amount-mobile"
            onClick={() => onSort('amount')}
            className="inline-flex items-center gap-1 min-h-[44px] px-3 text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-200 rounded-lg cursor-pointer"
          >
            <span>Amount (ZMW)</span>
            {renderSortIcon('amount')}
          </button>
        </div>
        <div className="p-3 space-y-3">
          {transactions.map((tx) => {
            const isHighlighted = highlightedReference === tx.reference;
            const isUnregistered = !tx.isRegisteredCustomer || !tx.customerId;
            const vendorName = getVendorDisplayName(tx.vendor);
            const customerName = isUnregistered ? 'Walk-In Customer' : tx.customerName;
            const customerIdLabel = isUnregistered ? 'No TB ID' : tx.customerId;

            return (
              <article
                key={tx.id}
                id={`bo-tx-card-${tx.reference}`}
                className={`w-full max-w-full overflow-hidden bg-white border rounded-xl p-3.5 shadow-2xs space-y-3 ${
                  isHighlighted
                    ? 'border-[#0D93AA] ring-1 ring-[#0D93AA]/40'
                    : 'border-gray-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-gray-900 break-all">
                      {tx.reference}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">{tx.formattedDate}</p>
                  </div>
                  <p className="font-mono text-sm font-bold text-gray-900 shrink-0">
                    {formatZmwListingAmount(tx.amount)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <ChannelBadge channel={tx.serviceChannel} />
                  <TransactionTypeBadge type={tx.transactionType} />
                </div>

                <dl className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 text-xs">
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Customer
                    </dt>
                    <dd className="font-semibold text-gray-900 break-words mt-0.5">
                      {customerName}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      TellerBud Customer ID
                    </dt>
                    <dd className="font-mono text-gray-700 break-all mt-0.5">
                      {customerIdLabel}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Customer #
                    </dt>
                    <dd className="font-mono text-gray-700 break-all mt-0.5">
                      {formatZambianPhone(tx.customerPhone)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      MNO or Bank
                    </dt>
                    <dd className="font-semibold text-gray-800 break-words mt-0.5">
                      {vendorName}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Commission
                    </dt>
                    <dd className="mt-0.5">
                      <AvailabilityBadge label="Soon" ariaLabel="Commission, Soon" />
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Balance (ZMW)
                    </dt>
                    <dd className="mt-0.5">
                      <AvailabilityBadge
                        label="Coming Soon"
                        tooltip="Balance information will be available in a future release."
                      />
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  id={`btn-view-card-${tx.reference.toLowerCase()}`}
                  onClick={() => handleView(tx)}
                  className="inline-flex w-full min-h-[44px] items-center justify-center gap-1.5 px-3 text-xs font-semibold text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA] hover:text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40 cursor-pointer"
                  aria-label={`View transaction ${tx.reference}`}
                >
                  <Eye size={14} className="shrink-0" />
                  <span>View</span>
                </button>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={activeRef}
      tabIndex={0}
      role="region"
      aria-label="Mobile Money Transactions List"
      onKeyDown={handleKeyDown}
      className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-auto transaction-table-scroll focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0D93AA]"
    >
      <table className="business-mobile-money-table w-full table-fixed text-left border-collapse min-w-[960px]">
        {/* Single shared column definition totaling 100% */}
        <colgroup><col style={{ width: '12%' }} /><col style={{ width: '7%' }} /><col style={{ width: '12.5%' }} /><col style={{ width: '8.5%' }} /><col style={{ width: '12.5%' }} /><col style={{ width: '9%' }} /><col style={{ width: '10%' }} /><col style={{ width: '11%' }} /><col style={{ width: '9.5%' }} /><col style={{ width: '8%' }} /></colgroup>

        {/* Table Header: Exactly 10 columns in strict order, 11px font size, sticky top-0 */}
        <thead className="sticky top-0 z-20 bg-[#F9FAFB] shadow-[0_1px_0_0_#E5E7EB]">
          <tr className="border-b border-gray-200 text-[11px] font-bold text-gray-700 uppercase tracking-normal select-none bg-[#F9FAFB] min-h-[42px]">
            {/* 1. Ref/Date (12%) */}
            <th
              scope="col"
              style={{ width: '12%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 whitespace-nowrap text-left align-middle"
            >
              <button
                type="button"
                id="btn-sort-ref"
                onClick={() => onSort('reference')}
                className="inline-flex items-center gap-1 font-bold text-gray-700 hover:text-gray-900 group cursor-pointer focus:outline-none"
              >
                <span>Ref/Date</span>
                {renderSortIcon('reference')}
              </button>
            </th>

            {/* 2. Service (7%) */}
            <th
              scope="col"
              style={{ width: '7%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 whitespace-nowrap text-left align-middle"
            >
              Service
            </th>

            {/* 3. Txn Type (12.5%) */}
            <th
              scope="col"
              style={{ width: '12.5%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 whitespace-nowrap text-left align-middle"
            >
              Txn Type
            </th>

            {/* 4. CUST/TB ID (8.5%) */}
            <th
              scope="col"
              style={{ width: '8.5%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 whitespace-nowrap text-left align-middle"
            >
              CUST/TB ID
            </th>

            {/* 5. Customer # (12.5%) */}
            <th
              scope="col"
              style={{ width: '12.5%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 whitespace-nowrap text-left align-middle"
            >
              Customer #
            </th>

            {/* 6. Vendor (9%) */}
            <th
              scope="col"
              style={{ width: '9%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 whitespace-nowrap text-left align-middle"
            >
              Vendor
            </th>

            {/* 7. Amount (ZMW) (10%) */}
            <th
              scope="col"
              style={{ width: '10%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 text-left align-middle amount-heading"
            >
              <button
                type="button"
                id="btn-sort-amount"
                onClick={() => onSort('amount')}
                className="inline-flex max-w-full flex-wrap items-center gap-1 font-bold text-gray-700 hover:text-gray-900 group cursor-pointer focus:outline-none"
              >
                <span className="leading-tight">Amount (ZMW)</span>
                {renderSortIcon('amount')}
              </button>
            </th>

            {/* 8. Commission (11%) */}
            <th
              scope="col"
              style={{ width: '11%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 text-left align-middle"
            >
              <div className="inline-flex max-w-full flex-wrap items-center gap-1 justify-start">
                <span>Commission</span>
                <div className="relative group/help inline-flex items-center shrink-0">
                  <HelpCircle size={11} className="text-gray-400 hover:text-gray-600 cursor-help" />
                  <div className="absolute bottom-full left-0 mb-1.5 hidden group-hover/help:flex flex-col items-start z-30 pointer-events-none">
                    <div className="bg-gray-900 text-white text-[11px] rounded px-2.5 py-1 whitespace-nowrap shadow-lg font-normal normal-case">
                      Commission, Soon
                    </div>
                    <div className="w-1.5 h-1.5 -mt-1 rotate-45 bg-gray-900 ml-1.5" />
                  </div>
                </div>
              </div>
            </th>

            {/* 9. Balance (ZMW) (9.5%) */}
            <th
              scope="col"
              style={{ width: '9.5%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 text-left align-middle"
            >
              <div className="inline-flex max-w-full flex-wrap items-center gap-1 justify-start">
                <span className="leading-tight">Balance (ZMW)</span>
                <div className="relative group/balance-help inline-flex items-center shrink-0">
                  <HelpCircle size={11} className="text-gray-400 hover:text-gray-600 cursor-help" />
                  <div className="absolute bottom-full left-0 mb-1.5 hidden group-hover/balance-help:flex flex-col items-start z-30 pointer-events-none">
                    <div className="bg-gray-900 text-white text-[11px] rounded px-2.5 py-1 whitespace-nowrap shadow-lg font-normal normal-case">
                      Balance information will be available in a future release.
                    </div>
                    <div className="w-1.5 h-1.5 -mt-1 rotate-45 bg-gray-900 ml-1.5" />
                  </div>
                </div>
              </div>
            </th>

            {/* 10. Action (8%) */}
            <th
              scope="col"
              style={{ width: '8%' }}
              className="sticky top-0 z-20 bg-[#F9FAFB] border-b border-gray-200 py-2 px-1.5 whitespace-nowrap text-left align-middle action-heading"
            >
              Action
            </th>
          </tr>
        </thead>

        {/* Table Body: 10 columns, left-aligned, uniform padding */}
        <tbody className="divide-y divide-gray-100">
          {transactions.map((tx) => {
            const isHighlighted = highlightedReference === tx.reference;
            const isUnregistered = !tx.isRegisteredCustomer || !tx.customerId;
            const vendorName = getVendorDisplayName(tx.vendor);

            return (
              <tr
                key={tx.id}
                id={`bo-tx-row-${tx.reference}`}
                tabIndex={0}
                role="button"
                aria-label={`View full details for transaction ${tx.reference}`}
                onClick={() => onRowClick(tx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onRowClick(tx);
                  }
                }}
                className={`group cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#0D93AA] ${
                  isHighlighted
                    ? 'bg-cyan-50/60 ring-1 ring-inset ring-[#0D93AA]/40'
                    : 'hover:bg-slate-50/90 focus:bg-slate-50'
                }`}
              >
                {/* 1. Ref/Date: Full reference without truncation, date & time underneath */}
                <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle">
                  <div className="font-mono text-[11.5px] font-bold text-gray-900 group-hover:text-[#0D93AA] transition-colors leading-tight whitespace-nowrap">
                    {tx.reference}
                  </div>
                  <div className="text-[10.5px] text-gray-500 mt-0.5 leading-tight whitespace-nowrap">
                    {tx.formattedDate}
                  </div>
                </td>

                {/* 2. Service */}
                <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle">
                  <ChannelBadge channel={tx.serviceChannel} />
                </td>

                {/* 3. Txn Type */}
                <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle">
                  <TransactionTypeBadge type={tx.transactionType} />
                </td>

                {/* 4. CUST/TB ID */}
                <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle">
                  {isUnregistered ? (
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-gray-900 leading-tight truncate" title="Walk-In Customer">Walk-In Customer</div>
                      <div className="text-[10.5px] text-gray-400 mt-0.5 leading-tight">No TB ID</div>
                    </div>
                  ) : (
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-gray-900 leading-tight truncate" title={tx.customerName}>{tx.customerName}</div>
                      <div className="font-mono text-[10.5px] text-gray-500 mt-0.5 leading-tight truncate" title={tx.customerId}>{tx.customerId}</div>
                    </div>
                  )}
                </td>

                {/* 5. Customer # */}
                <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle font-mono text-xs font-medium text-gray-700 leading-tight">
                  {formatZambianPhone(tx.customerPhone)}
                </td>

                {/* 6. Vendor: Text only, left-aligned, no logos */}
                <td className="py-2.5 px-1.5 text-left align-middle">
                  <span className="text-xs font-semibold text-gray-800 leading-tight">
                    {vendorName}
                  </span>
                </td>

                {/* 7. Amount (ZMW) */}
                <td className="py-2.5 px-1.5 whitespace-nowrap text-left font-mono text-xs font-bold text-gray-900 leading-tight align-middle amount-cell">
                  {formatZmwListingAmount(tx.amount)}
                </td>

                {/* 8. Commission */}
                <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle">
                  <AvailabilityBadge label="Soon" ariaLabel="Commission, Soon" />
                </td>

                {/* 9. Balance (ZMW) */}
                <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle">
                  <AvailabilityBadge
                    label="Coming Soon"
                    tooltip="Balance information will be available in a future release."
                  />
                </td>

                {/* 10. Action */}
                <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle action-cell">
                  <div className="flex items-center justify-start">
                    <button
                      type="button"
                      id={`btn-view-${tx.reference.toLowerCase()}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onView) {
                          onView(tx);
                        } else {
                          onRowClick(tx);
                        }
                      }}
                      className="inline-flex items-center justify-start gap-1 h-[30px] px-2 text-xs font-semibold text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA] hover:text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40 cursor-pointer shadow-2xs whitespace-nowrap"
                      aria-label={`View transaction ${tx.reference}`}
                    >
                      <Eye size={12} className="shrink-0" />
                      <span>View</span>
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
