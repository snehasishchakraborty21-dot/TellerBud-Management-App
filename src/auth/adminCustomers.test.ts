import { describe, expect, it } from 'vitest';
import {
  adminCustomerRegistrationLabel,
  parseAdminCustomerListItem,
  parseGetAdminCustomerResponse,
  parseListAdminCustomersResponse,
} from './adminCustomers';

const baseCustomer = {
  customerId: 'uid-cus-001',
  firstName: 'Mwape',
  lastName: 'Banda',
  customerName: 'Mwape Banda',
  phoneE164: '+260971234567',
  phoneVerified: true,
  phoneVerifiedAt: '2026-03-01T10:00:00.000Z',
  registrationStatus: 'active',
  registrationComplete: true,
  registrationCompletedAt: '2026-03-01T11:00:00.000Z',
  country: 'ZM',
  nrcSubmitted: true,
  selfieSubmitted: true,
  passcodeSaved: true,
  securityQuestionsSaved: false,
  termsAcceptedVersion: 'v1',
  privacyAcceptedVersion: 'v1',
  policiesAcceptedAt: '2026-03-01T09:00:00.000Z',
  profileUpdatedAt: '2026-03-01T11:00:00.000Z',
  avatarInitials: 'MB',
  walletBalance: 99999,
  nrcImage: 'secret',
  passcodeHash: 'hash',
};

describe('adminCustomers parsers', () => {
  it('parses allowlisted fields and drops private extras', () => {
    const parsed = parseAdminCustomerListItem(baseCustomer);
    expect(parsed.customerId).toBe('uid-cus-001');
    expect(parsed.customerName).toBe('Mwape Banda');
    expect(parsed.phoneE164).toBe('+260971234567');
    expect(parsed.phoneVerified).toBe(true);
    expect(parsed.nrcSubmitted).toBe(true);
    expect(parsed.securityQuestionsSaved).toBe(false);
    expect(JSON.stringify(parsed)).not.toMatch(/walletBalance|nrcImage|passcodeHash/);
  });

  it('rejects unverified phone and unknown registrationStatus', () => {
    expect(() =>
      parseAdminCustomerListItem({
        ...baseCustomer,
        phoneVerified: false,
      })
    ).toThrow();
    expect(() =>
      parseAdminCustomerListItem({
        ...baseCustomer,
        registrationStatus: 'Suspended',
      })
    ).toThrow();
  });

  it('labels incomplete registration as not an active account', () => {
    expect(
      adminCustomerRegistrationLabel({
        registrationStatus: 'incomplete',
        registrationComplete: false,
      })
    ).toMatch(/Incomplete/i);
    expect(
      adminCustomerRegistrationLabel({
        registrationStatus: 'active',
        registrationComplete: true,
      })
    ).toBe('Active registration');
  });

  it('parses list and get envelopes with nextPageToken', () => {
    const list = parseListAdminCustomersResponse({
      customers: [baseCustomer],
      nextPageToken: 'tok-2',
      totalCount: 999,
    });
    expect(list.customers).toHaveLength(1);
    expect(list.nextPageToken).toBe('tok-2');
    expect(JSON.stringify(list)).not.toMatch(/totalCount|99999/);

    const detail = parseGetAdminCustomerResponse({ customer: baseCustomer });
    expect(detail.customer.customerId).toBe('uid-cus-001');
  });
});
