import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockListPage = vi.fn();
const mockGetBusiness = vi.fn();

vi.mock('./adminBusinessesService', () => ({
  listAdminBusinessesPage: (...args: unknown[]) => mockListPage(...args),
  getAdminBusiness: (...args: unknown[]) => mockGetBusiness(...args),
}));

import {
  DEVICE_BUSINESS_NAME_LOOKUP_CONCURRENCY,
  resolveAllocatedBusinessNames,
} from './deviceBusinessNameLookup';

beforeEach(() => {
  mockListPage.mockReset();
  mockGetBusiness.mockReset();
});

describe('resolveAllocatedBusinessNames', () => {
  it('uses directory names for Active and Suspended businesses', async () => {
    mockListPage.mockResolvedValue({
      businesses: [
        { businessId: 'TB-BIZ-000001', name: 'Active Agency', status: 'Active' },
        {
          businessId: 'TB-BIZ-000002',
          name: 'Suspended Agency',
          status: 'Suspended',
        },
      ],
      nextPageToken: null,
    });

    const names = await resolveAllocatedBusinessNames([
      'TB-BIZ-000001',
      'TB-BIZ-000002',
    ]);
    expect(mockListPage).toHaveBeenCalledWith({
      pageSize: 50,
      pageToken: null,
    });
    expect(names).toEqual({
      'TB-BIZ-000001': 'Active Agency',
      'TB-BIZ-000002': 'Suspended Agency',
    });
    expect(mockGetBusiness).not.toHaveBeenCalled();
  });

  it('reads getAdminBusiness once for each ID absent from loaded pages', async () => {
    mockListPage
      .mockResolvedValueOnce({
        businesses: [
          { businessId: 'TB-BIZ-000001', name: 'Active Agency', status: 'Active' },
        ],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        businesses: [
          {
            businessId: 'TB-BIZ-000002',
            name: 'Suspended Agency',
            status: 'Suspended',
          },
        ],
        nextPageToken: null,
      });
    mockGetBusiness.mockResolvedValue({
      business: { businessId: 'TB-BIZ-000099', name: 'Later Directory Name' },
    });

    const names = await resolveAllocatedBusinessNames([
      'TB-BIZ-000001',
      'TB-BIZ-000001',
      'TB-BIZ-000099',
      'TB-BIZ-000099',
    ]);
    expect(mockGetBusiness).toHaveBeenCalledTimes(1);
    expect(mockGetBusiness).toHaveBeenCalledWith('TB-BIZ-000099');
    expect(names['TB-BIZ-000001']).toBe('Active Agency');
    expect(names['TB-BIZ-000099']).toBe('Later Directory Name');
  });

  it('leaves a missing or failed lookup unconfirmed', async () => {
    mockListPage.mockResolvedValue({ businesses: [], nextPageToken: null });
    mockGetBusiness
      .mockRejectedValueOnce({ kind: 'not_found', message: 'Business was not found.' })
      .mockRejectedValueOnce({ kind: 'service_unavailable', message: 'unavailable' })
      .mockResolvedValueOnce({
        business: { businessId: 'TB-BIZ-000004', name: '   ' },
      });

    const names = await resolveAllocatedBusinessNames([
      'TB-BIZ-000003',
      'TB-BIZ-000005',
      'TB-BIZ-000004',
    ]);
    expect(names).toEqual({
      'TB-BIZ-000003': null,
      'TB-BIZ-000005': null,
      'TB-BIZ-000004': null,
    });
  });

  it('keeps other names when one lookup fails and bounds concurrency', async () => {
    mockListPage.mockResolvedValue({ businesses: [], nextPageToken: null });
    let inFlight = 0;
    let maxInFlight = 0;
    mockGetBusiness.mockImplementation(async (businessId: string) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 15));
      inFlight -= 1;
      if (businessId === 'TB-BIZ-000012') {
        throw { kind: 'service_unavailable', message: 'unavailable' };
      }
      return { business: { businessId, name: `Name ${businessId}` } };
    });

    const ids = [
      'TB-BIZ-000011',
      'TB-BIZ-000012',
      'TB-BIZ-000013',
      'TB-BIZ-000014',
      'TB-BIZ-000015',
    ];
    const names = await resolveAllocatedBusinessNames(ids);
    expect(maxInFlight).toBeLessThanOrEqual(
      DEVICE_BUSINESS_NAME_LOOKUP_CONCURRENCY
    );
    expect(names['TB-BIZ-000011']).toBe('Name TB-BIZ-000011');
    expect(names['TB-BIZ-000012']).toBeNull();
    expect(names['TB-BIZ-000015']).toBe('Name TB-BIZ-000015');
  });

  it('stops applying later lookups after the caller marks the result stale', async () => {
    let current = true;
    mockListPage.mockImplementation(async () => {
      current = false;
      return {
        businesses: [
          { businessId: 'TB-BIZ-000001', name: 'Stale Agency', status: 'Active' },
        ],
        nextPageToken: null,
      };
    });
    const names = await resolveAllocatedBusinessNames(
      ['TB-BIZ-000001'],
      () => current
    );
    expect(names['TB-BIZ-000001']).toBeNull();
    expect(mockGetBusiness).not.toHaveBeenCalled();
  });
});
