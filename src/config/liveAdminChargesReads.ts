/**
 * Super Admin Reservation Charge reads. sa_reads:listAdminCharges and
 * sa_reads:getAdminCharge are deployed on tellerbud-65534 / us-central1.
 */
export const LIVE_ADMIN_CHARGES_READS_DEPLOYED = true;

export function areLiveAdminChargesReadsEnabled(): boolean {
  return LIVE_ADMIN_CHARGES_READS_DEPLOYED;
}
