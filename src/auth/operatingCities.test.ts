import { describe, expect, it } from 'vitest';
import {
  canonicalOperatingProvince,
  filterOperatingCities,
  mapOperatingCitiesError,
  parseListOperatingCitiesResponse,
} from './operatingCities';
import { CANONICAL_OPERATING_PROVINCES } from '../types/operatingCities';

describe('operatingCities client contract', () => {
  it('maps case-insensitive and spaced province names to canonical values', () => {
    expect(canonicalOperatingProvince('lusaka')).toBe('Lusaka');
    expect(canonicalOperatingProvince('North Western')).toBe('North-Western');
    expect(canonicalOperatingProvince('North-Western')).toBe('North-Western');
    expect(canonicalOperatingProvince('Atlantis')).toBeNull();
    expect(CANONICAL_OPERATING_PROVINCES).toHaveLength(10);
  });

  it('parses list responses and keeps nextPageToken', () => {
    const parsed = parseListOperatingCitiesResponse({
      cities: [
        {
          cityId: 'CITY-LSK',
          cityName: 'Lusaka',
          province: 'Lusaka',
          isActive: true,
          displayOrder: 1,
        },
      ],
      nextPageToken: null,
    });
    expect(parsed.cities[0].cityId).toBe('CITY-LSK');
    expect(parsed.nextPageToken).toBeNull();
  });

  it('rejects a malformed displayOrder instead of clearing it', () => {
    expect(() =>
      parseListOperatingCitiesResponse({
        cities: [
          {
            cityId: 'CITY-LSK',
            cityName: 'Lusaka',
            province: 'Lusaka',
            isActive: true,
            displayOrder: '1',
          },
        ],
        nextPageToken: null,
      })
    ).toThrow();
  });

  it('accepts an empty master collection and a missing page token', () => {
    const parsed = parseListOperatingCitiesResponse({ cities: [] });
    expect(parsed.cities).toEqual([]);
    expect(parsed.nextPageToken).toBeNull();
  });

  it('rejects malformed city status instead of coercing it', () => {
    expect(() =>
      parseListOperatingCitiesResponse({
        cities: [
          {
            cityId: 'CITY-LSK',
            cityName: 'Lusaka',
            province: 'Lusaka',
            isActive: 'true',
            displayOrder: 1,
          },
        ],
        nextPageToken: null,
      })
    ).toThrow();
  });

  it('classifies ambiguous mutation failures separately from conflicts', () => {
    const ambiguous = mapOperatingCitiesError(
      { code: 'functions/unavailable', message: 'network' },
      { mutation: true }
    );
    expect(ambiguous.kind).toBe('ambiguous');
    expect(ambiguous.needsRefresh).toBe(true);

    const conflict = mapOperatingCitiesError({
      code: 'functions/already-exists',
      message: 'An active operating city already uses this name.',
    });
    expect(conflict.kind).toBe('already_exists');
    expect(conflict.message).toContain('already uses this name');
  });

  it('filters only the supplied loaded city set', () => {
    const cities = [
      {
        cityId: 'CITY-LSK',
        cityName: 'Lusaka',
        province: 'Lusaka',
        isActive: true,
        displayOrder: 1,
      },
      {
        cityId: 'CITY-KIT',
        cityName: 'Kitwe',
        province: 'Copperbelt',
        isActive: false,
        displayOrder: 2,
      },
    ];
    expect(
      filterOperatingCities(cities, {
        search: 'kit',
        status: 'inactive',
        province: 'Copperbelt',
      }).map((city) => city.cityId)
    ).toEqual(['CITY-KIT']);
  });
});
