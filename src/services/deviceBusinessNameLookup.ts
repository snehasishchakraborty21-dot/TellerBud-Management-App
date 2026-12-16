import {
  getAdminBusiness,
  listAdminBusinessesPage,
} from './adminBusinessesService';
import {
  ADMIN_BUSINESS_ID_PATTERN,
  MAX_ADMIN_BUSINESSES_PAGE_SIZE,
} from '../types/adminBusinesses';

/** Bound on concurrent getAdminBusiness calls for allocated device names. */
export const DEVICE_BUSINESS_NAME_LOOKUP_CONCURRENCY = 3;

export type AllocatedBusinessNameMap = Record<string, string | null>;

function confirmedName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

async function mapWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let next = 0;
  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const index = next;
        next += 1;
        await worker(items[index]);
      }
    }
  );
  await Promise.all(runners);
}

/**
 * Resolve saved business names for distinct allocatedBusinessId values.
 * Directory pages include Active and Suspended businesses. IDs absent from
 * those pages are read with getAdminBusiness. A missing or failed lookup
 * stores null so the caller can show the business ID.
 */
export async function resolveAllocatedBusinessNames(
  businessIds: Array<string | null | undefined>,
  isCurrent: () => boolean = () => true
): Promise<AllocatedBusinessNameMap> {
  const distinct = [
    ...new Set(
      businessIds
        .map((id) => (id || '').trim())
        .filter((id) => id !== '' && id !== 'UNALLOCATED')
    ),
  ];
  const names: AllocatedBusinessNameMap = {};
  for (const id of distinct) names[id] = null;
  if (distinct.length === 0) return names;

  const needed = new Set(distinct);
  let pageToken: string | null = null;
  try {
    do {
      if (!isCurrent()) return names;
      const page = await listAdminBusinessesPage({
        pageSize: MAX_ADMIN_BUSINESSES_PAGE_SIZE,
        pageToken,
      });
      if (!isCurrent()) return names;
      for (const business of page.businesses) {
        if (!needed.has(business.businessId)) continue;
        names[business.businessId] = confirmedName(business.name);
        needed.delete(business.businessId);
      }
      pageToken = page.nextPageToken;
    } while (pageToken && needed.size > 0);
  } catch {
    // Directory failure must not block device display. Missing IDs fall through.
  }

  const missing = distinct.filter(
    (id) => needed.has(id) && ADMIN_BUSINESS_ID_PATTERN.test(id)
  );
  await mapWithConcurrency(
    missing,
    DEVICE_BUSINESS_NAME_LOOKUP_CONCURRENCY,
    async (businessId) => {
      if (!isCurrent()) return;
      try {
        const result = await getAdminBusiness(businessId);
        if (!isCurrent()) return;
        if (result.business.businessId !== businessId) {
          names[businessId] = null;
          return;
        }
        names[businessId] = confirmedName(result.business.name);
      } catch {
        names[businessId] = null;
      }
    }
  );

  return names;
}
