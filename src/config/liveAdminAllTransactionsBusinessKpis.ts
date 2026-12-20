/**
 * Super Admin all-Business All Transactions KPI reads.
 * getAdminAllTransactionsBusinessKpis is deployed on tellerbud-65534 /
 * us-central1. This gate can switch the new UI read off independently.
 * Do not reuse the old one-Business getAdminCompletedTransactionKpis gate.
 */
export const LIVE_ADMIN_ALL_TXN_BUSINESS_KPIS_DEPLOYED = true;

/**
 * Display Total, Pending or Processing, and Failed or Cancelled from the
 * all-Business getAdminAllTransactionsBusinessKpis response. This gate is
 * only for that callable and does not enable the old one-Business KPI read.
 */
export const LIVE_ADMIN_ALL_TXN_BUSINESS_KPI_STATUS_CARDS_DISPLAYED = true;

export function areLiveAdminAllTransactionsBusinessKpisEnabled(): boolean {
  return LIVE_ADMIN_ALL_TXN_BUSINESS_KPIS_DEPLOYED;
}

export function areLiveAdminAllTransactionsBusinessKpiStatusCardsDisplayed(): boolean {
  return LIVE_ADMIN_ALL_TXN_BUSINESS_KPI_STATUS_CARDS_DISPLAYED;
}
