import { httpsCallable } from 'firebase/functions';
import {
  canonicalOperatingProvince,
  isValidOperatingCityId,
  mapOperatingCitiesError,
  normalizeOperatingCityId,
  parseListOperatingCitiesResponse,
  parseMutateOperatingCityResponse,
} from '../auth/operatingCities';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminOperatingCity,
  CreateOperatingCityInput,
  ListOperatingCitiesResponse,
  MutateOperatingCityResponse,
  OperatingCitiesError,
  OperatingCityMutationOutcome,
  UpdateOperatingCityInput,
} from '../types/operatingCities';

const inFlightMutations = new Set<string>();

/** Test helper: clears in-flight mutation guards. */
export function resetOperatingCityClientState(): void {
  inFlightMutations.clear();
}

async function assertSignedInSuperAdminSession(): Promise<string> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Operating cities require a live Super Admin session.',
    } satisfies OperatingCitiesError;
  }
  const current = getFirebaseAuth().currentUser;
  if (!current) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to manage operating cities.',
      code: 'unauthenticated',
    } satisfies OperatingCitiesError;
  }
  return current.uid;
}

function assertSameOperatingCitySession(uid: string): void {
  const current = getFirebaseAuth().currentUser;
  if (!current || current.uid !== uid) {
    throw {
      kind: 'unauthenticated',
      code: 'session-changed',
      message:
        'The Super Admin session changed before this operating city result could be used.',
    } satisfies OperatingCitiesError;
  }
}

function isSessionChangedError(error: OperatingCitiesError): boolean {
  return error.code === 'session-changed';
}

function requireCanonicalProvince(province: string): string {
  const canonical = canonicalOperatingProvince(province);
  if (!canonical) {
    throw {
      kind: 'invalid_argument',
      message:
        'Province must be a canonical Zambia province name.',
    } satisfies OperatingCitiesError;
  }
  return canonical;
}

function requireCityId(cityId: string): string {
  const normalized = normalizeOperatingCityId(cityId);
  if (!isValidOperatingCityId(normalized)) {
    throw {
      kind: 'invalid_argument',
      message: 'City ID must match CITY-XXXX (2–12 uppercase letters or digits).',
    } satisfies OperatingCitiesError;
  }
  return normalized;
}

async function invokeCityCallable(
  name: string,
  payload: Record<string, unknown>
): Promise<unknown> {
  const callable = httpsCallable(getFirebaseFunctions(), name);
  const result = await callable(payload);
  return result.data;
}

async function listOperatingCitiesPage(
  input: { pageSize?: number; pageToken?: string | null } | undefined,
  sessionUid: string
): Promise<ListOperatingCitiesResponse> {
  const payload: Record<string, unknown> = {};
  if (input?.pageSize !== undefined) payload.pageSize = input.pageSize;
  if (input?.pageToken) payload.pageToken = input.pageToken;
  const data = await invokeCityCallable('listOperatingCities', payload);
  assertSameOperatingCitySession(sessionUid);
  return parseListOperatingCitiesResponse(data);
}

/**
 * Super Admin: `listOperatingCities`.
 * The configuration page requests the full list with `{}`.
 * If a page token is returned, later pages are read so filters stay scoped
 * to the loaded city set rather than a partial page.
 */
export async function listOperatingCities(): Promise<ListOperatingCitiesResponse> {
  try {
    const sessionUid = await assertSignedInSuperAdminSession();
    const first = await listOperatingCitiesPage(undefined, sessionUid);
    const cities = [...first.cities];
    let nextPageToken = first.nextPageToken;
    let pages = 0;
    while (nextPageToken && pages < 40) {
      const page = await listOperatingCitiesPage(
        {
          pageSize: 50,
          pageToken: nextPageToken,
        },
        sessionUid
      );
      cities.push(...page.cities);
      nextPageToken = page.nextPageToken;
      pages += 1;
    }
    if (nextPageToken) {
      throw {
        kind: 'service_unavailable',
        message:
          'Operating cities list was incomplete. Refresh before using a partial city set.',
      } satisfies OperatingCitiesError;
    }
    assertSameOperatingCitySession(sessionUid);
    return { cities, nextPageToken: null };
  } catch (err) {
    throw mapOperatingCitiesError(err);
  }
}

