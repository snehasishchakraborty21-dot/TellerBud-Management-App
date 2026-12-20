import { describe, expect, it } from 'vitest';
import {
  LIVE_ADMIN_ALL_TXN_BUSINESS_KPI_STATUS_CARDS_DISPLAYED,
  LIVE_ADMIN_ALL_TXN_BUSINESS_KPIS_DEPLOYED,
  areLiveAdminAllTransactionsBusinessKpiStatusCardsDisplayed,
  areLiveAdminAllTransactionsBusinessKpisEnabled,
} from './liveAdminAllTransactionsBusinessKpis';

describe('liveAdminAllTransactionsBusinessKpis', () => {
  it('enables only the all-Business KPI read', () => {
    expect(LIVE_ADMIN_ALL_TXN_BUSINESS_KPIS_DEPLOYED).toBe(true);
    expect(areLiveAdminAllTransactionsBusinessKpisEnabled()).toBe(true);
  });

  it('enables the all-Business status-card display gate', () => {
    expect(LIVE_ADMIN_ALL_TXN_BUSINESS_KPI_STATUS_CARDS_DISPLAYED).toBe(true);
    expect(areLiveAdminAllTransactionsBusinessKpiStatusCardsDisplayed()).toBe(
      true
    );
  });
});
