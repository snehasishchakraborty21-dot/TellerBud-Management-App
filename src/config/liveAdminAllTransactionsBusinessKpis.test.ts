import { describe, expect, it } from 'vitest';
import {
  LIVE_ADMIN_ALL_TXN_BUSINESS_KPIS_DEPLOYED,
  areLiveAdminAllTransactionsBusinessKpisEnabled,
} from './liveAdminAllTransactionsBusinessKpis';

describe('liveAdminAllTransactionsBusinessKpis', () => {
  it('enables only the all-Business KPI read', () => {
    expect(LIVE_ADMIN_ALL_TXN_BUSINESS_KPIS_DEPLOYED).toBe(true);
    expect(areLiveAdminAllTransactionsBusinessKpisEnabled()).toBe(true);
  });
});
