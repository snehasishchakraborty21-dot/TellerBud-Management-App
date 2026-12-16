import { describe, expect, it } from 'vitest';
import {
  LIVE_BA_AGENTS_EFFECTIVE_NOTE,
  LIVE_BA_AGENTS_OPEN_SHIFT_NOTE,
  baAgentAvailabilityPreferenceLabel,
  baAgentEffectiveAvailabilityLabel,
  formatBaAgentCurrentPlacement,
  formatBaAgentOpenShiftPlacement,
  mapBusinessAdminAgentsError,
  parseBusinessAdminAgentView,
  parseGetBusinessAdminAgentResponse,
  parseListBusinessAdminAgentsResponse,
} from './businessAdminAgents';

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

describe('parseBusinessAdminAgentView', () => {
  it('parses allowlisted facts and drops phone/Auth UID', () => {
    const parsed = parseBusinessAdminAgentView(sampleAgent());
    expect(parsed).not.toBeNull();
    expect(parsed?.publicAgentId).toBe('TB-AGT-000001');
    expect(parsed).not.toHaveProperty('phone');
    expect(parsed).not.toHaveProperty('authUid');
    expect(JSON.stringify(parsed)).not.toMatch(/\+260977|firebase-uid/i);
  });

  it('labels null preference/effective as Unavailable, never Offline', () => {
    const unprovisioned = parseBusinessAdminAgentView(
      sampleAgent({
        authProvisioned: false,
        availabilityPreference: null,
        availabilityUpdatedAt: null,
        effectiveAvailable: null,
        openShift: null,
      })
    );
    expect(unprovisioned?.availabilityPreference).toBeNull();
    expect(baAgentAvailabilityPreferenceLabel(null)).toBe('Unavailable');
    expect(baAgentEffectiveAvailabilityLabel(null)).toBe('Unavailable');
    expect(baAgentAvailabilityPreferenceLabel(false)).toBe('Prefers Offline');
    expect(LIVE_BA_AGENTS_EFFECTIVE_NOTE).toMatch(/Unavailable/i);
  });

  it('keeps current booth distinct from open-shift snapshot', () => {
    const parsed = parseBusinessAdminAgentView(sampleAgent())!;
    expect(formatBaAgentCurrentPlacement(parsed)).toContain('Cairo Road');
    expect(
      formatBaAgentOpenShiftPlacement(parsed.openShift!)
    ).toContain('Shift Booth');
    expect(LIVE_BA_AGENTS_OPEN_SHIFT_NOTE).toMatch(/shift start/i);
  });
});

describe('list/get parsing and errors', () => {
  it('filters invalid list rows and keeps pagination', () => {
    const page = parseListBusinessAdminAgentsResponse({
      agents: [
        sampleAgent(),
        sampleAgent({ publicAgentId: 'BAD', displayName: 'Bad' }),
        sampleAgent({
          publicAgentId: 'TB-AGT-000002',
          displayName: 'Second',
        }),
      ],
      nextPageToken: 'tok-2',
    });
    expect(page.agents).toHaveLength(2);
    expect(page.nextPageToken).toBe('tok-2');
  });

  it('parses getBusinessAdminAgent and maps not-found', () => {
    expect(
      parseGetBusinessAdminAgentResponse({ agent: sampleAgent() }).agent
        .publicAgentId
    ).toBe('TB-AGT-000001');
    expect(
      mapBusinessAdminAgentsError({ code: 'functions/not-found' })
    ).toMatchObject({ kind: 'not_found' });
    expect(
      mapBusinessAdminAgentsError({ code: 'functions/permission-denied' })
    ).toMatchObject({ kind: 'permission' });
  });
});
