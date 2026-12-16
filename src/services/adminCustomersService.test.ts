import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'sa-1' }));

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    mockHttpsCallable(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({
    get currentUser() {
      return mockCurrentUser();
    },
  }),
}));

import {
  getAdminCustomer,
  listAdminCustomersPage,
} from './adminCustomersService';

const customer = {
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
  selfieSubmitted: false,
  passcodeSaved: true,
  securityQuestionsSaved: true,
  termsAcceptedVersion: 'v1',
  privacyAcceptedVersion: 'v1',
  policiesAcceptedAt: null,
  profileUpdatedAt: null,
  avatarInitials: 'MB',
};

describe('adminCustomersService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'sa-1' });
  });

  it('listAdminCustomersPage sends only pageSize/pageToken', async () => {
    mockCallable.mockResolvedValue({
      data: { customers: [customer], nextPageToken: 'next-1' },
    });
    const page = await listAdminCustomersPage({
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'listAdminCustomers');
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(page.nextPageToken).toBe('next-1');
    expect(page.customers[0].customerId).toBe('uid-cus-001');
    expect(JSON.stringify(mockCallable.mock.calls[0][0])).not.toMatch(
      /businessId|role|search|total/
    );
  });

  it('getAdminCustomer sends only customerId', async () => {
    mockCallable.mockResolvedValue({ data: { customer } });
    const result = await getAdminCustomer('uid-cus-001');
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'getAdminCustomer');
    expect(mockCallable).toHaveBeenCalledWith({ customerId: 'uid-cus-001' });
    expect(result.customer.phoneE164).toBe('+260971234567');
  });

  it('refuses when Firebase Auth session is missing', async () => {
    mockCurrentUser.mockReturnValue(null as unknown as { uid: string });
    await expect(listAdminCustomersPage()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });
});
