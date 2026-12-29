/**
 * Operational timestamps for Cash Pickup configuration and receiving numbers.
 * Display uses Africa/Lusaka (CAT). Original backend ISO values are preserved by callers.
 */

export function formatZambiaOperationalTime(
  value: string | null | undefined
): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lusaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${read('day')} ${read('month')} ${read('year')}, ${read('hour')}:${read('minute')} CAT`;
}
