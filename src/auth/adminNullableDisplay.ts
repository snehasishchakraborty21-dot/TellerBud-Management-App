/**
 * Super Admin list/detail display for nullable contract fields.
 * Missing values stay visibly unavailable — never substituted with IDs,
 * zeros, or invented names.
 */

export const ADMIN_UNAVAILABLE_LABEL = 'Unavailable';

export function formatAdminNullableText(
  value: string | null | undefined
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed || ADMIN_UNAVAILABLE_LABEL;
}

/** Saved fee/share amount, or Unavailable when the saved value is absent. */
export function formatAdminSavedMoney(
  value: string | null | undefined
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed ? `ZMW ${trimmed}` : ADMIN_UNAVAILABLE_LABEL;
}

export function formatAdminWalkInAgentName(record: {
  agentDisplayName: string | null;
}): string {
  return formatAdminNullableText(record.agentDisplayName);
}

export function formatAdminWalkInPlacementUnavailable(record: {
  storeName: string | null;
  storeId: string;
  boothName: string | null;
  boothId: string;
  servicePointName: string | null;
}): string {
  const store = `${formatAdminNullableText(record.storeName)} (${record.storeId})`;
  const booth = `${formatAdminNullableText(record.boothName)} (${record.boothId})`;
  const point = formatAdminNullableText(record.servicePointName);
  return `${store} · ${booth} · ${point}`;
}

export function formatAdminCashPickupAgentName(assigned: {
  agentDisplayName: string | null;
}): string {
  return formatAdminNullableText(assigned.agentDisplayName);
}

export function formatAdminCashPickupAssignmentUnavailable(assigned: {
  businessName: string | null;
  businessId: string;
  storeName: string | null;
  storeId: string;
  boothName: string | null;
  boothId: string;
  servicePointLabel: string | null;
}): string {
  const business = `${formatAdminNullableText(assigned.businessName)} (${assigned.businessId})`;
  const store = `${formatAdminNullableText(assigned.storeName)} (${assigned.storeId})`;
  const booth = `${formatAdminNullableText(assigned.boothName)} (${assigned.boothId})`;
  const point = formatAdminNullableText(assigned.servicePointLabel);
  return `${business} · ${store} · ${booth} · ${point}`;
}

export function formatAdminNamedAgent(participant: {
  displayName?: string | null;
  publicAgentId: string;
}): string {
  return formatAdminNullableText(participant.displayName);
}

export function formatAdminPlacementNames(participant: {
  storeName?: string | null;
  storeId?: string | null;
  boothName?: string | null;
  boothId?: string | null;
  servicePointName?: string | null;
}): string {
  const store = participant.storeId?.trim()
    ? `${formatAdminNullableText(participant.storeName)} (${participant.storeId.trim()})`
    : formatAdminNullableText(participant.storeName);
  const booth = participant.boothId?.trim()
    ? `${formatAdminNullableText(participant.boothName)} (${participant.boothId.trim()})`
    : formatAdminNullableText(participant.boothName);
  const point =
    participant.servicePointName === undefined
      ? null
      : formatAdminNullableText(participant.servicePointName);
  return point ? `${store} · ${booth} · ${point}` : `${store} · ${booth}`;
}