function beginMutation(key: string): void {
  if (inFlightMutations.has(key)) {
    throw {
      kind: 'failed_precondition',
      message: 'A change for this operating city is already in progress.',
    } satisfies OperatingCitiesError;
  }
  inFlightMutations.add(key);
}

function endMutation(key: string): void {
  inFlightMutations.delete(key);
}

/** Super Admin: `createOperatingCity`. cityId is fixed after creation. */
export async function createOperatingCity(
  input: CreateOperatingCityInput
): Promise<MutateOperatingCityResponse> {
  try {
    const sessionUid = await assertSignedInSuperAdminSession();
    const payload: Record<string, unknown> = {
      cityId: requireCityId(input.cityId),
      cityName: input.cityName.trim(),
      province: requireCanonicalProvince(input.province),
    };
    if (typeof input.isActive === 'boolean') {
      payload.isActive = input.isActive;
    }
    if (input.displayOrder !== undefined) {
      payload.displayOrder = input.displayOrder;
    }
    const data = await invokeCityCallable('createOperatingCity', payload);
    assertSameOperatingCitySession(sessionUid);
    return parseMutateOperatingCityResponse(data);
  } catch (err) {
    throw mapOperatingCitiesError(err, { mutation: true });
  }
}

/**
 * Super Admin: `updateOperatingCity`.
 * cityId and status are not sent. displayOrder is omitted unless supplied,
 * which keeps the current order.
 */
export async function updateOperatingCity(
  input: UpdateOperatingCityInput
): Promise<MutateOperatingCityResponse> {
  try {
    const sessionUid = await assertSignedInSuperAdminSession();
    const payload: Record<string, unknown> = {
      cityId: requireCityId(input.cityId),
      cityName: input.cityName.trim(),
      province: requireCanonicalProvince(input.province),
    };
    if (input.displayOrder !== undefined) {
      payload.displayOrder = input.displayOrder;
    }
    const data = await invokeCityCallable('updateOperatingCity', payload);
    assertSameOperatingCitySession(sessionUid);
    return parseMutateOperatingCityResponse(data);
  } catch (err) {
    throw mapOperatingCitiesError(err, { mutation: true });
  }
}

/** Super Admin: `activateOperatingCity` — { cityId }. */
export async function activateOperatingCity(
  cityId: string
): Promise<MutateOperatingCityResponse> {
  try {
    const sessionUid = await assertSignedInSuperAdminSession();
    const data = await invokeCityCallable('activateOperatingCity', {
      cityId: requireCityId(cityId),
    });
    assertSameOperatingCitySession(sessionUid);
    return parseMutateOperatingCityResponse(data);
  } catch (err) {
    throw mapOperatingCitiesError(err, { mutation: true });
  }
}

/** Super Admin: `deactivateOperatingCity` — { cityId }. */
export async function deactivateOperatingCity(
  cityId: string
): Promise<MutateOperatingCityResponse> {
  try {
    const sessionUid = await assertSignedInSuperAdminSession();
    const data = await invokeCityCallable('deactivateOperatingCity', {
      cityId: requireCityId(cityId),
    });
    assertSameOperatingCitySession(sessionUid);
    return parseMutateOperatingCityResponse(data);
  } catch (err) {
    throw mapOperatingCitiesError(err, { mutation: true });
  }
}

async function rereadCities(sessionUid: string): Promise<AdminOperatingCity[]> {
  assertSameOperatingCitySession(sessionUid);
  const listed = await listOperatingCities();
  assertSameOperatingCitySession(sessionUid);
  return listed.cities;
}

