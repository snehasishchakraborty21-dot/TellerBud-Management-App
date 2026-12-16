/** Admin Operating City from us-central1 list/mutate callables. */
export interface AdminOperatingCity {
  cityId: string;
  cityName: string;
  province: string | null;
  isActive: boolean;
  displayOrder: number | null;
}

export interface ListOperatingCitiesResponse {
  cities: AdminOperatingCity[];
  nextPageToken: string | null;
}

/** Canonical Zambia province names accepted by create/update. */
export const CANONICAL_OPERATING_PROVINCES = [
  'Central',
  'Copperbelt',
  'Eastern',
  'Luapula',
  'Lusaka',
  'Muchinga',
  'Northern',
  'North-Western',
  'Southern',
  'Western',
] as const;

export type CanonicalOperatingProvince =
  (typeof CANONICAL_OPERATING_PROVINCES)[number];

export interface MutateOperatingCityResponse {
  city: AdminOperatingCity;
}

export interface CreateOperatingCityInput {
  cityId: string;
  cityName: string;
  province: string;
  isActive?: boolean;
  displayOrder?: number | null;
}

export interface UpdateOperatingCityInput {
  cityId: string;
  cityName: string;
  province: string;
  /**
   * Omit to keep the current order. The edit form does not expose this field,
   * so updates leave displayOrder out of the payload.
   */
  displayOrder?: number | null;
}

/** Canonical cityId: CITY- then 2–12 uppercase letters or digits. */
export const OPERATING_CITY_ID_PATTERN = /^CITY-[A-Z0-9]{2,12}$/;

export type OperatingCityStatusFilter = 'all' | 'active' | 'inactive';

export interface OperatingCityFilters {
  search: string;
  status: OperatingCityStatusFilter;
  province: string;
}

export type OperatingCitiesErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'already_exists'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'ambiguous'
  | 'service_unavailable'
  | 'unknown';

export interface OperatingCitiesError {
  kind: OperatingCitiesErrorKind;
  message: string;
  code?: string;
  needsRefresh?: boolean;
}

export type OperatingCityMutationOutcome =
  | {
      ok: true;
      city: AdminOperatingCity;
      reconciled?: boolean;
      idempotent?: boolean;
    }
  | {
      ok: false;
      error: OperatingCitiesError;
      needsRefresh?: boolean;
    };
