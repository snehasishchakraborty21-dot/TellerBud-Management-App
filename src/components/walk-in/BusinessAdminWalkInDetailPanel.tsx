import React from 'react';
import { LIVE_BA_WALK_IN_SCOPE_LABEL } from '../../auth/businessAdminWalkIn';
import type { BusinessAdminWalkInRecordView } from '../../types/businessAdminWalkIn';
import { WalkInActivityDetailPanel } from './WalkInActivityDetailPanel';

interface BusinessAdminWalkInDetailPanelProps {
  record: BusinessAdminWalkInRecordView | null;
  loading?: boolean;
  error?: string | null;
  onBack: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

/** BA-scoped wrapper around shared Walk-In detail presentation. */
export const BusinessAdminWalkInDetailPanel: React.FC<
  BusinessAdminWalkInDetailPanelProps
> = (props) => (
  <WalkInActivityDetailPanel
    {...props}
    scopeLabel={LIVE_BA_WALK_IN_SCOPE_LABEL}
    unavailableFallback="This Walk-In record was not found for your Business, is outside your Business Admin scope, or cannot be shown from the allowlisted Business Admin read."
  />
);
