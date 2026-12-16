import React from 'react';
import {
  LIVE_OWNER_WALK_IN_SCOPE_LABEL,
} from '../../auth/businessOwnerWalkIn';
import type { BusinessOwnerWalkInRecordView } from '../../types/businessOwnerWalkIn';
import { WalkInActivityDetailPanel } from './WalkInActivityDetailPanel';

interface OwnerWalkInDetailPanelProps {
  record: BusinessOwnerWalkInRecordView | null;
  loading?: boolean;
  error?: string | null;
  onBack: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

/** Owner-scoped wrapper around shared Walk-In detail presentation. */
export const OwnerWalkInDetailPanel: React.FC<OwnerWalkInDetailPanelProps> = (
  props
) => (
  <WalkInActivityDetailPanel
    {...props}
    scopeLabel={LIVE_OWNER_WALK_IN_SCOPE_LABEL}
    unavailableFallback="This Walk-In record was not found for your Business, is outside your roster scope, or cannot be shown from the allowlisted Owner read."
  />
);