function reconcileFailure(
  err: unknown,
  mapped: OperatingCitiesError
): OperatingCityMutationOutcome {
  const rereadError = mapOperatingCitiesError(err);
  if (isSessionChangedError(rereadError) || isSessionChangedError(mapped)) {
    return { ok: false, error: rereadError.code === 'session-changed' ? rereadError : mapped };
  }
  return {
    ok: false,
    needsRefresh: true,
    error: { ...mapped, needsRefresh: true },
  };
}

function sameCityFields(
  city: AdminOperatingCity,
  expected: {
    cityName: string;
    province: string;
    isActive?: boolean;
  }
): boolean {
  if (city.cityName !== expected.cityName.trim()) return false;
  if ((city.province || '') !== expected.province) return false;
  if (
    expected.isActive !== undefined &&
    city.isActive !== expected.isActive
  ) {
    return false;
  }
  return true;
}

async function reconcileCreate(
  input: CreateOperatingCityInput,
  mapped: OperatingCitiesError,
  sessionUid: string
): Promise<OperatingCityMutationOutcome> {
  try {
    const cities = await rereadCities(sessionUid);
    const cityId = normalizeOperatingCityId(input.cityId);
    const match = cities.find((city) => city.cityId === cityId);
    const province = canonicalOperatingProvince(input.province) || input.province;
    const expectedActive = input.isActive !== false;
    if (
      match &&
      sameCityFields(match, {
        cityName: input.cityName,
        province,
        isActive: expectedActive,
      })
    ) {
      return { ok: true, city: match, reconciled: true, idempotent: true };
    }
    return {
      ok: false,
      needsRefresh: true,
      error: { ...mapped, needsRefresh: true },
    };
  } catch (err) {
    return reconcileFailure(err, mapped);
  }
}

/**
 * Create with a read-only list reread after an ambiguous outcome.
 * Does not issue a second create.
 */
export async function createOperatingCityWithReconcile(
  input: CreateOperatingCityInput,
  loadedBefore: AdminOperatingCity[] = []
): Promise<OperatingCityMutationOutcome> {
  const key = `create:${normalizeOperatingCityId(input.cityId)}`;
  let sessionUid = '';
  try {
    sessionUid = await assertSignedInSuperAdminSession();
    beginMutation(key);
    try {
      const result = await createOperatingCity(input);
      const previous = loadedBefore.find(
        (city) => city.cityId === result.city.cityId
      );
      const idempotent = Boolean(
        previous &&
          previous.cityName === result.city.cityName &&
          previous.province === result.city.province &&
          previous.isActive === result.city.isActive
      );
      return { ok: true, city: result.city, idempotent };
    } finally {
      endMutation(key);
    }
  } catch (err) {
    const mapped = mapOperatingCitiesError(err, { mutation: true });
    if (mapped.kind !== 'ambiguous') {
      return { ok: false, error: mapped };
    }
    if (isSessionChangedError(mapped)) {
      return { ok: false, error: mapped };
    }
    return reconcileCreate(input, mapped, sessionUid);
  }
}

async function reconcileUpdate(
  input: UpdateOperatingCityInput,
  previous: AdminOperatingCity | null,
  mapped: OperatingCitiesError,
  sessionUid: string
): Promise<OperatingCityMutationOutcome> {
  try {
    const cities = await rereadCities(sessionUid);
    const match = cities.find(
      (city) => city.cityId === normalizeOperatingCityId(input.cityId)
    );
    const province = canonicalOperatingProvince(input.province) || input.province;
    if (
      match &&
      sameCityFields(match, {
        cityName: input.cityName,
        province,
      }) &&
      (!previous || match.displayOrder === previous.displayOrder) &&
      (!previous || match.isActive === previous.isActive) &&
      match.cityId === normalizeOperatingCityId(input.cityId)
    ) {
      return { ok: true, city: match, reconciled: true };
    }
    return {
      ok: false,
      needsRefresh: true,
      error: { ...mapped, needsRefresh: true },
    };
  } catch (err) {
    return reconcileFailure(err, mapped);
  }
}

