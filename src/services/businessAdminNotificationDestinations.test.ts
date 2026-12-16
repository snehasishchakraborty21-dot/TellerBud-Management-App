import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetCashFloat = vi.fn();
const mockGetPeer = vi.fn();
const mockGetPickup = vi.fn();

vi.mock('./businessAdminCashFloatService', () => ({
  getBusinessAdminCashFloatRequest: (...args: unknown[]) =>
    mockGetCashFloat(...args),
}));
vi.mock('./businessAdminPeerCashFloatService', () => ({
  getBusinessAdminPeerCashFloatRequest: (...args: unknown[]) =>
    mockGetPeer(...args),
}));
vi.mock('./businessAdminCashPickupService', () => ({
  getBusinessAdminCashPickupRequest: (...args: unknown[]) =>
    mockGetPickup(...args),
}));

import { resolveBusinessAdminNotificationDestination } from './businessAdminNotificationDestinations';
import { BA_NOTIFICATION_STALE_DESTINATION_MESSAGE } from '../auth/businessAdminNotifications';
import {
  BA_NOTIFICATION_RECORD_CASH_PICKUP,
  BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
  BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
} from '../types/businessAdminNotifications';

describe('resolveBusinessAdminNotificationDestination', () => {
  beforeEach(() => {
    mockGetCashFloat.mockReset();
    mockGetPeer.mockReset();
    mockGetPickup.mockReset();
  });

  it('resolves Owner Cash/Float via BA get only', async () => {
    mockGetCashFloat.mockResolvedValue({ request: { requestId: 'TB-CFR-000001' } });
    const result = await resolveBusinessAdminNotificationDestination({
      recordType: BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
      requestId: 'TB-CFR-000001',
    });
    expect(result).toEqual({
      ok: true,
      path: '/business-owner/operations/cash-float-requests/TB-CFR-000001',
    });
    expect(mockGetCashFloat).toHaveBeenCalledWith('TB-CFR-000001');
    expect(mockGetPeer).not.toHaveBeenCalled();
  });

  it('resolves Peer Cash/Float via BA get only', async () => {
    mockGetPeer.mockResolvedValue({ request: { requestId: 'TB-ATL-000042' } });
    const result = await resolveBusinessAdminNotificationDestination({
      recordType: BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
      requestId: 'TB-ATL-000042',
    });
    expect(result).toEqual({
      ok: true,
      path: '/business-owner/operations/agent-to-agent-liquidity/TB-ATL-000042',
    });
  });

  it('resolves Cash Pickup via BA get only', async () => {
    mockGetPickup.mockResolvedValue({ request: { requestId: 'req_abc-123' } });
    const result = await resolveBusinessAdminNotificationDestination({
      recordType: BA_NOTIFICATION_RECORD_CASH_PICKUP,
      requestId: 'req_abc-123',
    });
    expect(result).toEqual({
      ok: true,
      path: '/business-owner/operations/live?id=req_abc-123',
    });
  });

  it('returns stale message for deleted or foreign destinations', async () => {
    mockGetCashFloat.mockRejectedValue({
      kind: 'not_found',
      message: 'missing',
    });
    const missing = await resolveBusinessAdminNotificationDestination({
      recordType: BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
      requestId: 'TB-CFR-000001',
    });
    expect(missing).toEqual({
      ok: false,
      message: BA_NOTIFICATION_STALE_DESTINATION_MESSAGE,
    });

    mockGetPeer.mockRejectedValue({
      kind: 'permission',
      message: 'denied',
    });
    const foreign = await resolveBusinessAdminNotificationDestination({
      recordType: BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
      requestId: 'TB-ATL-000042',
    });
    expect(foreign).toEqual({
      ok: false,
      message: BA_NOTIFICATION_STALE_DESTINATION_MESSAGE,
    });
  });
});
