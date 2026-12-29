/**
 * Development-only review bridge for isolated screenshot fixtures.
 * Production builds drop this path through Vite DCE.
 */

export interface CashPickupReviewBridge {
  call: (name: string, payload: unknown) => Promise<unknown>;
}

export function getCashPickupReviewBridge(): CashPickupReviewBridge | null {
  if (!import.meta.env.DEV) return null;
  if (typeof window === 'undefined') return null;
  const bridge = (
    window as Window & { __TB_CASH_PICKUP_REVIEW__?: CashPickupReviewBridge }
  ).__TB_CASH_PICKUP_REVIEW__;
  if (!bridge || typeof bridge.call !== 'function') return null;
  return bridge;
}
