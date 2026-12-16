import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';
import {
  LIVE_BA_MOCK_AGENTS_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
} from '../auth/liveOwnerSession';

describe('mockAdminService Agents live Owner / BA gate', () => {
  it('returns empty mock Agents for live Firebase Owners', async () => {
    const live = await adminService.getAgents(
      {},
      undefined,
      'BIZ-LUS-001',
      { role: 'business_owner', authSource: 'firebase' }
    );
    expect(live.items).toEqual([]);
    expect(live.total).toBe(0);

    const detail = await adminService.getAgentById(
      'AGT-LUS-001',
      'BIZ-LUS-001',
      { role: 'business_owner', authSource: 'firebase' }
    );
    expect(detail).toBeNull();
  });

  it('returns empty mock Agents / null detail / zero summary for live Firebase BA', async () => {
    const session = {
      role: 'business_admin' as const,
      authSource: 'firebase' as const,
    };
    const live = await adminService.getAgents(
      {},
      undefined,
      'TB-BIZ-009901',
      session
    );
    expect(live.items).toEqual([]);
    expect(live.total).toBe(0);
    expect(live.summary).toEqual({
      all: 0,
      online: 0,
      available: 0,
      assigned: 0,
      offline: 0,
    });

    const detail = await adminService.getAgentById(
      'AGT-LUS-001',
      'TB-BIZ-009901',
      session
    );
    expect(detail).toBeNull();

    const summary = await adminService.getAgentStatusSummary(
      'TB-BIZ-009901',
      session
    );
    expect(summary).toEqual({
      all: 0,
      online: 0,
      available: 0,
      assigned: 0,
      offline: 0,
    });
  });

  it('blocks mock checkInAgent for live Firebase BA', async () => {
    const blocked = await adminService.checkInAgent(
      'AGT-LUS-001',
      '09:00 AM',
      { role: 'business_admin', authSource: 'firebase' }
    );
    expect(blocked).toEqual({
      success: false,
      error: LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
    });
  });

  it('preserves demo Agents for local Owners and local BA', async () => {
    const demoOwner = await adminService.getAgents(
      {},
      undefined,
      'BIZ-LUS-001',
      { role: 'business_owner', authSource: 'local' }
    );
    expect(demoOwner.items.length).toBeGreaterThan(0);

    const demoBa = await adminService.getAgents(
      {},
      undefined,
      'BIZ-LUS-001',
      { role: 'business_admin', authSource: 'local' }
    );
    expect(demoBa.items.length).toBeGreaterThan(0);
  });

  it('documents BA refuse message distinct from Owner roster guidance', () => {
    expect(LIVE_BA_MOCK_AGENTS_BLOCKED_MESSAGE).toMatch(
      /Business Admin Agent roster/i
    );
    expect(LIVE_BA_MOCK_AGENTS_BLOCKED_MESSAGE).not.toMatch(
      /Use the Firebase Owner Agent roster/i
    );
  });
});
