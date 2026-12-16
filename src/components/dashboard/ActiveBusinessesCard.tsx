import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BusinessSummaryData {
  total: number;
  active: number;
  pending: number;
  suspended: number;
}

interface ActiveBusinessesCardProps {
  data?: BusinessSummaryData | null;
  /**
   * When true, show a navigation-only card with no counts
   * (used when live pagination cannot yet guarantee an accurate total).
   */
  navigationOnly?: boolean;
  /** Live load / error messaging; counts stay hidden while set. */
  statusMessage?: string | null;
  onSelectStatus?: (status: string) => void;
  onNavigateBusinesses?: () => void;
}

export const ActiveBusinessesCard: React.FC<ActiveBusinessesCardProps> = ({
  data,
  navigationOnly = false,
  statusMessage = null,
  onSelectStatus,
  onNavigateBusinesses,
}) => {
  const navigate = useNavigate();

  const goBusinesses = (status: string = 'ALL') => {
    if (onSelectStatus) {
      onSelectStatus(status);
      return;
    }
    if (onNavigateBusinesses) {
      onNavigateBusinesses();
      return;
    }
    if (status === 'ALL') {
      navigate('/super-admin/businesses');
    } else {
      navigate('/super-admin/businesses', {
        state: { filters: { status } },
      });
    }
  };

  if (navigationOnly || !data) {
    return (
      <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex flex-col justify-between h-full">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-bold text-base text-[#102025]">Businesses</h2>
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider bg-gray-50 px-2 py-0.5 rounded-md border border-gray-100">
            Directory
          </span>
        </div>
        <p className="text-xs text-gray-500 leading-relaxed mb-4">
          {statusMessage ||
            'Open the Businesses directory for the live Super Admin listing. Counts are not shown here without a complete authoritative result.'}
        </p>
        <button
          type="button"
          onClick={() => goBusinesses('ALL')}
          className="inline-flex items-center justify-center gap-1.5 self-start px-3 py-2 text-xs font-semibold rounded-lg border border-gray-200 text-[#0D93AA] hover:bg-cyan-50 cursor-pointer"
        >
          <span>Open Businesses</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const stats = [
    {
      label: 'Total Businesses',
      value: data.total,
      color: 'text-[#102025]',
      status: 'ALL',
    },
    {
      label: 'Active Businesses',
      value: data.active,
      color: 'text-[#0D93AA]',
      status: 'Active',
    },
    {
      label: 'Pending Approval',
      value: data.pending,
      color: 'text-amber-600',
      status: 'Pending',
    },
    {
      label: 'Suspended Businesses',
      value: data.suspended,
      color: 'text-red-600',
      status: 'Suspended',
    },
  ];

  return (
    <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex flex-col justify-between h-full">
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-bold text-base text-[#102025]">
          Active Businesses
        </h2>
        <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider bg-gray-50 px-2 py-0.5 rounded-md border border-gray-100">
          {data.total} Total Businesses
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            onClick={() => goBusinesses(stat.status)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                goBusinesses(stat.status);
              }
            }}
            className="p-3 bg-gray-50/70 border border-gray-100 rounded-lg hover:bg-white hover:border-[#0D93AA]/30 hover:shadow-xs transition-all cursor-pointer group flex flex-col justify-between min-h-[64px]"
          >
            <div className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1 group-hover:text-[#0D93AA] transition-colors truncate">
              {stat.label}
            </div>
            <div
              className={`text-xl font-bold font-mono ${stat.color} tracking-tight leading-none`}
            >
              {stat.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
