import React from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

interface BusinessPaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  /** More server pages available (live nextPageToken). */
  hasMoreServerPages?: boolean;
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  /** Clarify that totalItems is loaded rows only. */
  loadedScopeSuffix?: string | null;
}

export const BusinessPagination: React.FC<BusinessPaginationProps> = ({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  hasMoreServerPages = false,
  onLoadMore,
  isLoadingMore = false,
  loadedScopeSuffix = null,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  if (totalItems === 0 && !hasMoreServerPages) return null;

  return (
    <div className="bg-white border border-gray-200/80 rounded-xl p-3 sm:px-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-600">
      {/* Showing X to Y of Z */}
      <div className="flex items-center gap-3 flex-wrap">
        <span>
          Showing <span className="font-semibold text-gray-900">{startItem}</span> to{' '}
          <span className="font-semibold text-gray-900">{endItem}</span> of{' '}
          <span className="font-semibold text-gray-900">{totalItems}</span>
          {hasMoreServerPages ? '+' : ''} businesses
          {loadedScopeSuffix ? (
            <span className="text-gray-500"> {loadedScopeSuffix}</span>
          ) : null}
        </span>

        {/* Page size selector */}
        <div className="flex items-center gap-1.5 ml-2 border-l border-gray-200 pl-3">
          <span className="text-gray-400">Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            className="h-7 px-2 text-xs font-semibold bg-gray-50 border border-gray-200 rounded text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] cursor-pointer"
            aria-label="Rows per page"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
          </select>
        </div>
      </div>

      {/* Pagination controls */}
      <div className="flex items-center gap-2 flex-wrap justify-end">
        {hasMoreServerPages && onLoadMore ? (
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="h-7 px-2.5 rounded-lg border border-[#0D93AA]/30 bg-white text-[#0D93AA] text-xs font-semibold hover:bg-[#0D93AA]/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            {isLoadingMore ? (
              <>
                <Loader2 size={12} className="animate-spin" />
                Loading…
              </>
            ) : (
              'Load more'
            )}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1 || totalItems === 0}
          className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed text-gray-600 cursor-pointer"
          aria-label="Previous page"
        >
          <ChevronLeft size={14} />
        </button>

        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
          const isCurrent = p === currentPage;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`w-7 h-7 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-[#0D93AA] text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
              aria-current={isCurrent ? 'page' : undefined}
            >
              {p}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed text-gray-600 cursor-pointer"
          aria-label="Next page"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};