/**
 * Update with a read-only list reread after an ambiguous outcome.
 * Does not issue a second update.
 */
export async function updateOperatingCityWithReconcile(
  input: UpdateOperatingCityInput,
  previous: AdminOperatingCity | null = null
): Promise<OperatingCityMutationOutcome> {
  const key = `update:${normalizeOperatingCityId(input.cityId)}`;
  let sessionUid = '';
  try {
    sessionUid = await assertSignedInSuperAdminSession();
    beginMutation(key);
    try {
      const unchanged =
        previous &&
        previous.cityName === input.cityName.trim() &&
        previous.province ===
          (canonicalOperatingProvince(input.province) || input.province);
      const result = await updateOperatingCity(input);
      return {
        ok: true,
        city: result.city,
        idempotent: Boolean(unchanged),
      };
    } finally {
      endMutation(key);
    }
  } catch (err) {
    const mapped = mapOperatingCitiesError(err, { mutation: true });
    if (mapped.kind !== 'ambiguous') {
      return { ok: false, error: mapped };
    }
    if (isSessionChangedError(mapped)) {
      return { ok: false, error: mapped };
    }
    return reconcileUpdate(input, previous, mapped, sessionUid);
  }
}

async function reconcileStatus(
  cityId: string,
  isActive: boolean,
  mapped: OperatingCitiesError,
  sessionUid: string
): Promise<OperatingCityMutationOutcome> {
  try {
    const cities = await rereadCities(sessionUid);
    const match = cities.find(
      (city) => city.cityId === normalizeOperatingCityId(cityId)
    );
    if (match && match.isActive === isActive) {
      return { ok: true, city: match, reconciled: true };
    }
    return {
      ok: false,
      needsRefresh: true,
      error: { ...mapped, needsRefresh: true },
    };
  } catch (err) {
    return reconcileFailure(err, mapped);
  }
}

async function mutateStatusWithReconcile(
  cityId: string,
  targetActive: boolean,
  previous: AdminOperatingCity | null,
  mutate: (id: string) => Promise<MutateOperatingCityResponse>
): Promise<OperatingCityMutationOutcome> {
  const key = `${targetActive ? 'activate' : 'deactivate'}:${normalizeOperatingCityId(cityId)}`;
  let sessionUid = '';
  try {
    sessionUid = await assertSignedInSuperAdminSession();
    beginMutation(key);
    try {
      const result = await mutate(cityId);
      return {
        ok: true,
        city: result.city,
        idempotent: Boolean(previous && previous.isActive === targetActive),
      };
    } finally {
      endMutation(key);
    }
  } catch (err) {
    const mapped = mapOperatingCitiesError(err, { mutation: true });
    if (mapped.kind !== 'ambiguous') {
      return { ok: false, error: mapped };
    }
    if (isSessionChangedError(mapped)) {
      return { ok: false, error: mapped };
    }
    return reconcileStatus(cityId, targetActive, mapped, sessionUid);
  }
}

/** Activate with read-only reconciliation. Does not resubmit. */
export async function activateOperatingCityWithReconcile(
  cityId: string,
  previous: AdminOperatingCity | null = null
): Promise<OperatingCityMutationOutcome> {
  return mutateStatusWithReconcile(
    cityId,
    true,
    previous,
    activateOperatingCity
  );
}

/** Deactivate with read-only reconciliation. Does not resubmit. */
export async function deactivateOperatingCityWithReconcile(
  cityId: string,
  previous: AdminOperatingCity | null = null
): Promise<OperatingCityMutationOutcome> {
  return mutateStatusWithReconcile(
    cityId,
    false,
    previous,
    deactivateOperatingCity
  );
}
