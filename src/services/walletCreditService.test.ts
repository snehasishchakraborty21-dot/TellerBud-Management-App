import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockGetFirebaseFunctions,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  const mockGetFirebaseAuth = vi.fn(() => ({
    currentUser: { uid: 'super-admin-uid', emailVerified: true },
  }));
  const mockGetFirebaseFunctions = vi.fn(() => ({ region: 'us-central1' }));
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth,
    mockGetFirebaseFunctions,
  };
});

vi.mock('firebase/functions', () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => mockGetFirebaseFunctions(),
}));

import {
  buildCreditCustomerWalletRequest,
  buildLookupCustomerForWalletCreditRequest,
  parseCreditResponse,
  parseLookupResponse,
  walletCreditService,
} from './walletCreditService';

describe('callable payload builders (exact backend contract)', () => {
  it('lookup payload uses phoneE164 only — never phoneNumber', () => {
    const payload = buildLookupCustomerForWalletCreditRequest('+260971234567');
    expect(payload).toEqual({ phoneE164: '+260971234567' });
    expect(payload).not.toHaveProperty('phoneNumber');
    expect(Object.keys(payload)).toEqual(['phoneE164']);
  });

  it('credit payload uses amount as exact two-decimal string, never a number', () => {
    const payload = buildCreditCustomerWalletRequest({
      customerId: 'cus_abc',
      amount: '12.5',
      reason: 'Manual pilot credit',
      idempotencyKey: 'idem-1',
    });
    expect(payload).toEqual({
      customerId: 'cus_abc',
      amount: '12.50',
      reason: 'Manual pilot credit',
      idempotencyKey: 'idem-1',
    });
    expect(typeof payload.amount).toBe('string');
    expect(payload.amount).not.toBe(12.5);
    expect(Object.keys(payload).sort()).toEqual(
      ['amount', 'customerId', 'idempotencyKey', 'reason'].sort()
    );
  });

  it('rejects a JavaScript number amount at the builder', () => {
    let thrown: unknown;
    try {
      buildCreditCustomerWalletRequest({
        customerId: 'cus_abc',
        // @ts-expect-error — contract forbids number amounts
        amount: 20,
        reason: 'Manual pilot credit',
        idempotencyKey: 'idem-1',
      });
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toMatchObject({
      kind: 'validation',
      message: expect.stringMatching(/string/i),
    });
  });
});

describe('response mapping', () => {
  it('maps lookup fields customerId, customerName, phoneE164, currency, balances', () => {
    const mapped = parseLookupResponse({
      customerId: 'cus_1',
      customerName: 'Ada Mwansa',
      phoneE164: '+260971234567',
      currency: 'ZMW',
      settledBalance: 100,
      heldAmount: 10,
      spendableAmount: 90,
    });
    expect(mapped).toEqual({
      customerId: 'cus_1',
      customerName: 'Ada Mwansa',
      phoneE164: '+260971234567',
      currency: 'ZMW',
      settledBalance: 100,
      heldAmount: 10,
      spendableAmount: 90,
    });
  });

  it('rejects lookup responses that only provide phoneNumber instead of phoneE164', () => {
    expect(() =>
      parseLookupResponse({
        customerId: 'cus_1',
        customerName: 'Ada Mwansa',
        phoneNumber: '+260971234567',
        currency: 'ZMW',
        settledBalance: 100,
        heldAmount: 0,
        spendableAmount: 100,
      })
    ).toThrow(/phoneE164/);
  });

  it('maps credit response ledgerEntryId and created and preserves amount string', () => {
    const mapped = parseCreditResponse(
      {
        ledgerEntryId: 'led_99',
        created: true,
        customerId: 'cus_1',
        amount: '12.50',
        settledBalance: 112.5,
        heldAmount: 10,
        spendableAmount: 102.5,
      },
      {
        customerId: 'cus_1',
        amount: '12.50',
        reason: 'Manual pilot credit',
        idempotencyKey: 'idem-1',
      }
    );
    expect(mapped.ledgerEntryId).toBe('led_99');
    expect(mapped.created).toBe(true);
    expect(mapped.amount).toBe('12.50');
    expect(typeof mapped.amount).toBe('string');
  });
});

describe('walletCreditService Firebase callable payloads', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({
      currentUser: { uid: 'super-admin-uid', emailVerified: true },
    });
  });

  it('sends exactly { phoneE164 } to lookupCustomerForWalletCredit', async () => {
    mockCallable.mockResolvedValue({
      data: {
        customerId: 'cus_1',
        customerName: 'Ada Mwansa',
        phoneE164: '+260971234567',
        currency: 'ZMW',
        settledBalance: 50,
        heldAmount: 5,
        spendableAmount: 45,
      },
    });

    await walletCreditService.lookupCustomerForWalletCredit('+260971234567');

    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'lookupCustomerForWalletCredit'
    );
    expect(mockCallable).toHaveBeenCalledTimes(1);
    expect(mockCallable).toHaveBeenCalledWith({ phoneE164: '+260971234567' });

    const sent = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(sent).not.toHaveProperty('phoneNumber');
    expect(Object.keys(sent)).toEqual(['phoneE164']);
  });

  it('sends amount as "20.00" string and rejects numeric 20 in the payload', async () => {
    mockCallable.mockResolvedValue({
      data: {
        ledgerEntryId: 'led_1',
        created: true,
        customerId: 'cus_1',
        amount: '20.00',
        settledBalance: 70,
        heldAmount: 5,
        spendableAmount: 65,
      },
    });

    await walletCreditService.creditCustomerWallet({
      customerId: 'cus_1',
      amount: '20',
      reason: 'Ops adjustment',
      idempotencyKey: 'key-abc',
    });

    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'creditCustomerWallet'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      customerId: 'cus_1',
      amount: '20.00',
      reason: 'Ops adjustment',
      idempotencyKey: 'key-abc',
    });

    const sent = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(sent.amount).toBe('20.00');
    expect(typeof sent.amount).toBe('string');
    expect(sent.amount).not.toBe(20);
    expect(sent).not.toEqual(
      expect.objectContaining({
        amount: 20,
      })
    );
  });

  it('rejects creditCustomerWallet when amount is a JavaScript number', async () => {
    await expect(
      walletCreditService.creditCustomerWallet({
        customerId: 'cus_1',
        // @ts-expect-error — contract forbids number amounts
        amount: 20,
        reason: 'Ops adjustment',
        idempotencyKey: 'key-abc',
      })
    ).rejects.toMatchObject({ kind: 'validation' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('allows the ZMW 5,000.00 maximum and does not call when amount is 5000.01', async () => {
    mockCallable.mockResolvedValue({
      data: {
        ledgerEntryId: 'led_max',
        created: true,
        customerId: 'cus_1',
        amount: '5000.00',
        settledBalance: 5000,
        heldAmount: 0,
        spendableAmount: 5000,
      },
    });

    await walletCreditService.creditCustomerWallet({
      customerId: 'cus_1',
      amount: '5000.00',
      reason: 'Max boundary credit',
      idempotencyKey: 'key-max',
    });
    expect(mockCallable).toHaveBeenCalledWith(
      expect.objectContaining({ amount: '5000.00' })
    );

    mockCallable.mockClear();
    await expect(
      walletCreditService.creditCustomerWallet({
        customerId: 'cus_1',
        amount: '5000.01',
        reason: 'Over max credit',
        idempotencyKey: 'key-over',
      })
    ).rejects.toMatchObject({
      kind: 'validation',
      message: expect.stringMatching(/ZMW 5,000\.00/),
    });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
