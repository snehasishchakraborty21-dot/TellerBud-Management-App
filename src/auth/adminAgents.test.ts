import { describe, expect, it } from 'vitest';
import {
  LIVE_ADMIN_AGENTS_HISTORY_UNAVAILABLE_NOTE,
  LIVE_ADMIN_AGENTS_OPEN_SHIFT_NOTE,
  adminAgentAvailabilityPreferenceLabel,
  adminAgentEffectiveAvailabilityLabel,
  assertAdminAgentsBusinessId,
  assertAdminAgentsPublicAgentId,
  formatAdminAgentCurrentPlacement,
  formatAdminAgentOpenShiftPlacement,
  mapAdminAgentsError,
  parseAdminAgentView,
  parseGetAdminAgentResponse,
  parseListAdminAgentsResponse,
} from './adminAgents';

function sampleAgent(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Synth BoothAgent',
    accountStatus: 'Active',
    storeId: 'TB-STR-000001',
    boothId: 'TB-BTH-000001',
    storeName: 'Cairo Road',
    boothName: 'Counter 1',
    authProvisioned: true,
    createdAt: '2026-12-01T10:00:00.000Z',
    availabilityPreference: true,
    availabilityUpdatedAt: '2026-12-06T08:00:00.000Z',
    effectiveAvailable: true,
    openShift: {
      shiftId: 'TB-SHF-000001',
      startedAt: '2026-12-06T07:00:00.000Z',
      businessDate: '2026-12-06',
      storeId: 'TB-STR-000002',
      boothId: 'TB-BTH-000002',
      storeName: 'Shift Store',
      boothName: 'Shift Booth',
      servicePointName: null,
    },
    phone: '+260977000000',
    authUid: 'firebase-uid-secret',
    ...overrides,
  };
}

describe('parseAdminAgentView', () => {
  it('parses allowlisted facts and drops phone/Auth UID', () => {
    const parsed = parseAdminAgentView(sampleAgent());
    expect(parsed).not.toBeNull();
    expect(parsed?.publicAgentId).toBe('TB-AGT-000001');
    expect(parsed).not.toHaveProperty('phone');
    expect(parsed).not.toHaveProperty('authUid');
    expect(JSON.stringify(parsed)).not.toMatch(/\+260977|firebase-uid/i);
  });

  it('labels null preference/effectiveAvailable as Unavailable, not Offline', () => {
    const unprovisioned = parseAdminAgentView(
      sampleAgent({
        authProvisioned: false,
        availabilityPreference: null,
        availabilityUpdatedAt: null,
        effectiveAvailable: null,
        openShift: null,
      })
    );
    expect(unprovisioned?.availabilityPreference).toBeNull();
    expect(unprovisioned?.effectiveAvailable).toBeNull();
    expect(adminAgentAvailabilityPreferenceLabel(null)).toBe('Unavailable');
    expect(adminAgentEffectiveAvailabilityLabel(null)).toBe('Unavailable');
    expect(adminAgentEffectiveAvailabilityLabel(false)).toBe(
      'Not available for new offers'
    );
    expect(adminAgentAvailabilityPreferenceLabel(false)).toBe(
      'Prefers Offline'
    );
    expect(adminAgentAvailabilityPreferenceLabel(null)).not.toMatch(/^Offline$/i);
  });

  it('keeps current booth distinct from open-shift snapshot', () => {
    const parsed = parseAdminAgentView(sampleAgent())!;
    expect(formatAdminAgentCurrentPlacement(parsed)).toContain('Cairo Road');
    expect(formatAdminAgentCurrentPlacement(parsed)).toContain('Counter 1');
    expect(formatAdminAgentOpenShiftPlacement(parsed.openShift!)).toContain(
      'Shift Booth'
    );
    expect(LIVE_ADMIN_AGENTS_OPEN_SHIFT_NOTE).toMatch(/shift start/i);
    expect(LIVE_ADMIN_AGENTS_HISTORY_UNAVAILABLE_NOTE).toMatch(
      /Operational history/i
    );
  });

  it('rejects invalid publicAgentId / account status', () => {
    expect(
      parseAdminAgentView(sampleAgent({ publicAgentId: 'AGT-1' }))
    ).toBeNull();
    expect(
      parseAdminAgentView(sampleAgent({ accountStatus: 'Pending' }))
    ).toBeNull();
  });
});

describe('list/get response parsers and id asserts', () => {
  it('parses list and get payloads', () => {
    const list = parseListAdminAgentsResponse({
      agents: [sampleAgent()],
      nextPageToken: 'tok-2',
    });
    expect(list.agents).toHaveLength(1);
    expect(list.nextPageToken).toBe('tok-2');

    const get = parseGetAdminAgentResponse({ agent: sampleAgent() });
    expect(get.agent.publicAgentId).toBe('TB-AGT-000001');
  });

  it('asserts TB-BIZ / TB-AGT ids', () => {
    expect(assertAdminAgentsBusinessId('TB-BIZ-000001')).toBe('TB-BIZ-000001');
    expect(() => assertAdminAgentsBusinessId('BIZ-DEMO')).toThrow();
    expect(assertAdminAgentsPublicAgentId('TB-AGT-000001')).toBe(
      'TB-AGT-000001'
    );
    expect(() => assertAdminAgentsPublicAgentId('AGT-1')).toThrow();
  });

  it('maps not-found callable errors', () => {
    expect(
      mapAdminAgentsError({
        code: 'functions/not-found',
        message: 'Agent was not found.',
      })
    ).toMatchObject({ kind: 'not_found' });
  });
});
