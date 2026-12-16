import { describe, expect, it } from 'vitest';
import {
  mapAdminVendorsError,
  parseAdminVendorEligibility,
  parseAdminVendorListItem,
  parseGetAdminVendorEligibilityResponse,
  parseGetAdminVendorResponse,
  parseListAdminVendorsResponse,
} from './adminVendors';

const vendor = {
  vendorCode: 'MTN-ZM',
  vendorName: 'MTN',
  vendorType: 'mno',
  catalogSource: 'CASH_PICKUP_VENDORS',
};

const eligibilityBase = {
  vendorCode: 'MTN-ZM',
  vendor,
  platformCatalog: {
    status: 'eligible',
    reason: null,
    vendorType: 'mno',
    vendorName: 'MTN',
  },
  businessApprovedProvider: {
    status: 'unavailable',
    reason: 'businessId is required to evaluate business-approved-provider state.',
    businessId: null,
    approved: null,
  },
  walkInPurchaseOperationalRule: {
    status: 'eligible',
    reason: null,
    source: 'agent_walk_in_create.resolveWalkInVendor',
  },
  platformServiceMatrix: {
    status: 'unavailable',
    reason: 'No saved per-service platform eligibility matrix.',
  },
  supportedTransactionUsesCatalog: {
    status: 'unavailable',
    reason: 'CASH_PICKUP_VENDORS has no per-vendor supported-uses field.',
  },
};

describe('adminVendors parsers', () => {
  it('parses allowlisted list/detail vendor rows and drops invented fields', () => {
    const row = parseAdminVendorListItem({
      ...vendor,
      status: 'Active',
      id: 'TB-VND-MTN-001',
      transactionVolume: 999,
    });
    expect(row).toEqual(vendor);
    expect(JSON.stringify(row)).not.toMatch(/TB-VND|status|transactionVolume/);

    const list = parseListAdminVendorsResponse({
      vendors: [vendor],
      nextPageToken: 'tok-1',
      total: 99,
    });
    expect(list.nextPageToken).toBe('tok-1');
    expect(list.vendors).toHaveLength(1);
    expect((list as { total?: number }).total).toBeUndefined();

    expect(parseGetAdminVendorResponse({ vendor }).vendor.vendorCode).toBe(
      'MTN-ZM'
    );
  });

  it('rejects invalid catalog payloads', () => {
    expect(() =>
      parseAdminVendorListItem({
        vendorCode: 'MTN-ZM',
        vendorName: 'MTN',
        vendorType: 'wallet',
        catalogSource: 'CASH_PICKUP_VENDORS',
      })
    ).toThrow(/vendorType/);
    expect(() =>
      parseAdminVendorListItem({
        vendorCode: 'MTN-ZM',
        vendorName: 'MTN',
        vendorType: 'mno',
        catalogSource: 'MOCK',
      })
    ).toThrow(/catalogSource/);
    expect(() => parseListAdminVendorsResponse({ vendors: null })).toThrow(
      /listAdminVendors/
    );
  });

  it('parses all five eligibility dimensions without collapsing status', () => {
    const eligibility = parseAdminVendorEligibility(eligibilityBase);
    expect(eligibility.platformCatalog.status).toBe('eligible');
    expect(eligibility.businessApprovedProvider.status).toBe('unavailable');
    expect(eligibility.businessApprovedProvider.approved).toBeNull();
    expect(eligibility.walkInPurchaseOperationalRule.source).toBe(
      'agent_walk_in_create.resolveWalkInVendor'
    );
    expect(eligibility.platformServiceMatrix.status).toBe('unavailable');
    expect(eligibility.supportedTransactionUsesCatalog.status).toBe(
      'unavailable'
    );

    const withBiz = parseGetAdminVendorEligibilityResponse({
      eligibility: {
        ...eligibilityBase,
        businessApprovedProvider: {
          status: 'ineligible',
          reason: 'Vendor is not on this Business approved list.',
          businessId: 'TB-BIZ-940001',
          approved: false,
        },
      },
    });
    expect(withBiz.eligibility.businessApprovedProvider.status).toBe(
      'ineligible'
    );
    expect(withBiz.eligibility.businessApprovedProvider.approved).toBe(false);
  });

  it('rejects eligibility that invents approvals while unavailable', () => {
    expect(() =>
      parseAdminVendorEligibility({
        ...eligibilityBase,
        businessApprovedProvider: {
          status: 'unavailable',
          reason: 'need business',
          businessId: 'TB-BIZ-940001',
          approved: false,
        },
      })
    ).toThrow(/must not claim a business approval/);
  });

  it('maps not-found privacy messages for vendor vs business', () => {
    expect(
      mapAdminVendorsError({ code: 'functions/not-found', message: 'Vendor not found.' })
        .message
    ).toMatch(/Vendor not found/i);
    expect(
      mapAdminVendorsError({
        code: 'functions/not-found',
        message: 'Business was not found.',
      }).message
    ).toMatch(/Business was not found/i);
  });
});
